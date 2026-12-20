"use client";

import Link from "next/link";
import { useState, type ReactNode } from "react";
import { useForm } from "react-hook-form";
import { useTranslations } from "next-intl";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Section } from "@/components/admin/products/form-bits";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
import { useBeforeUnload } from "@/hooks/use-before-unload";
import {
  useAdminLocales,
  useProductContent,
  useSaveProductContent,
} from "@/hooks/use-i18n";
import { toastApiError } from "@/lib/api/api-error";
import type {
  ProductContent,
  ProductContentInput,
  SiteLocale,
} from "@/types/api.type";
import { LocaleSelect } from "./locale-select";

/** react-hook-form registers "" for an empty field, so blanks are "" here. */
type Blankable<T> = T extends string | null
  ? string
  : T extends (infer Item)[]
    ? Blankable<Item>[]
    : { [K in keyof T]: Blankable<T[K]> };
type FormValues = Blankable<ProductContentInput>;

function toForm(content: ProductContent): FormValues {
  const { product, options, attributes } = content;
  return {
    product: {
      name: product.translation?.name ?? "",
      shortDescription: product.translation?.shortDescription ?? "",
      description: product.translation?.description ?? "",
    },
    options: options.map(({ id, translation }) => ({
      id,
      name: translation?.name ?? "",
    })),
    optionValues: options
      .flatMap((option) => option.values)
      .map(({ id, translation }) => ({ id, label: translation?.label ?? "" })),
    attributes: attributes.map(({ id, translation }) => ({
      id,
      key: translation?.key ?? "",
      value: translation?.value ?? "",
      group: translation?.group ?? "",
    })),
  };
}

/** The original on the left, its translation on the right. */
function Pair({
  id,
  label,
  source,
  children,
}: {
  id: string;
  label: string;
  source: string | null;
  children: ReactNode;
}) {
  return (
    <div className="grid gap-2 md:grid-cols-2 md:gap-4">
      <div className="min-w-0">
        <Label htmlFor={id} className="text-xs text-muted-foreground">
          {label}
        </Label>
        <p className="mt-1 max-h-64 overflow-y-auto whitespace-pre-wrap break-words text-sm">
          {source}
        </p>
      </div>
      <div className="self-center">{children}</div>
    </div>
  );
}

function TranslationForm({
  productId,
  content,
  locales,
  locale,
  onLocaleChange,
}: {
  productId: string;
  content: ProductContent;
  locales: SiteLocale[];
  locale: string;
  onLocaleChange: (code: string) => void;
}) {
  const t = useTranslations("admin.translations");
  const tf = useTranslations("admin.productForm");
  const save = useSaveProductContent(productId, locale);
  const {
    register,
    handleSubmit,
    reset,
    formState: { isDirty, isSubmitting },
  } = useForm<FormValues>({ defaultValues: toForm(content) });
  useBeforeUnload(isDirty);

  const { product, options, attributes } = content;
  const values = options.flatMap((option) =>
    option.values.map((value) => ({ ...value, option: option.source.name })),
  );

  const onSubmit = handleSubmit(async (input) => {
    try {
      // The backend trims the texts and reads a blank one as "not translated".
      reset(toForm(await save.mutateAsync(input)));
      toast.success(t("saved"));
    } catch (error) {
      toastApiError(error, t("saveFailed"));
    }
  });

  return (
    <form onSubmit={(e) => void onSubmit(e)} noValidate>
      <div className="sticky top-0 z-10 flex flex-wrap items-center justify-between gap-3 border-b bg-background/95 px-4 py-3 backdrop-blur md:px-8">
        <div className="min-w-0">
          <p className="text-xs text-muted-foreground">
            <Link href="/admin/products" className="hover:underline">
              {tf("breadcrumb")}
            </Link>
            {" / "}
            <Link href={`/admin/products/${productId}`} className="hover:underline">
              {product.source.name}
            </Link>
          </p>
          <h1 className="font-display text-xl font-bold">{t("title")}</h1>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <LocaleSelect
            locales={locales}
            value={locale}
            onChange={onLocaleChange}
            disabled={isDirty}
          />
          <Button type="button" variant="outline" onClick={() => reset()} disabled={!isDirty || isSubmitting}>
            {t("discard")}
          </Button>
          <Button type="submit" disabled={!isDirty || isSubmitting}>
            {isSubmitting ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
            {t("save")}
          </Button>
        </div>
      </div>

      <div className="max-w-5xl space-y-6 p-4 md:p-8">
        <p className="text-sm text-muted-foreground">{t("blankHint")}</p>

        <Section title={tf("basicTitle")}>
          <Pair id="t-name" label={tf("name")} source={product.source.name}>
            <Input id="t-name" {...register("product.name")} maxLength={255} lang={locale} />
          </Pair>
          {product.source.shortDescription ? (
            <Pair id="t-short" label={tf("shortDescription")} source={product.source.shortDescription}>
              <Textarea id="t-short" {...register("product.shortDescription")} rows={2} lang={locale} />
            </Pair>
          ) : null}
          {product.source.description ? (
            <Pair id="t-description" label={tf("description")} source={product.source.description}>
              <Textarea id="t-description" {...register("product.description")} className="min-h-64" lang={locale} />
            </Pair>
          ) : null}
        </Section>

        {options.length > 0 ? (
          <Section title={t("optionsTitle")}>
            {options.map((option, index) => (
              <Pair key={option.id} id={`t-option-${index}`} label={t("option")} source={option.source.name}>
                <Input id={`t-option-${index}`} {...register(`options.${index}.name`)} maxLength={255} lang={locale} />
              </Pair>
            ))}
            {values.map((value, index) => (
              <Pair key={value.id} id={`t-value-${index}`} label={value.option ?? ""} source={value.source.label}>
                <Input id={`t-value-${index}`} {...register(`optionValues.${index}.label`)} maxLength={255} lang={locale} />
              </Pair>
            ))}
          </Section>
        ) : null}

        {attributes.length > 0 ? (
          <Section title={tf("attributesTitle")}>
            {attributes.map(({ id, source }, index) => (
              <div key={id} className="grid gap-2 border-b pb-4 last:border-0 last:pb-0 md:grid-cols-2 md:gap-4">
                <p className="self-center break-words text-sm">
                  {source.group ? (
                    <span className="block text-xs text-muted-foreground">{source.group}</span>
                  ) : null}
                  <span className="font-medium">{source.key}:</span> {source.value}
                </p>
                <div className="grid gap-2 sm:grid-cols-2">
                  {source.group ? (
                    <Input
                      {...register(`attributes.${index}.group`)}
                      aria-label={t("translationOf", { text: source.group })}
                      placeholder={tf("attributeGroup")}
                      maxLength={255}
                      lang={locale}
                      className="sm:col-span-2"
                    />
                  ) : null}
                  <Input
                    {...register(`attributes.${index}.key`)}
                    aria-label={t("translationOf", { text: source.key ?? "" })}
                    placeholder={tf("attributeKey")}
                    maxLength={255}
                    lang={locale}
                  />
                  <Input
                    {...register(`attributes.${index}.value`)}
                    aria-label={t("translationOf", { text: source.value ?? "" })}
                    placeholder={tf("attributeValue")}
                    lang={locale}
                  />
                </div>
              </div>
            ))}
          </Section>
        ) : null}
      </div>
    </form>
  );
}

export function ProductTranslationEditor({ id }: { id: string }) {
  const t = useTranslations("admin.translations");
  const tc = useTranslations("admin.common");
  const locales = useAdminLocales();
  const [selected, setSelected] = useState<string>();
  const targets = (locales.data ?? []).filter((l) => !l.isDefault);
  const locale = selected ?? targets[0]?.code ?? "";
  const content = useProductContent(id, locale);

  if (locales.isError || content.isError) {
    return (
      <div className="flex flex-col items-center gap-3 p-16 text-center">
        <p className="text-muted-foreground">{tc("loadFailed")}</p>
        <Button
          variant="outline"
          onClick={() => {
            void locales.refetch();
            void content.refetch();
          }}
        >
          {tc("retry")}
        </Button>
      </div>
    );
  }
  if (locales.data && !locale) {
    return (
      <div className="flex flex-col items-center gap-3 p-16 text-center">
        <p className="text-muted-foreground">{t("noLocales")}</p>
        <Button asChild>
          <Link href="/admin/locales">{t("manageLocales")}</Link>
        </Button>
      </div>
    );
  }
  if (!content.data) {
    return (
      <div className="space-y-4 p-4 md:p-8">
        <Skeleton className="h-10 w-1/3" />
        <Skeleton className="h-64 w-full" />
      </div>
    );
  }
  return (
    <TranslationForm
      key={locale}
      productId={id}
      content={content.data}
      locales={targets}
      locale={locale}
      onLocaleChange={setSelected}
    />
  );
}
