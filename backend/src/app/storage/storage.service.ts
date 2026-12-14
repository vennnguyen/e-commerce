import {
  BadGatewayException,
  Injectable,
  ServiceUnavailableException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PinoLogger } from 'nestjs-pino';
import {
  STORAGE_CONFIG,
  type StorageConfig,
} from 'src/config/storage/storage.config';

/**
 * Supabase Storage through its REST API (no SDK needed for upload/delete).
 * Database rows store the object key (`product-<id>/<uuid>.jpg`), never the full
 * URL, so the public domain or a CDN can change without a data migration.
 */
@Injectable()
export class StorageService {
  private readonly config: StorageConfig;

  constructor(
    configService: ConfigService,
    private readonly logger: PinoLogger,
  ) {
    this.config = configService.getOrThrow<StorageConfig>(STORAGE_CONFIG);
    this.logger.setContext(StorageService.name);
  }

  get isConfigured(): boolean {
    const { supabaseUrl, serviceRoleKey, bucket } = this.config;
    return Boolean(supabaseUrl && serviceRoleKey && bucket);
  }

  /** Public URL for a stored key. Values that are already URLs pass through. */
  publicUrl(key: string | null | undefined): string | null {
    if (!key) return null;
    if (/^https?:\/\//i.test(key)) return key;
    if (!this.config.publicUrl) return key;
    return `${this.config.publicUrl}/${key.replace(/^\/+/, '')}`;
  }

  async upload(key: string, body: Buffer, contentType: string): Promise<void> {
    this.assertConfigured();
    const res = await this.request(this.objectUrl(key), {
      method: 'POST',
      headers: {
        'Content-Type': contentType,
        'Cache-Control': 'max-age=31536000',
        'x-upsert': 'false',
      },
      body: new Uint8Array(body),
    });
    if (!res.ok) {
      await this.fail('storage.upload.failed', res, { key });
    }
  }

  /** Best-effort delete; never throws, so it is safe in cleanup paths. */
  async remove(keys: string[]): Promise<void> {
    const paths = keys.filter((key) => key && !/^https?:\/\//i.test(key));
    if (!paths.length || !this.isConfigured) return;
    try {
      const res = await this.request(
        `${this.config.supabaseUrl}/storage/v1/object/${this.config.bucket}`,
        {
          method: 'DELETE',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ prefixes: paths }),
        },
      );
      if (!res.ok) {
        this.logger.warn({
          msg: 'storage.remove.failed',
          status: res.status,
          paths,
        });
      }
    } catch (error) {
      this.logger.warn({
        msg: 'storage.remove.failed',
        paths,
        err: error instanceof Error ? error.message : String(error),
      });
    }
  }

  private objectUrl(key: string): string {
    const encodedKey = key.split('/').map(encodeURIComponent).join('/');
    return `${this.config.supabaseUrl}/storage/v1/object/${this.config.bucket}/${encodedKey}`;
  }

  /**
   * New secret keys (`sb_secret_...`) are not JWTs: Supabase wants them on
   * `apikey` only and mints the JWT itself. A legacy `service_role` key is a
   * JWT, which Storage also expects as the Bearer token.
   */
  private authHeaders(): Record<string, string> {
    const key = this.config.serviceRoleKey;
    const isJwt = key.split('.').length === 3;
    return isJwt
      ? { apikey: key, Authorization: `Bearer ${key}` }
      : { apikey: key };
  }

  private async request(url: string, init: RequestInit): Promise<Response> {
    try {
      return await fetch(url, {
        ...init,
        headers: {
          ...(init.headers as Record<string, string>),
          ...this.authHeaders(),
        },
        signal: AbortSignal.timeout(30_000),
      });
    } catch (error) {
      this.logger.error({
        msg: 'storage.request.failed',
        err: error instanceof Error ? error.message : String(error),
      });
      throw new BadGatewayException('Không kết nối được tới dịch vụ lưu ảnh');
    }
  }

  private assertConfigured(): void {
    if (!this.isConfigured) {
      throw new ServiceUnavailableException(
        'Chưa cấu hình lưu trữ ảnh (SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, SUPABASE_BUCKET_NAME)',
      );
    }
  }

  private async fail(
    msg: string,
    res: Response,
    extra: Record<string, unknown>,
  ): Promise<never> {
    const detail = await res.text().catch(() => '');
    this.logger.error({ msg, status: res.status, detail, ...extra });
    throw new BadGatewayException('Tải ảnh lên dịch vụ lưu trữ thất bại');
  }
}
