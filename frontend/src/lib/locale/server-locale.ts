import "server-only";
import { cookies } from "next/headers";
import { LOCALE_COOKIE, normalizeLocaleCode, type Locale } from "@/i18n/config";

/** Locale of the current request, from the NEXT_LOCALE cookie (default "vi"). */
export async function getServerLocale(): Promise<Locale> {
  const cookieStore = await cookies();
  return normalizeLocaleCode(cookieStore.get(LOCALE_COOKIE)?.value);
}

/** The request's cookies as a Cookie header, to forward the session to the backend. */
export async function getServerCookieHeader(): Promise<string> {
  const cookieStore = await cookies();
  return cookieStore
    .getAll()
    .map(({ name, value }) => `${name}=${encodeURIComponent(value)}`)
    .join("; ");
}
