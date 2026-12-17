"use client";

import { useMemo } from "react";
import {
  useFieldArray,
  useFormContext,
  useWatch,
  type FieldErrors,
} from "react-hook-form";
import { useTranslations } from "next-intl";
import { AlertTriangle, Plus, RefreshCw, Trash2, X } from "lucide-react";
import { toast } from "sonner";
import { formatVnd } from "@/lib/format";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import {
  assignValueCodes,
  buildVariants,
  MAX_VARIANTS,
  variantsMatchOptions,
  type ProductFormValues,
} from "./product-form-model";
import { describedBy, FieldMessage, Section } from "./form-bits";

const emptyValue = () => ({ label: "", value: "", priceModifier: "", metadata: null });

function OptionValues({ optionIndex }: { optionIndex: number }) {
  const t = useTranslations("admin.productForm");
  const {
    control,
    register,
    formState: { errors },
  } = useFormContext<ProductFormValues>();
  const { fields, append, remove } = useFieldArray({
    control,
    name: `options.${optionIndex}.values`,
  });
  const optionErrors = errors.options?.[optionIndex];

  return (
    <div className="space-y-2">
      {fields.map((field, valueIndex) => {
        const labelError = optionErrors?.values?.[valueIndex]?.label?.message;
        const modifierError =
          optionErrors?.values?.[valueIndex]?.priceModifier?.message;
        const base = `option-${optionIndex}-value-${valueIndex}`;
        return (
          <div key={field.id} className="flex items-start gap-2">
            <div className="flex-1">
              <Input
                {...register(`options.${optionIndex}.values.${valueIndex}.label`)}
                {...describedBy(`${base}-label`, labelError)}
                placeholder={t("valueLabelPlaceholder")}
                aria-label={t("valueLabel")}
              />
              <FieldMessage id={`${base}-label-error`} message={labelError} />
            </div>
            <div className="w-40">
              <Input
                {...register(
                  `options.${optionIndex}.values.${valueIndex}.priceModifier`,
                )}
                {...describedBy(`${base}-modifier`, modifierError)}
                inputMode="numeric"
                placeholder={t("priceModifierPlaceholder")}
                aria-label={t("priceModifier")}
              />
              <FieldMessage id={`${base}-modifier-error`} message={modifierError} />
            </div>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              onClick={() => remove(valueIndex)}
              disabled={fields.length === 1}
              aria-label={t("removeValue")}
            >
              <X className="h-4 w-4" />
            </Button>
          </div>
        );
      })}
      <FieldMessage message={optionErrors?.values?.root?.message ?? optionErrors?.values?.message} />
      <Button
        type="button"
        variant="ghost"
        size="sm"
        onClick={() => append(emptyValue())}
      >
        <Plus className="h-4 w-4" />
        {t("addValue")}
      </Button>
    </div>
  );
}

function variantsError(errors: FieldErrors<ProductFormValues>) {
  const v = errors.variants;
  return v?.root?.message ?? v?.message;
}

export function ProductVariantsEditor() {
  const t = useTranslations("admin.productForm");
  const {
    control,
    register,
    getValues,
    setValue,
    trigger,
    formState: { errors, isSubmitted },
  } = useFormContext<ProductFormValues>();
  const options = useFieldArray({ control, name: "options" });
  const variants = useFieldArray({ control, name: "variants" });

  const watchedOptions = useWatch({ control, name: "options" });
  const watchedVariants = useWatch({ control, name: "variants" });
  const basePrice = useWatch({ control, name: "price" });

  const labelByCode = useMemo(() => {
    const map = new Map<string, { label: string; modifier: number }>();
    for (const option of watchedOptions ?? []) {
      for (const value of option.values ?? []) {
        if (value.value) {
          map.set(value.value, {
            label: value.label || value.value,
            modifier: Number(value.priceModifier) || 0,
          });
        }
      }
    }
    return map;
  }, [watchedOptions]);

  const stale = !variantsMatchOptions(watchedOptions ?? [], watchedVariants ?? []);
  const hasUngenerated = (watchedOptions ?? []).some((o) =>
    (o.values ?? []).some((v) => !v.value),
  );

  const regenerate = () => {
    const withCodes = assignValueCodes(getValues("options"));
    const next = buildVariants(withCodes, getValues("variants"), getValues("sku"));
    if (next === null) {
      toast.error(t("tooManyVariants", { max: MAX_VARIANTS }));
      return;
    }
    setValue("options", withCodes, { shouldDirty: true });
    variants.replace(next);
    if (isSubmitted) void trigger(["options", "variants"]);
  };

  const rootError = variantsError(errors);

  return (
    <Section
      title={t("variantsTitle")}
      description={t("variantsDescription")}
      actions={
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() =>
            options.append({ name: "", type: "text", values: [emptyValue()] })
          }
        >
          <Plus className="h-4 w-4" />
          {t("addOption")}
        </Button>
      }
    >
      {options.fields.length === 0 ? (
        <p className="text-sm text-muted-foreground">{t("noOptions")}</p>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {options.fields.map((field, optionIndex) => {
            const nameError = errors.options?.[optionIndex]?.name?.message;
            const id = `option-${optionIndex}-name`;
            return (
              <div key={field.id} className="space-y-3 rounded-md border p-4">
                <div className="flex items-start gap-2">
                  <div className="flex-1">
                    <Input
                      {...register(`options.${optionIndex}.name`)}
                      {...describedBy(id, nameError)}
                      placeholder={t("optionNamePlaceholder")}
                      aria-label={t("optionName")}
                      className="font-medium"
                    />
                    <FieldMessage id={`${id}-error`} message={nameError} />
                  </div>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    onClick={() => options.remove(optionIndex)}
                    aria-label={t("removeOption")}
                  >
                    <Trash2 className="h-4 w-4 text-destructive" />
                  </Button>
                </div>
                <OptionValues optionIndex={optionIndex} />
              </div>
            );
          })}
        </div>
      )}

      {options.fields.length > 0 ? (
        <div className="flex flex-wrap items-center gap-3">
          <Button type="button" onClick={regenerate}>
            <RefreshCw className="h-4 w-4" />
            {variants.fields.length === 0 ? t("generateVariants") : t("updateVariants")}
          </Button>
          <span className="text-xs text-muted-foreground">{t("generateHint")}</span>
        </div>
      ) : null}

      {stale || (hasUngenerated && variants.fields.length > 0) ? (
        <div className="flex items-start gap-2 rounded-md border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900 dark:border-amber-800 dark:bg-amber-950 dark:text-amber-200">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{stale ? t("variantsStaleHint") : t("newValuesHint")}</span>
        </div>
      ) : null}

      <FieldMessage message={rootError} />

      {variants.fields.length > 0 ? (
        <div className="overflow-x-auto rounded-md border">
          <table className="w-full min-w-[720px] text-sm">
            <thead className="bg-muted/50 text-left text-xs text-muted-foreground">
              <tr>
                <th className="px-3 py-2 font-medium">{t("variantColumns.combination")}</th>
                <th className="px-3 py-2 font-medium">{t("variantColumns.sku")}</th>
                <th className="px-3 py-2 font-medium">{t("variantColumns.price")}</th>
                <th className="px-3 py-2 font-medium">{t("variantColumns.compareAtPrice")}</th>
                <th className="px-3 py-2 font-medium">{t("variantColumns.stock")}</th>
                <th className="px-3 py-2 font-medium">{t("variantColumns.active")}</th>
                <th className="w-10 px-3 py-2">
                  <span className="sr-only">{t("removeVariant")}</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {variants.fields.map((field, index) => {
                const row = watchedVariants?.[index];
                const codes = row?.optionValues ?? field.optionValues;
                const combination = codes
                  .map((code) => labelByCode.get(code)?.label ?? `? ${code}`)
                  .join(" / ");
                const derived =
                  (Number(basePrice) || 0) +
                  codes.reduce((sum, code) => sum + (labelByCode.get(code)?.modifier ?? 0), 0);
                const rowErrors = errors.variants?.[index];
                const base = `variant-${index}`;
                return (
                  <tr key={field.id} className="border-t align-top">
                    <td className="px-3 py-2 font-medium">{combination}</td>
                    <td className="px-3 py-2">
                      <Input
                        {...register(`variants.${index}.sku`)}
                        {...describedBy(`${base}-sku`, rowErrors?.sku?.message)}
                        aria-label={t("variantField", { field: t("variantColumns.sku"), combination })}
                        className="h-8 font-mono text-xs"
                      />
                      <FieldMessage id={`${base}-sku-error`} message={rowErrors?.sku?.message} />
                    </td>
                    <td className="px-3 py-2">
                      <Input
                        {...register(`variants.${index}.price`)}
                        {...describedBy(`${base}-price`, rowErrors?.price?.message)}
                        inputMode="numeric"
                        placeholder={formatVnd(derived)}
                        title={t("variantPriceHint")}
                        aria-label={t("variantField", { field: t("variantColumns.price"), combination })}
                        className="h-8 w-36"
                      />
                      <FieldMessage id={`${base}-price-error`} message={rowErrors?.price?.message} />
                    </td>
                    <td className="px-3 py-2">
                      <Input
                        {...register(`variants.${index}.compareAtPrice`)}
                        {...describedBy(`${base}-compare`, rowErrors?.compareAtPrice?.message)}
                        inputMode="numeric"
                        aria-label={t("variantField", { field: t("variantColumns.compareAtPrice"), combination })}
                        className="h-8 w-36"
                      />
                      <FieldMessage id={`${base}-compare-error`} message={rowErrors?.compareAtPrice?.message} />
                    </td>
                    <td className="px-3 py-2">
                      <Input
                        {...register(`variants.${index}.stockQuantity`)}
                        {...describedBy(`${base}-stock`, rowErrors?.stockQuantity?.message)}
                        inputMode="numeric"
                        aria-label={t("variantField", { field: t("variantColumns.stock"), combination })}
                        className="h-8 w-24"
                      />
                      <FieldMessage id={`${base}-stock-error`} message={rowErrors?.stockQuantity?.message} />
                    </td>
                    <td className="px-3 py-2">
                      <Switch
                        checked={row?.isActive ?? true}
                        onCheckedChange={(checked) =>
                          setValue(`variants.${index}.isActive`, checked, { shouldDirty: true })
                        }
                        aria-label={t("variantField", { field: t("variantColumns.active"), combination })}
                      />
                    </td>
                    <td className="px-3 py-2">
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        className="h-8 w-8"
                        onClick={() => variants.remove(index)}
                        aria-label={t("removeVariantNamed", { combination })}
                      >
                        <X className="h-4 w-4" />
                      </Button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      ) : null}
    </Section>
  );
}
