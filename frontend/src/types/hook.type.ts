import { User } from "better-auth";
import type { User as ApiUser } from "@/types/api.type";

// GET /auth/me returns the backend's UserResponseDto, not a better-auth User.
export type AuthMeResponse = {
  success: boolean;
  authenticated: boolean;
  user?: ApiUser;
};

export type AuthSession= {
    user: User | null; 
    isGuest: boolean;
    isAuthenticated: boolean;
}