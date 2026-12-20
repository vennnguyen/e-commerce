export const LOCALE_COOKIE = "NEXT_LOCALE";

export const defaultLocale = "vi";
export type Locale = string;
export type TranslationLocale = string;

export function isLocale(value: string): value is Locale {
  return typeof value === "string" && value.trim().length > 0;
}

export function normalizeLocaleCode(value?: string | null): Locale {
  if (!value) return defaultLocale;
  const normalized = value.trim().toLowerCase().split("-")[0];
  // Same rule as the backend. The cookie is the visitor's to edit, and the
  // result ends up in file paths, URLs and `<html lang>`.
  return /^[a-z]{2,3}$/.test(normalized) ? normalized : defaultLocale;
}

export function isTranslationLocale(value: string): value is TranslationLocale {
  const normalized = normalizeLocaleCode(value);
  return normalized !== defaultLocale;
}
