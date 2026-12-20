"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Controller,
  FormProvider,
  useFieldArray,
  useForm,
  useFormContext,
  useWatch,
} from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useTranslations } from "next-intl";
import { ExternalLink, Languages, Loader2, Plus, X } from "lucide-react";
import { toast } from "sonner";
import { useAdminCategories } from "@/hooks/use-admin-catalog";
import {
  useCreateProduct,
  useUpdateProduct,
} from "@/hooks/use-admin-products";
import { useHasTranslations } from "@/hooks/use-i18n";
import { useBeforeUnload } from "@/hooks/use-before-unload";
import { toastApiError } from "@/lib/api/api-error";
import { flattenCategoryTree } from "@/lib/category-tree";
import type { ProductDetailView } from "@/types/api.type";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  emptyProductForm,
  formToInput,
  productToForm,
  slugify,
  type ProductFormValues,
} from "./product-form-model";
import { productFormSchema } from "./product-form-schema";
import { describedBy, FieldMessage, FormRow, Section } from "./form-bits";
import { ProductVariantsEditor } from "./product-variants-editor";
import { ProductImagesManager } from "./product-images-manager";

function AttributesEditor() {
  const t = useTranslations("admin.productForm");
  const {
    control,
    register,
    formState: { errors },
  } = useFormContext<ProductFormValues>();
  const { fields, append, remove } = useFieldArray({ control, name: "attributes" });

  return (
    <Section
      title={t("attributesTitle")}
      description={t("attributesDescription")}
      actions={
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => append({ group: "", key: "", value: "", isFilterable: false })}
        >
          <Plus className="h-4 w-4" />
          {t("addAttribute")}
        </Button>
      }
    >
      {fields.length === 0 ? (
        <p className="text-sm text-muted-foreground">{t("noAttributes")}</p>
      ) : (
        <div className="space-y-2">
          <div className="hidden grid-cols-[1fr_1fr_2fr_auto_auto] gap-2 text-xs text-muted-foreground md:grid">
            <span>{t("attributeGroup")}</span>
            <span>{t("attributeKey")}</span>
            <span>{t("attributeValue")}</span>
            <span>{t("attributeFilterable")}</span>
            <span className="w-9" />
          </div>
          {fields.map((field, index) => {
            const rowErrors = errors.attributes?.[index];
            const base = `attribute-${index}`;
            return (
              <div
                key={field.id}
                className="grid grid-cols-1 items-start gap-2 md:grid-cols-[1fr_1fr_2fr_auto_auto]"
              >
                <Input
                  {...register(`attributes.${index}.group`)}
                  placeholder={t("attributeGroupPlaceholder")}
                  aria-label={t("attributeGroup")}
                />
                <div>
                  <Input
                    {...register(`attributes.${index}.key`)}
                    {...describedBy(`${base}-key`, rowErrors?.key?.message)}
                    placeholder={t("attributeKeyPlaceholder")}
                    aria-label={t("attributeKey")}
                  />
                  <FieldMessage id={`${base}-key-error`} message={rowErrors?.key?.message} />
                </div>
                <div>
                  <Input
                    {...register(`attributes.${index}.value`)}
                    {...describedBy(`${base}-value`, rowErrors?.value?.message)}
                    placeholder={t("attributeValuePlaceholder")}
                    aria-label={t("attributeValue")}
                  />
                  <FieldMessage id={`${base}-value-error`} message={rowErrors?.value?.message} />
                </div>
                <Controller
                  control={control}
                  name={`attributes.${index}.isFilterable`}
                  render={({ field: f }) => (
                    <div className="flex h-9 items-center justify-center">
                      <Checkbox
                        checked={f.value}
                        onCheckedChange={(checked) => f.onChange(checked === true)}
                        aria-label={t("attributeFilterable")}
                      />
                    </div>
                  )}
                />
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  onClick={() => remove(index)}
                  aria-label={t("removeAttribute")}
                >
                  <X className="h-4 w-4" />
                </Button>
              </div>
            );
          })}
        </div>
      )}
    </Section>
  );
}

export function ProductForm({ product }: { product?: ProductDetailView }) {
  const t = useTranslations("admin.productForm");
  const tErrors = useTranslations("admin.productForm.errors");
  const router = useRouter();
  const isEdit = Boolean(product);
  const create = useCreateProduct();
  const update = useUpdateProduct(product?.id ?? "");
  const { data: categories = [], isLoading: categoriesLoading } = useAdminCategories();
  // A new product's slug follows its name until the admin edits the slug.
  const [slugTouched, setSlugTouched] = useState(isEdit);

  const schema = useMemo(() => productFormSchema(tErrors), [tErrors]);
  const form = useForm<ProductFormValues>({
    resolver: zodResolver(schema),
    defaultValues: product ? productToForm(product) : emptyProductForm(),
  });
  const {
    control,
    register,
    handleSubmit,
    setValue,
    reset,
    formState: { errors, isDirty, isSubmitting },
  } = form;

  const name = useWatch({ control, name: "name" });
  const hasVariants = (useWatch({ control, name: "variants" }) ?? []).length > 0;

  useEffect(() => {
    if (!slugTouched) setValue("slug", slugify(name ?? ""));
  }, [name, slugTouched, setValue]);

  useBeforeUnload(isDirty);

  const onInvalid = () => toast.error(t("fixErrors"));

  const onSubmit = handleSubmit(async (values) => {
    const input = formToInput(values);
    try {
      if (product) {
        const saved = await update.mutateAsync(input);
        reset(productToForm(saved));
        toast.success(t("saved"));
      } else {
        const saved = await create.mutateAsync(input);
        reset(productToForm(saved));
        toast.success(t("created"));
        router.replace(`/admin/products/${saved.id}`);
      }
    } catch (error) {
      toastApiError(error, t("saveFailed"));
    }
  }, onInvalid);

  const categoryOptions = flattenCategoryTree(categories);
  const hasTranslations = useHasTranslations();

  // The product may sit in a category that was deleted (absent from the list).
  const categoryMissing =
    product?.categoryId && !categories.some((c) => c.id === product.categoryId);

  return (
    <FormProvider {...form}>
      <form onSubmit={(e) => void onSubmit(e)} noValidate>
        <div className="sticky top-0 z-10 flex flex-wrap items-center justify-between gap-3 border-b bg-background/95 px-4 py-3 backdrop-blur md:px-8">
          <div className="min-w-0">
            <p className="text-xs text-muted-foreground">
              <Link href="/admin/products" className="hover:underline">
                {t("breadcrumb")}
              </Link>
            </p>
            <h1 className="truncate font-display text-xl font-bold">
              {product ? product.name : t("newTitle")}
            </h1>
          </div>
          <div className="flex items-center gap-2">
            {product ? (
              <>
                {hasTranslations ? (
                  <Button type="button" variant="ghost" size="sm" asChild>
                    <Link href={`/admin/products/${product.id}/translations`}>
                      <Languages className="h-4 w-4" />
                      {t("translations")}
                    </Link>
                  </Button>
                ) : null}
                <Button type="button" variant="ghost" size="sm" asChild>
                  <Link href={`/product/${product.id}`} target="_blank">
                    <ExternalLink className="h-4 w-4" />
                    {t("viewInStore")}
                  </Link>
                </Button>
              </>
            ) : null}
            <Button type="button" variant="outline" asChild>
              <Link href="/admin/products">{t("cancel")}</Link>
            </Button>
            <Button type="submit" disabled={isSubmitting || (isEdit && !isDirty)}>
              {isSubmitting ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
              {isEdit ? t("save") : t("create")}
            </Button>
          </div>
        </div>

        <div className="grid gap-6 p-4 md:p-8 xl:grid-cols-[minmax(0,1fr)_340px]">
          <div className="min-w-0 space-y-6">
            <Section title={t("basicTitle")}>
              <FormRow id="name" label={t("name")} error={errors.name?.message}>
                <Input {...register("name")} {...describedBy("name", errors.name?.message)} />
              </FormRow>
              <div className="grid gap-4 md:grid-cols-2">
                <FormRow
                  id="slug"
                  label={t("slug")}
                  hint={t("slugHint")}
                  error={errors.slug?.message}
                >
                  <Input
                    {...register("slug", { onChange: () => setSlugTouched(true) })}
                    {...describedBy("slug", errors.slug?.message)}
                    className="font-mono text-sm"
                  />
                </FormRow>
                <FormRow id="sku" label={t("sku")} error={errors.sku?.message}>
                  <Input
                    {...register("sku")}
                    {...describedBy("sku", errors.sku?.message)}
                    className="font-mono text-sm"
                  />
                </FormRow>
              </div>
              <FormRow
                id="shortDescription"
                label={t("shortDescription")}
                error={errors.shortDescription?.message}
              >
                <Input
                  {...register("shortDescription")}
                  {...describedBy("shortDescription", errors.shortDescription?.message)}
                />
              </FormRow>
              <FormRow
                id="description"
                label={t("description")}
                hint={t("descriptionHint")}
                error={errors.description?.message}
              >
                <Textarea
                  {...register("description")}
                  {...describedBy("description", errors.description?.message)}
                  rows={8}
                />
              </FormRow>
            </Section>

            <ProductVariantsEditor />
            <AttributesEditor />
          </div>

          <div className="space-y-6">
            <Section title={t("statusTitle")}>
              <Controller
                control={control}
                name="isActive"
                render={({ field }) => (
                  <div className="flex items-center justify-between gap-4">
                    <Label htmlFor="isActive" className="flex flex-col items-start gap-0.5">
                      <span>{t("isActive")}</span>
                      <span className="text-xs font-normal text-muted-foreground">
                        {t("isActiveHint")}
                      </span>
                    </Label>
                    <Switch id="isActive" checked={field.value} onCheckedChange={field.onChange} />
                  </div>
                )}
              />
              <Controller
                control={control}
                name="isFeatured"
                render={({ field }) => (
                  <div className="flex items-center justify-between gap-4">
                    <Label htmlFor="isFeatured" className="flex flex-col items-start gap-0.5">
                      <span>{t("isFeatured")}</span>
                      <span className="text-xs font-normal text-muted-foreground">
                        {t("isFeaturedHint")}
                      </span>
                    </Label>
                    <Switch id="isFeatured" checked={field.value} onCheckedChange={field.onChange} />
                  </div>
                )}
              />
            </Section>

            <Section title={t("categoryTitle")}>
              <Controller
                control={control}
                name="categoryId"
                render={({ field }) => (
                  <FormRow id="categoryId" label={t("category")} error={errors.categoryId?.message}>
                    <Select value={field.value} onValueChange={field.onChange} disabled={categoriesLoading}>
                      <SelectTrigger
                        {...describedBy("categoryId", errors.categoryId?.message)}
                        className="w-full"
                      >
                        <SelectValue placeholder={t("categoryPlaceholder")} />
                      </SelectTrigger>
                      <SelectContent>
                        {categoryMissing && product?.category ? (
                          <SelectItem value={product.category.id}>{product.category.name}</SelectItem>
                        ) : null}
                        {categoryOptions.map((category) => (
                          <SelectItem
                            key={category.id}
                            value={category.id}
                            style={{ paddingLeft: `${0.5 + category.depth}rem` }}
                          >
                            {category.name}
                            {category.isActive ? null : ` (${t("hiddenCategory")})`}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </FormRow>
                )}
              />
            </Section>

            <Section title={t("pricingTitle")}>
              <FormRow
                id="price"
                label={t("price")}
                hint={hasVariants ? t("priceHintVariants") : undefined}
                error={errors.price?.message}
              >
                <Input {...register("price")} {...describedBy("price", errors.price?.message)} inputMode="numeric" />
              </FormRow>
              <FormRow
                id="compareAtPrice"
                label={t("compareAtPrice")}
                hint={t("compareAtPriceHint")}
                error={errors.compareAtPrice?.message}
              >
                <Input
                  {...register("compareAtPrice")}
                  {...describedBy("compareAtPrice", errors.compareAtPrice?.message)}
                  inputMode="numeric"
                />
              </FormRow>
              <FormRow
                id="stockQuantity"
                label={t("stockQuantity")}
                hint={hasVariants ? t("stockHintVariants") : undefined}
                error={errors.stockQuantity?.message}
              >
                <Input
                  {...register("stockQuantity")}
                  {...describedBy("stockQuantity", errors.stockQuantity?.message)}
                  inputMode="numeric"
                  readOnly={hasVariants}
                  className={hasVariants ? "bg-muted" : undefined}
                />
              </FormRow>
              <FormRow id="weight" label={t("weight")} error={errors.weight?.message}>
                <Input {...register("weight")} {...describedBy("weight", errors.weight?.message)} inputMode="numeric" />
              </FormRow>
            </Section>

            {product ? (
              <ProductImagesManager productId={product.id} images={product.images ?? []} />
            ) : (
              <p className="rounded-lg border border-dashed p-4 text-sm text-muted-foreground">
                {t("imagesAfterCreate")}
              </p>
            )}
          </div>
        </div>
      </form>
    </FormProvider>
  );
}
