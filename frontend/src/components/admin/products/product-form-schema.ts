import { z } from "zod";
import { variantsMatchOptions, type VariantExtra } from "./product-form-model";

type Translate = (key: string, values?: Record<string, string | number>) => string;

const INTEGER = /^-?\d+$/;
const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const SKU = /^[A-Za-z0-9][A-Za-z0-9._-]*$/;
/** numeric(18,2) holds up to 16 integer digits; VND needs far fewer. */
const MAX_MONEY = 1_000_000_000_000;

/** Validation messages come from `admin.productForm.errors`. */
export function productFormSchema(t: Translate) {
  const money = (required: boolean) =>
    z.string().superRefine((text, ctx) => {
      const value = text.trim();
      if (value === "") {
        if (required) ctx.addIssue({ code: "custom", message: t("required") });
        return;
      }
      if (!INTEGER.test(value) || Number(value) < 0 || Number(value) > MAX_MONEY) {
        ctx.addIssue({ code: "custom", message: t("money") });
      }
    });

  const count = z.string().superRefine((text, ctx) => {
    const value = text.trim();
    if (value !== "" && (!INTEGER.test(value) || Number(value) < 0 || Number(value) > 1_000_000)) {
      ctx.addIssue({ code: "custom", message: t("count") });
    }
  });

  const modifier = z.string().superRefine((text, ctx) => {
    const value = text.trim();
    if (value !== "" && (!INTEGER.test(value) || Math.abs(Number(value)) > MAX_MONEY)) {
      ctx.addIssue({ code: "custom", message: t("modifier") });
    }
  });

  return z
    .object({
      name: z.string().trim().min(1, t("required")).max(255, t("tooLong", { max: 255 })),
      slug: z.string().trim().min(1, t("required")).max(255, t("tooLong", { max: 255 })).regex(SLUG, t("slug")),
      sku: z.string().trim().min(1, t("required")).max(255, t("tooLong", { max: 255 })).regex(SKU, t("sku")),
      categoryId: z.string().min(1, t("categoryRequired")),
      shortDescription: z.string().max(500, t("tooLong", { max: 500 })),
      description: z.string().max(20_000, t("tooLong", { max: 20_000 })),
      price: money(true),
      compareAtPrice: money(false),
      stockQuantity: count,
      weight: count,
      isActive: z.boolean(),
      isFeatured: z.boolean(),
      options: z.array(
        z.object({
          name: z.string().trim().min(1, t("required")).max(255, t("tooLong", { max: 255 })),
          type: z.string(),
          values: z
            .array(
              z.object({
                label: z.string().trim().min(1, t("required")).max(255, t("tooLong", { max: 255 })),
                value: z.string(),
                priceModifier: modifier,
                metadata: z.custom<Record<string, unknown> | null>(() => true),
              }),
            )
            .min(1, t("optionNeedsValue")),
        }),
      ),
      variants: z.array(
        z.object({
          sku: z.string().trim().min(1, t("required")).max(255, t("tooLong", { max: 255 })).regex(SKU, t("sku")),
          price: money(false),
          compareAtPrice: money(false),
          stockQuantity: count,
          isActive: z.boolean(),
          optionValues: z.array(z.string()),
          extra: z.custom<VariantExtra>(() => true),
        }),
      ),
      attributes: z.array(
        z.object({
          group: z.string().max(255, t("tooLong", { max: 255 })),
          key: z.string().max(255, t("tooLong", { max: 255 })),
          value: z.string().max(2000, t("tooLong", { max: 2000 })),
          isFilterable: z.boolean(),
        }),
      ),
    })
    .superRefine((values, ctx) => {
      const price = Number(values.price);
      if (values.compareAtPrice.trim() !== "" && Number(values.compareAtPrice) <= price) {
        ctx.addIssue({ code: "custom", path: ["compareAtPrice"], message: t("compareAtPrice") });
      }

      const names = new Set<string>();
      values.options.forEach((option, i) => {
        const name = option.name.trim().toLowerCase();
        if (name && names.has(name)) {
          ctx.addIssue({ code: "custom", path: ["options", i, "name"], message: t("duplicateOption") });
        }
        names.add(name);

        const labels = new Set<string>();
        option.values.forEach((value, j) => {
          const label = value.label.trim().toLowerCase();
          if (label && labels.has(label)) {
            ctx.addIssue({ code: "custom", path: ["options", i, "values", j, "label"], message: t("duplicateValue") });
          }
          labels.add(label);
        });
      });

      if (values.options.length > 0 && values.variants.length === 0) {
        ctx.addIssue({ code: "custom", path: ["variants"], message: t("variantsMissing") });
      } else if (!variantsMatchOptions(values.options, values.variants)) {
        ctx.addIssue({ code: "custom", path: ["variants"], message: t("variantsStale") });
      }

      const skus = new Set<string>([values.sku.trim()]);
      values.variants.forEach((variant, i) => {
        const sku = variant.sku.trim();
        if (sku && skus.has(sku)) {
          ctx.addIssue({ code: "custom", path: ["variants", i, "sku"], message: t("duplicateSku") });
        }
        skus.add(sku);
        if (
          variant.price.trim() !== "" &&
          variant.compareAtPrice.trim() !== "" &&
          Number(variant.compareAtPrice) <= Number(variant.price)
        ) {
          ctx.addIssue({ code: "custom", path: ["variants", i, "compareAtPrice"], message: t("compareAtPrice") });
        }
      });

      values.attributes.forEach((attribute, i) => {
        const hasKey = attribute.key.trim() !== "";
        const hasValue = attribute.value.trim() !== "";
        if (hasKey !== hasValue) {
          ctx.addIssue({
            code: "custom",
            path: ["attributes", i, hasKey ? "value" : "key"],
            message: t("required"),
          });
        }
      });
    });
}
