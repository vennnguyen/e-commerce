// Must match `UserRole` in backend/src/shared/types/enum.ts and the Postgres
// `user_role_enum`: better-auth writes these strings straight into that column.
export const USER_ROLE = {
  ADMIN: "admin",
  CUSTOMER: "customer",
  UNREGISTER: "unregister",
} as const;

export type UserRole = (typeof USER_ROLE)[keyof typeof USER_ROLE];
