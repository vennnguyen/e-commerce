import { ForbiddenException } from '@nestjs/common';
import type { User } from 'src/app/user/entities/user.entity';
import { UserRole } from 'src/shared/types/enum';

/**
 * Every visitor has a session, guests included (anonymous better-auth users).
 * Throws 403 for a guest and returns the user's id otherwise.
 */
export function requireRegistered(user: User, message: string): string {
  if (user.isAnonymous || user.role === UserRole.UNREGISTER) {
    throw new ForbiddenException(message);
  }
  return user.id;
}

export const isAdmin = (user: User) => user.role === UserRole.ADMIN;
