import axios from "axios";
import { internalApi, internalSecret } from "@/lib/auth/internal-api";

/**
 * Moves a guest's cart into the account they just signed up or signed in with.
 * Runs in better-auth's `onLinkAccount`, before the anonymous user is deleted.
 * Never throws: a failed merge must not block signing in.
 */
export async function mergeGuestCart(
  anonymousUserId: string,
  userId: string,
): Promise<void> {
  const secret = internalSecret("guest cart was NOT merged");
  if (!secret) return;

  try {
    await internalApi.post(
      "/cart/merge",
      { anonymousUserId, userId },
      { headers: { "X-Internal-Secret": secret } },
    );
  } catch (error) {
    const status = axios.isAxiosError(error)
      ? error.response?.status
      : undefined;
    console.error(
      `[auth] Guest cart merge failed${status ? ` (${status})` : ""}`,
    );
  }
}
