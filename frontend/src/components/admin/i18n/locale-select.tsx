"use client";

import { useTranslations } from "next-intl";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import type { SiteLocale } from "@/types/api.type";

/** Which language to translate into. */
export function LocaleSelect({
  locales,
  value,
  onChange,
  disabled,
}: {
  locales: SiteLocale[];
  value: string;
  onChange: (code: string) => void;
  disabled?: boolean;
}) {
  const t = useTranslations("admin.translations");
  return (
    <Select value={value} onValueChange={onChange} disabled={disabled}>
      <SelectTrigger className="w-48" aria-label={t("language")}>
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        {locales.map((locale) => (
          <SelectItem key={locale.code} value={locale.code}>
            {locale.nativeName || locale.name}
            {locale.isActive ? null : ` (${t("hidden")})`}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
