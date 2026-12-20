import "server-only";
import { serverApiGet } from "@/lib/api/server-api";
import { CACHE_SECONDS, CACHE_TAGS } from "@/lib/cache/tags";
import type { MessageTree, SiteLocale, SiteLocales } from "@/types/api.type";

/** The languages shipped in `messages/`, when the backend cannot be asked. */
const BUILT_IN: SiteLocale[] = [
  { id: "vi", code: "vi", name: "Vietnamese", nativeName: "Tiếng Việt", isDefault: true, displayOrder: 0 },
  { id: "en", code: "en", name: "English", nativeName: "English", isDefault: false, displayOrder: 1 },
];

// Every page waits for these two, so a slow backend must not hold them up.
const options = () => ({
  locale: null,
  skipAuth: true,
  next: { revalidate: CACHE_SECONDS.catalog, tags: [CACHE_TAGS.catalog] },
  signal: AbortSignal.timeout(3000),
});

export const i18nServer = {
  /** Languages the admin shows to customers. */
  async locales(): Promise<SiteLocale[]> {
    try {
      const { locales } = await serverApiGet<SiteLocales>("/i18n/locales", options());
      return locales.length > 0 ? locales : BUILT_IN;
    } catch {
      return BUILT_IN;
    }
  },

  /** The admin's changes to the UI texts; none when they cannot be loaded. */
  async messageOverrides(locale: string): Promise<MessageTree> {
    try {
      const { configJson } = await serverApiGet<{ configJson: MessageTree }>(
        "/i18n/locale-config/messages",
        { ...options(), params: { source: "ecommerce-frontend", locale } },
      );
      return configJson;
    } catch {
      return {};
    }
  },
};
