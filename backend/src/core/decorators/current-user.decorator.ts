import {
  createParamDecorator,
  ExecutionContext,
  UnauthorizedException,
} from '@nestjs/common';
import type { User } from 'src/app/user/entities/user.entity';
import type { AuthenticatedRequest } from 'src/core/guards/auth.guard';

/**
 * The `User` that `AuthGuard` resolved from the session. Use it only on routes
 * behind `AuthGuard` (or `@RequireRoles`); anonymous (guest) users count too.
 */
export const CurrentUser = createParamDecorator(
  (_data: unknown, context: ExecutionContext): User => {
    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();
    if (!request.user) {
      throw new UnauthorizedException('Bạn cần đăng nhập để tiếp tục');
    }
    return request.user;
  },
);
