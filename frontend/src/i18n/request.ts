import { getRequestConfig } from "next-intl/server";
import { cookies } from "next/headers";
import { mergeMessages } from "@/lib/i18n-messages";
import { i18nServer } from "@/services/i18n.server";
import { defaultLocale, LOCALE_COOKIE, normalizeLocaleCode } from "./config";
import { loadMessageFile } from "./messages";

export { defaultLocale, type Locale, LOCALE_COOKIE } from "./config";

export default getRequestConfig(async () => {
  let localeCookie: string | undefined;
  try {
    const cookieStore = await cookies();
    localeCookie = cookieStore.get(LOCALE_COOKIE)?.value;
  } catch {
    localeCookie = undefined;
  }

  // A language the admin has hidden since falls back to the default one, as
  // the backend does for the catalog texts.
  const requested = normalizeLocaleCode(localeCookie);
  const active = await i18nServer.locales();
  const locale = active.some(({ code }) => code === requested)
    ? requested
    : defaultLocale;

  const [messages, overrides] = await Promise.all([
    loadMessageFile(locale),
    i18nServer.messageOverrides(locale),
  ]);
  return { locale, messages: mergeMessages(messages, overrides) };
});
