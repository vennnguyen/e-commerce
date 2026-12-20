"use client";

import { getAuthClient } from "@/lib/auth/auth-client";
import { useQueryClient } from "@tanstack/react-query";
import { authSessionQuery } from "./user-auth";

/**
 * Returns a function that makes sure the visitor has a session (an anonymous
 * one for guests) before an action that needs it, such as adding to the cart.
 * Guests get their anonymous user only when they first need one, so crawlers
 * and visitors who only browse do not create users.
 *
 * An anonymous sign-in replaces the current session, so "not signed in" is
 * always checked with the server first: the cached answer may still be loading
 * (a quick click) or be older than a sign-in in another tab.
 */
export function useRequireSession() {
  const queryClient = useQueryClient();

  return async (): Promise<void> => {
    const cached = queryClient.getQueryData(authSessionQuery.queryKey);
    if (cached?.isAuthenticated) return;
    const session = await queryClient.fetchQuery({
      ...authSessionQuery,
      staleTime: 0,
    });
    if (session.isAuthenticated) return;
    const result = await getAuthClient().signIn.anonymous();
    if (result?.error) {
      throw new Error(result.error.message ?? "Anonymous sign-in failed");
    }
    await queryClient.invalidateQueries({ queryKey: ["auth", "session"] });
  };
}
