"use client";

import { getAuthClient } from "@/lib/auth/auth-client";
import { useQueryClient } from "@tanstack/react-query";
import { useEffect, useRef } from "react";
import { authSessionQuery, useAuthSession } from "./user-auth";

const COOLDOWN_MS = 60_000;
const STORAGE_KEY = "anonymous-signin-cooldown-until";

function isInCooldown(): boolean {
  if (typeof sessionStorage === "undefined") return false;
  const until = Number(sessionStorage.getItem(STORAGE_KEY) ?? "0");
  return until > Date.now();
}

function setCooldown(ms = COOLDOWN_MS): void {
  if (typeof sessionStorage === "undefined") return;
  sessionStorage.setItem(STORAGE_KEY, String(Date.now() + ms));
}

function isRateLimitedError(err: unknown): boolean {
  if (!err || typeof err !== "object") return false;

  const status =
    (err as { status?: number }).status ??
    (err as { response?: { status?: number } }).response?.status;

  return status === 429;
}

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

export function useEnsureAnonymousSession() {
  const { data: session, isLoading } = useAuthSession();
  const queryClient = useQueryClient();
  const signingInRef = useRef(false);

  useEffect(() => {
    if (isLoading || signingInRef.current) return;
    if (session?.isAuthenticated) return;
    if (isInCooldown()) return;

    signingInRef.current = true;

    void getAuthClient()
      .signIn.anonymous()
      .then(() => {
        if (typeof sessionStorage !== "undefined") {
          sessionStorage.removeItem(STORAGE_KEY);
        }

        void queryClient.invalidateQueries({
          queryKey: ["auth", "session"],
        });
      })
      .catch((err: unknown) => {
        if (isRateLimitedError(err)) {
          setCooldown();
        }

        console.error("[auth] Anonymous sign-in failed:", err);
      })
      .finally(() => {
        signingInRef.current = false;
      });
  }, [isLoading, session?.isAuthenticated, queryClient]);
}
