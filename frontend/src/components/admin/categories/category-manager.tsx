"use client";

import { useEffect, useMemo, useState } from "react";
import { Controller, useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useTranslations } from "next-intl";
import { z } from "zod";
import { Languages, Loader2, Pencil, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import {
  useAdminCategories,
  useDeleteCategory,
  useSaveCategory,
} from "@/hooks/use-admin-catalog";
import { useHasTranslations } from "@/hooks/use-i18n";
import { toastApiError } from "@/lib/api/api-error";
import { flattenCategoryTree } from "@/lib/category-tree";
import type { AdminCategory } from "@/types/api.type";
import { CategoryTranslationDialog } from "@/components/admin/i18n/category-translation-dialog";
import { slugify } from "@/components/admin/products/product-form-model";
import { describedBy, FormRow } from "@/components/admin/products/form-bits";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

const ROOT = "root";
const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

type FormValues = {
  name: string;
  slug: string;
  parentId: string;
  description: string;
  displayOrder: string;
  isActive: boolean;
};

/** The category and everything below it: none of them can become its parent. */
function selfAndDescendants(categories: AdminCategory[], id: string): Set<string> {
  const out = new Set([id]);
  let grew = true;
  while (grew) {
    grew = false;
    for (const c of categories) {
      if (c.parentId && out.has(c.parentId) && !out.has(c.id)) {
        out.add(c.id);
        grew = true;
      }
    }
  }
  return out;
}

function CategoryDialog({
  category,
  categories,
  onClose,
}: {
  /** undefined: closed; null: new category. */
  category: AdminCategory | null;
  categories: AdminCategory[];
  onClose: () => void;
}) {
  const t = useTranslations("admin.categories");
  const tc = useTranslations("admin.common");
  const save = useSaveCategory();
  const [slugTouched, setSlugTouched] = useState(category !== null);

  const schema = useMemo(
    () =>
      z.object({
        name: z.string().trim().min(1, t("errors.required")).max(100, t("errors.tooLong", { max: 100 })),
        slug: z.string().trim().min(1, t("errors.required")).max(100, t("errors.tooLong", { max: 100 })).regex(SLUG, t("errors.slug")),
        parentId: z.string(),
        description: z.string().max(2000, t("errors.tooLong", { max: 2000 })),
        displayOrder: z.string().regex(/^\d{1,6}$/, t("errors.order")),
        isActive: z.boolean(),
      }),
    [t],
  );

  const {
    register,
    control,
    handleSubmit,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: {
      name: category?.name ?? "",
      slug: category?.slug ?? "",
      parentId: category?.parentId ?? ROOT,
      description: category?.description ?? "",
      displayOrder: String(category?.displayOrder ?? 0),
      isActive: category?.isActive ?? true,
    },
  });
  // A new category's slug follows its name until the admin edits the slug.
  const name = useWatch({ control, name: "name" });
  useEffect(() => {
    if (!slugTouched) setValue("slug", slugify(name ?? ""));
  }, [name, slugTouched, setValue]);

  const blocked = category ? selfAndDescendants(categories, category.id) : new Set<string>();
  const parents = flattenCategoryTree(categories).filter((c) => !blocked.has(c.id));

  const onSubmit = handleSubmit(async (values) => {
    try {
      await save.mutateAsync({
        id: category?.id,
        input: {
          name: values.name.trim(),
          slug: values.slug.trim(),
          description: values.description.trim() || null,
          parentId: values.parentId === ROOT ? null : values.parentId,
          isActive: values.isActive,
          displayOrder: Number(values.displayOrder),
        },
      });
      toast.success(category ? t("saved") : t("created"));
      onClose();
    } catch (error) {
      toastApiError(error, t("saveFailed"));
    }
  });

  return (
    <DialogContent className="sm:max-w-lg">
      <DialogHeader>
        <DialogTitle>{category ? t("editTitle") : t("newTitle")}</DialogTitle>
        <DialogDescription>{t("dialogDescription")}</DialogDescription>
      </DialogHeader>
      <form id="category-form" onSubmit={(e) => void onSubmit(e)} className="space-y-4" noValidate>
        <FormRow id="category-name" label={t("name")} error={errors.name?.message}>
          <Input
            {...register("name")}
            {...describedBy("category-name", errors.name?.message)}
          />
        </FormRow>
        <FormRow id="category-slug" label={t("slug")} error={errors.slug?.message}>
          <Input
            {...register("slug", { onChange: () => setSlugTouched(true) })}
            {...describedBy("category-slug", errors.slug?.message)}
            className="font-mono text-sm"
          />
        </FormRow>
        <Controller
          control={control}
          name="parentId"
          render={({ field }) => (
            <FormRow id="category-parent" label={t("parent")}>
              <Select value={field.value} onValueChange={field.onChange}>
                <SelectTrigger id="category-parent" className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value={ROOT}>{t("noParent")}</SelectItem>
                  {parents.map((c) => (
                    <SelectItem
                      key={c.id}
                      value={c.id}
                      style={{ paddingLeft: `${0.5 + c.depth}rem` }}
                    >
                      {c.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </FormRow>
          )}
        />
        <FormRow id="category-description" label={t("descriptionLabel")} error={errors.description?.message}>
          <Textarea
            {...register("description")}
            {...describedBy("category-description", errors.description?.message)}
            rows={3}
          />
        </FormRow>
        <div className="grid grid-cols-2 items-end gap-4">
          <FormRow
            id="category-order"
            label={t("displayOrder")}
            hint={t("displayOrderHint")}
            error={errors.displayOrder?.message}
          >
            <Input
              {...register("displayOrder")}
              {...describedBy("category-order", errors.displayOrder?.message)}
              inputMode="numeric"
            />
          </FormRow>
          <Controller
            control={control}
            name="isActive"
            render={({ field }) => (
              <div className="flex h-9 items-center gap-3 pb-6">
                <Switch id="category-active" checked={field.value} onCheckedChange={field.onChange} />
                <Label htmlFor="category-active">{t("isActive")}</Label>
              </div>
            )}
          />
        </div>
      </form>
      <DialogFooter>
        <Button type="button" variant="outline" onClick={onClose}>
          {tc("cancel")}
        </Button>
        <Button type="submit" form="category-form" disabled={isSubmitting}>
          {isSubmitting ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
          {category ? t("save") : t("create")}
        </Button>
      </DialogFooter>
    </DialogContent>
  );
}

export function CategoryManager() {
  const t = useTranslations("admin.categories");
  const tc = useTranslations("admin.common");
  const { data: categories = [], isLoading, isError, refetch } = useAdminCategories();
  const remove = useDeleteCategory();
  const hasTranslations = useHasTranslations();
  // undefined: dialog closed; null: creating.
  const [editing, setEditing] = useState<AdminCategory | null | undefined>(undefined);
  const [toDelete, setToDelete] = useState<AdminCategory | null>(null);
  const [translating, setTranslating] = useState<AdminCategory | null>(null);

  const rows = flattenCategoryTree(categories);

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
            {Array.from({ length: 4 }, (_, i) => (
              <Skeleton key={i} className="h-10 w-full" />
            ))}
          </div>
        ) : isError ? (
          <div className="p-10 text-center">
            <p className="mb-3 text-sm text-muted-foreground">{tc("loadFailed")}</p>
            <Button variant="outline" size="sm" onClick={() => refetch()}>
              {tc("retry")}
            </Button>
          </div>
        ) : rows.length === 0 ? (
          <p className="p-10 text-center text-sm text-muted-foreground">{t("empty")}</p>
        ) : (
          <ul className="divide-y" aria-label={t("title")}>
            {rows.map((category) => (
              <li
                key={category.id}
                className="flex items-center gap-3 px-4 py-3"
                style={{ paddingLeft: `${1 + category.depth * 1.5}rem` }}
              >
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className={category.isActive ? "font-medium" : "font-medium text-muted-foreground"}>
                      {category.name}
                    </span>
                    {!category.isActive ? <Badge variant="outline">{t("hidden")}</Badge> : null}
                  </div>
                  <span className="font-mono text-xs text-muted-foreground">/{category.slug}</span>
                </div>
                <span className="hidden text-xs text-muted-foreground sm:inline">
                  {t("orderLabel", { order: category.displayOrder })}
                </span>
                {hasTranslations ? (
                  <Button
                    variant="ghost"
                    size="icon"
                    onClick={() => setTranslating(category)}
                    aria-label={t("translateNamed", { name: category.name })}
                  >
                    <Languages className="h-4 w-4" />
                  </Button>
                ) : null}
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={() => setEditing(category)}
                  aria-label={t("editNamed", { name: category.name })}
                >
                  <Pencil className="h-4 w-4" />
                </Button>
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={() => setToDelete(category)}
                  aria-label={t("deleteNamed", { name: category.name })}
                >
                  <Trash2 className="h-4 w-4 text-destructive" />
                </Button>
              </li>
            ))}
          </ul>
        )}
      </div>

      <Dialog open={editing !== undefined} onOpenChange={(open) => !open && setEditing(undefined)}>
        {editing !== undefined ? (
          <CategoryDialog
            key={editing?.id ?? "new"}
            category={editing}
            categories={categories}
            onClose={() => setEditing(undefined)}
          />
        ) : null}
      </Dialog>

      <Dialog open={translating !== null} onOpenChange={(open) => !open && setTranslating(null)}>
        {translating ? (
          <CategoryTranslationDialog
            key={translating.id}
            category={translating}
            onClose={() => setTranslating(null)}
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
