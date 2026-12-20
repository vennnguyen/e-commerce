"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { Loader2, RotateCcw, Search } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
import { useBeforeUnload } from "@/hooks/use-before-unload";
import { useAdminLocales, useAdminMessages, useSaveMessages } from "@/hooks/use-i18n";
import { toastApiError } from "@/lib/api/api-error";
import {
  flattenMessages,
  isValidOverride,
  unflattenMessages,
} from "@/lib/i18n-messages";
import type { LocaleConfig, SiteLocale } from "@/types/api.type";

const PAGE = 50;

function Editor({
  locale,
  base,
  config,
}: {
  locale: SiteLocale;
  /** Key path → text of the message file. */
  base: Record<string, string>;
  config: LocaleConfig | null;
}) {
  const t = useTranslations("admin.messages");
  const save = useSaveMessages(locale.code, locale.id);
  const saved = flattenMessages(config?.configJson ?? {});
  /** Only what was typed since the last save. */
  const [draft, setDraft] = useState<Record<string, string>>({});
  const [search, setSearch] = useState("");
  const [onlyChanged, setOnlyChanged] = useState(false);
  const [limit, setLimit] = useState(PAGE);

  const valueOf = (key: string) => draft[key] ?? saved[key] ?? "";
  const isChanged = (key: string) => valueOf(key).trim() !== "";
  const isInvalid = (key: string) =>
    isChanged(key) && !isValidOverride(valueOf(key), base[key], locale.code);

  const dirty = Object.keys(draft).some((key) => draft[key] !== (saved[key] ?? ""));
  useBeforeUnload(dirty);

  const needle = search.trim().toLowerCase();
  const keys = Object.keys(base).filter(
    (key) =>
      (!onlyChanged || key in draft || isChanged(key)) &&
      (!needle ||
        key.toLowerCase().includes(needle) ||
        base[key].toLowerCase().includes(needle) ||
        valueOf(key).toLowerCase().includes(needle)),
  );

  const onSave = async () => {
    if (Object.keys(draft).some(isInvalid)) {
      toast.error(t("fixErrors"));
      return;
    }
    // A key that is no longer in the file is dropped with this save.
    const texts = Object.fromEntries(
      Object.keys(base)
        .filter(isChanged)
        .map((key) => [key, valueOf(key)]),
    );
    try {
      await save.mutateAsync({ current: config, configJson: unflattenMessages(texts) });
      setDraft({});
      toast.success(t("saved"));
    } catch (error) {
      toastApiError(error, t("saveFailed"));
    }
  };

  return (
    <div className="space-y-4">
      <div className="sticky top-0 z-10 -mx-1 flex flex-wrap items-center gap-3 bg-muted/80 px-1 py-2 backdrop-blur">
        <div className="relative min-w-56 flex-1">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            type="search"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setLimit(PAGE);
            }}
            placeholder={t("search")}
            aria-label={t("search")}
            className="bg-background pl-9"
          />
        </div>
        <div className="flex items-center gap-2">
          <Checkbox
            id="only-changed"
            checked={onlyChanged}
            onCheckedChange={(checked) => setOnlyChanged(checked === true)}
          />
          <Label htmlFor="only-changed">{t("onlyChanged")}</Label>
        </div>
        <Button variant="outline" onClick={() => setDraft({})} disabled={!dirty || save.isPending}>
          {t("discard")}
        </Button>
        <Button onClick={() => void onSave()} disabled={!dirty || save.isPending}>
          {save.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
          {t("save")}
        </Button>
      </div>

      <p className="text-sm text-muted-foreground" aria-live="polite">
        {t("count", { count: keys.length })}
      </p>

      <ul className="divide-y rounded-lg border bg-background">
        {keys.slice(0, limit).map((key) => {
          const invalid = isInvalid(key);
          return (
            <li key={key} className="grid gap-3 px-4 py-3 md:grid-cols-2">
              <div className="min-w-0">
                <p className="break-all font-mono text-xs text-muted-foreground">{key}</p>
                <p className="mt-1 whitespace-pre-wrap text-sm">{base[key]}</p>
              </div>
              <div className="flex items-start gap-1">
                <div className="min-w-0 flex-1">
                  <Textarea
                    value={valueOf(key)}
                    onChange={(e) => setDraft({ ...draft, [key]: e.target.value })}
                    placeholder={t("placeholder")}
                    aria-label={t("overrideOf", { key })}
                    aria-invalid={invalid || undefined}
                    rows={1}
                    className="min-h-9"
                  />
                  {invalid ? (
                    <p role="alert" className="mt-1 text-xs text-destructive">
                      {t("invalid")}
                    </p>
                  ) : null}
                </div>
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={() => setDraft({ ...draft, [key]: "" })}
                  disabled={!isChanged(key)}
                  aria-label={t("reset", { key })}
                >
                  <RotateCcw className="h-4 w-4" />
                </Button>
              </div>
            </li>
          );
        })}
        {keys.length === 0 ? (
          <li className="p-10 text-center text-sm text-muted-foreground">{t("empty")}</li>
        ) : null}
      </ul>

      {keys.length > limit ? (
        <div className="text-center">
          <Button variant="outline" onClick={() => setLimit(limit + PAGE)}>
            {t("showMore", { count: keys.length - limit })}
          </Button>
        </div>
      ) : null}
    </div>
  );
}

/** UI texts of one language: the shipped text beside the admin's own. */
export function MessageEditor({
  code,
  base,
}: {
  code: string;
  base: Record<string, string>;
}) {
  const t = useTranslations("admin.messages");
  const tc = useTranslations("admin.common");
  const locales = useAdminLocales();
  const messages = useAdminMessages(code);
  const locale = locales.data?.find((l) => l.code === code);

  if (locales.isError || messages.isError) {
    return (
      <div className="p-10 text-center">
        <p className="mb-3 text-sm text-muted-foreground">{tc("loadFailed")}</p>
        <Button
          variant="outline"
          size="sm"
          onClick={() => {
            void locales.refetch();
            void messages.refetch();
          }}
        >
          {tc("retry")}
        </Button>
      </div>
    );
  }
  if (!locales.data || messages.data === undefined) {
    return (
      <div className="space-y-3">
        <Skeleton className="h-10 w-full" />
        <Skeleton className="h-64 w-full" />
      </div>
    );
  }
  if (!locale) {
    return <p className="p-10 text-center text-sm text-muted-foreground">{t("notFound")}</p>;
  }
  return <Editor key={code} locale={locale} base={base} config={messages.data} />;
}
