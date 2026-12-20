"use client";

import Link from "next/link";
import { useState } from "react";
import { useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useTranslations } from "next-intl";
import { Languages, Loader2, Pencil, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { z } from "zod";
import { describedBy, FormRow } from "@/components/admin/products/form-bits";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { Switch } from "@/components/ui/switch";
import { useAdminLocales, useDeleteLocale, useSaveLocale } from "@/hooks/use-i18n";
import { toastApiError } from "@/lib/api/api-error";
import type { SiteLocale } from "@/types/api.type";

function LocaleDialog({
  locale,
  nextOrder,
  onClose,
}: {
  locale: SiteLocale | null;
  nextOrder: number;
  onClose: () => void;
}) {
  const t = useTranslations("admin.locales");
  const tc = useTranslations("admin.common");
  const save = useSaveLocale();

  const required = z.string().trim().min(1, t("errors.required")).max(100, t("errors.tooLong", { max: 100 }));
  const schema = z.object({
    code: z.string().trim().toLowerCase().regex(/^[a-z]{2,3}$/, t("errors.code")),
    name: required,
    nativeName: required,
    displayOrder: z.string().regex(/^\d{1,6}$/, t("errors.order")),
    isActive: z.boolean(),
  });

  const {
    register,
    control,
    handleSubmit,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm<z.infer<typeof schema>>({
    resolver: zodResolver(schema),
    defaultValues: {
      code: locale?.code ?? "",
      name: locale?.name ?? "",
      nativeName: locale?.nativeName ?? "",
      displayOrder: String(locale?.displayOrder ?? nextOrder),
      isActive: locale?.isActive ?? true,
    },
  });
  const isActive = useWatch({ control, name: "isActive" });

  const onSubmit = handleSubmit(async (values) => {
    try {
      await save.mutateAsync({
        id: locale?.id,
        input: { ...values, displayOrder: Number(values.displayOrder) },
      });
      toast.success(t("saved"));
      onClose();
    } catch (error) {
      toastApiError(error, t("saveFailed"));
    }
  });

  return (
    <DialogContent className="sm:max-w-md">
      <DialogHeader>
        <DialogTitle>{locale ? t("editTitle") : t("newTitle")}</DialogTitle>
        <DialogDescription>{t("dialogDescription")}</DialogDescription>
      </DialogHeader>
      <form id="locale-form" onSubmit={(e) => void onSubmit(e)} className="space-y-4" noValidate>
        <div className="grid grid-cols-2 gap-4">
          <FormRow id="locale-code" label={t("code")} hint={t("codeHint")} error={errors.code?.message}>
            <Input
              {...register("code")}
              {...describedBy("locale-code", errors.code?.message)}
              readOnly={locale?.isDefault}
              maxLength={3}
              className="font-mono"
            />
          </FormRow>
          <FormRow id="locale-order" label={t("displayOrder")} error={errors.displayOrder?.message}>
            <Input
              {...register("displayOrder")}
              {...describedBy("locale-order", errors.displayOrder?.message)}
              inputMode="numeric"
            />
          </FormRow>
        </div>
        <FormRow id="locale-native" label={t("nativeName")} hint={t("nativeNameHint")} error={errors.nativeName?.message}>
          <Input {...register("nativeName")} {...describedBy("locale-native", errors.nativeName?.message)} />
        </FormRow>
        <FormRow id="locale-name" label={t("name")} error={errors.name?.message}>
          <Input {...register("name")} {...describedBy("locale-name", errors.name?.message)} />
        </FormRow>
        {!locale?.isDefault ? (
          <div className="flex items-center gap-3">
            <Switch
              id="locale-active"
              checked={isActive}
              onCheckedChange={(checked) => setValue("isActive", checked)}
            />
            <Label htmlFor="locale-active">{t("isActive")}</Label>
          </div>
        ) : null}
      </form>
      <DialogFooter>
        <Button type="button" variant="outline" onClick={onClose}>
          {tc("cancel")}
        </Button>
        <Button type="submit" form="locale-form" disabled={isSubmitting}>
          {isSubmitting ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
          {t("save")}
        </Button>
      </DialogFooter>
    </DialogContent>
  );
}

export function LocaleManager() {
  const t = useTranslations("admin.locales");
  const tc = useTranslations("admin.common");
  const { data: locales = [], isLoading, isError, refetch } = useAdminLocales();
  const remove = useDeleteLocale();
  // undefined: dialog closed; null: creating.
  const [editing, setEditing] = useState<SiteLocale | null | undefined>(undefined);
  const [toDelete, setToDelete] = useState<SiteLocale | null>(null);

  const confirmDelete = async () => {
    if (!toDelete) return;
    try {
      await remove.mutateAsync(toDelete.id);
      toast.success(t("deleted", { name: toDelete.name }));
    } catch (error) {
      toastApiError(error, t("deleteFailed"));
    } finally {
      setToDelete(null);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex justify-end">
        <Button onClick={() => setEditing(null)}>
          <Plus className="h-4 w-4" />
          {t("new")}
        </Button>
      </div>

      <div className="rounded-lg border bg-background">
        {isLoading ? (
          <div className="space-y-2 p-4">
            <Skeleton className="h-10 w-full" />
            <Skeleton className="h-10 w-full" />
          </div>
        ) : isError ? (
          <div className="p-10 text-center">
            <p className="mb-3 text-sm text-muted-foreground">{tc("loadFailed")}</p>
            <Button variant="outline" size="sm" onClick={() => refetch()}>
              {tc("retry")}
            </Button>
          </div>
        ) : (
          <ul className="divide-y" aria-label={t("title")}>
            {locales.map((locale) => (
              <li key={locale.id} className="flex items-center gap-1 px-4 py-3 sm:gap-3">
                <span className="w-8 shrink-0 font-mono text-sm uppercase text-muted-foreground">{locale.code}</span>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-medium">{locale.nativeName || locale.name}</span>
                    {locale.isDefault ? <Badge variant="secondary">{t("default")}</Badge> : null}
                    {!locale.isActive ? <Badge variant="outline">{t("hidden")}</Badge> : null}
                  </div>
                  <span className="text-xs text-muted-foreground">{locale.name}</span>
                </div>
                <Button variant="outline" size="sm" asChild>
                  <Link
                    href={`/admin/locales/${locale.code}`}
                    aria-label={`${t("editMessages")}: ${locale.name}`}
                  >
                    <Languages className="h-4 w-4" />
                    <span className="hidden sm:inline">{t("editMessages")}</span>
                  </Link>
                </Button>
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={() => setEditing(locale)}
                  aria-label={t("editNamed", { name: locale.name })}
                >
                  <Pencil className="h-4 w-4" />
                </Button>
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={() => setToDelete(locale)}
                  disabled={locale.isDefault}
                  aria-label={t("deleteNamed", { name: locale.name })}
                >
                  <Trash2 className="h-4 w-4 text-destructive" />
                </Button>
              </li>
            ))}
          </ul>
        )}
      </div>
      <p className="text-sm text-muted-foreground">{t("contentHint")}</p>

      <Dialog open={editing !== undefined} onOpenChange={(open) => !open && setEditing(undefined)}>
        {editing !== undefined ? (
          <LocaleDialog
            key={editing?.id ?? "new"}
            locale={editing}
            nextOrder={Math.max(-1, ...locales.map((l) => l.displayOrder)) + 1}
            onClose={() => setEditing(undefined)}
          />
        ) : null}
      </Dialog>

      <AlertDialog open={toDelete !== null} onOpenChange={(open) => !open && setToDelete(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{t("deleteTitle")}</AlertDialogTitle>
            <AlertDialogDescription>
              {t("deleteDescription", { name: toDelete?.name ?? "" })}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{tc("cancel")}</AlertDialogCancel>
            <AlertDialogAction
              onClick={(e) => {
                e.preventDefault();
                void confirmDelete();
              }}
              disabled={remove.isPending}
              className="bg-destructive text-white hover:bg-destructive/90"
            >
              {tc("delete")}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
