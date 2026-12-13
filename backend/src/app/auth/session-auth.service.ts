import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { createHash } from 'node:crypto';

import { Repository } from 'typeorm';
import { Session } from './entites/session.entity';
import { extractSessionTokenFromHeaders } from 'src/shared/utils/request.session';
import { User } from 'src/app/user/entities/user.entity';
import { CacheService } from 'src/config/redis/cache.service';
import { CacheKeys, CacheTtl } from 'src/config/redis/cache-keys';

export interface SessionContext {
  session: {
    id: string;
    token: string;
    expiresAt: Date;
  };
  user: User;
}

/** Dạng lưu trong Redis (Date bị JSON hoá thành string) */
interface CachedSessionContext {
  session: { id: string; token: string; expiresAt: string };
  user: Omit<User, 'createdAt' | 'updatedAt' | 'deletedAt'> & {
    createdAt: string;
    updatedAt: string;
    deletedAt: string | null;
  };
}

@Injectable()
export class SessionAuthService {
  constructor(
    @InjectRepository(Session)
    private readonly sessionRepo: Repository<Session>,
    private readonly cache: CacheService,
  ) {}

  /** Không dùng token gốc làm key Redis, chỉ dùng hash của nó */
  private cacheKey(token: string): string {
    return CacheKeys.session(createHash('sha256').update(token).digest('hex'));
  }

  private fromCache(cached: CachedSessionContext): SessionContext {
    const user = Object.assign(new User(), {
      ...cached.user,
      createdAt: new Date(cached.user.createdAt),
      updatedAt: new Date(cached.user.updatedAt),
      deletedAt: cached.user.deletedAt ? new Date(cached.user.deletedAt) : null,
    });
    return {
      session: {
        ...cached.session,
        expiresAt: new Date(cached.session.expiresAt),
      },
      user,
    };
  }

  async resolveSessionContext(
    headers: Record<string, string | string[] | undefined>,
  ): Promise<SessionContext | null> {
    const token = extractSessionTokenFromHeaders(headers);
    if (!token) return null;

    const key = this.cacheKey(token);

    // 1. Thử đọc từ Redis (cả user thật lẫn user khách/anonymous đều đi qua đây)
    const cached = await this.cache.get<CachedSessionContext>(key);
    if (cached) {
      const ctx = this.fromCache(cached);
      if (ctx.session.expiresAt > new Date()) return ctx;
      await this.cache.del(key);
      return null;
    }

    // 2. Không có thì đọc DB
    const row = await this.sessionRepo.findOne({
      where: { token },
      relations: {
        user: true,
      },
    });

    if (row && row.expiresAt > new Date() && row.user) {
      const ctx: SessionContext = {
        session: {
          id: row.id,
          token: row.token,
          expiresAt: row.expiresAt,
        },
        user: row.user,
      };

      // TTL không vượt quá thời điểm session hết hạn
      const secondsLeft = Math.floor(
        (row.expiresAt.getTime() - Date.now()) / 1000,
      );
      await this.cache.set(key, ctx, Math.min(CacheTtl.session, secondsLeft));

      return ctx;
    }
    return null;
  }

  async resolveAuthenticatedUser(
    headers: Record<string, string | string[] | undefined>,
  ) {
    const ctx = await this.resolveSessionContext(headers);
    return ctx?.user ?? null;
  }

  /** Xoá cache của 1 session (dùng khi biết chắc session đã bị thu hồi) */
  async invalidateToken(token: string): Promise<void> {
    await this.cache.del(this.cacheKey(token));
  }
}
