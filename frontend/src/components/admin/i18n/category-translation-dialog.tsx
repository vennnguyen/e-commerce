"use client";

import { useState } from "react";
import { useForm } from "react-hook-form";
import { useTranslations } from "next-intl";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import { describedBy, FormRow } from "@/components/admin/products/form-bits";
import { Button } from "@/components/ui/button";
import {
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
import {
  useAdminLocales,
  useCategoryTranslations,
  useSaveCategoryTranslation,
} from "@/hooks/use-i18n";
import { toastApiError } from "@/lib/api/api-error";
import type {
  AdminCategory,
  CategoryTranslation,
  SiteLocale,
} from "@/types/api.type";
import { LocaleSelect } from "./locale-select";

function TranslationForm({
  category,
  translation,
  locales,
  locale,
  onLocaleChange,
  onClose,
}: {
  category: AdminCategory;
  translation: CategoryTranslation | undefined;
  locales: SiteLocale[];
  locale: string;
  onLocaleChange: (code: string) => void;
  onClose: () => void;
}) {
  const t = useTranslations("admin.translations");
  const tc = useTranslations("admin.common");
  const save = useSaveCategoryTranslation(category.id);
  const {
    register,
    handleSubmit,
    formState: { errors, isDirty, isSubmitting },
  } = useForm({
    defaultValues: {
      name: translation?.name ?? "",
      description: translation?.description ?? "",
    },
  });

  const onSubmit = handleSubmit(async (values) => {
    const name = values.name.trim();
    const description = values.description.trim() || null;
    try {
      await save.mutateAsync({ locale, input: name ? { name, description } : null });
      toast.success(name ? t("saved") : t("removed"));
      onClose();
    } catch (error) {
      toastApiError(error, t("saveFailed"));
    }
  });

  return (
    <>
      <form
        id="category-translation-form"
        onSubmit={(e) => void onSubmit(e)}
        className="space-y-4"
        noValidate
      >
        <LocaleSelect
          locales={locales}
          value={locale}
          onChange={onLocaleChange}
          disabled={isDirty}
        />
        <FormRow
          id="translated-name"
          label={t("name")}
          hint={t("original", { text: category.name })}
          error={errors.name?.message}
        >
          <Input
            {...register("name", {
              validate: (value, { description }) =>
                Boolean(value.trim()) || !description.trim() || t("nameRequired"),
            })}
            {...describedBy("translated-name", errors.name?.message)}
            maxLength={150}
            lang={locale}
          />
        </FormRow>
        <FormRow
          id="translated-description"
          label={t("description")}
          hint={category.description ? t("original", { text: category.description }) : undefined}
        >
          <Textarea id="translated-description" {...register("description")} rows={3} lang={locale} />
        </FormRow>
        <p className="text-xs text-muted-foreground">{t("blankHint")}</p>
      </form>
      <DialogFooter>
        <Button type="button" variant="outline" onClick={onClose}>
          {tc("cancel")}
        </Button>
        <Button type="submit" form="category-translation-form" disabled={!isDirty || isSubmitting}>
          {isSubmitting ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
          {t("save")}
        </Button>
      </DialogFooter>
    </>
  );
}

export function CategoryTranslationDialog({
  category,
  onClose,
}: {
  category: AdminCategory;
  onClose: () => void;
}) {
  const t = useTranslations("admin.translations");
  const tc = useTranslations("admin.common");
  const locales = useAdminLocales();
  const translations = useCategoryTranslations(category.id);
  const [selected, setSelected] = useState<string>();

  const targets = (locales.data ?? []).filter((l) => !l.isDefault);
  const locale = selected ?? targets[0]?.code;

  return (
    <DialogContent className="sm:max-w-lg">
      <DialogHeader>
        <DialogTitle>{t("categoryTitle", { name: category.name })}</DialogTitle>
        <DialogDescription>{t("categoryDescription")}</DialogDescription>
      </DialogHeader>
      {locales.isError || translations.isError ? (
        <p className="py-6 text-center text-sm text-muted-foreground">{tc("loadFailed")}</p>
      ) : !locales.data || translations.isFetching || !translations.data ? (
        <Skeleton className="h-48 w-full" />
      ) : !locale ? (
        <p className="py-6 text-center text-sm text-muted-foreground">{t("noLocales")}</p>
      ) : (
        <TranslationForm
          key={locale}
          category={category}
          translation={translations.data.find((row) => row.locale === locale)}
          locales={targets}
          locale={locale}
          onLocaleChange={setSelected}
          onClose={onClose}
        />
      )}
    </DialogContent>
  );
}
