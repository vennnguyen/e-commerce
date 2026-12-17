import type {
  AdminProductInput,
  AdminProductVariantInput,
  ProductDetailView,
} from "@/types/api.type";

/*
 * Pure helpers behind the product form: no React, so they can be tested alone.
 * Numbers are kept as strings while editing so that an empty field stays empty.
 */

export interface OptionValueRow {
  label: string;
  /** Technical code; empty until it is first needed (variants, submit). */
  value: string;
  priceModifier: string;
  metadata: Record<string, unknown> | null;
}

export interface OptionRow {
  name: string;
  type: string;
  values: OptionValueRow[];
}

/** Variant fields the form does not edit; sent back so PUT keeps them. */
export type VariantExtra = Pick<
  AdminProductVariantInput,
  "slug" | "barcode" | "lowStockThreshold" | "weight" | "imageUrl"
>;

export interface VariantRow {
  sku: string;
  price: string;
  compareAtPrice: string;
  stockQuantity: string;
  isActive: boolean;
  /** One option value code per option, in option order. */
  optionValues: string[];
  extra: VariantExtra;
}

export interface AttributeRow {
  group: string;
  key: string;
  value: string;
  isFilterable: boolean;
}

export interface ProductFormValues {
  name: string;
  slug: string;
  sku: string;
  categoryId: string;
  shortDescription: string;
  description: string;
  price: string;
  compareAtPrice: string;
  stockQuantity: string;
  weight: string;
  isActive: boolean;
  isFeatured: boolean;
  options: OptionRow[];
  variants: VariantRow[];
  attributes: AttributeRow[];
}

/** More combinations than this is almost certainly a mistake. */
export const MAX_VARIANTS = 100;

/** "Điện thoại Đen 128GB" -> "dien-thoai-den-128gb". */
export function slugify(text: string): string {
  return text
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[đĐ]/g, "d")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 200);
}

/** SKU fragment: upper-case letters, digits and dashes. */
export function skuPart(text: string): string {
  return slugify(text).toUpperCase();
}

const numberText = (value: number | null | undefined) =>
  value === null || value === undefined ? "" : String(Number(value));

export function emptyProductForm(): ProductFormValues {
  return {
    name: "",
    slug: "",
    sku: "",
    categoryId: "",
    shortDescription: "",
    description: "",
    price: "",
    compareAtPrice: "",
    stockQuantity: "0",
    weight: "",
    isActive: true,
    isFeatured: false,
    options: [],
    variants: [],
    attributes: [],
  };
}

export function productToForm(product: ProductDetailView): ProductFormValues {
  const options = product.options ?? [];
  return {
    name: product.name,
    slug: product.slug,
    sku: product.sku,
    categoryId: product.categoryId ?? "",
    shortDescription: product.shortDescription ?? "",
    description: product.description ?? "",
    price: numberText(product.price),
    compareAtPrice: numberText(product.compareAtPrice),
    stockQuantity: numberText(product.stockQuantity),
    weight: numberText(product.weight),
    isActive: product.isActive,
    isFeatured: product.isFeatured,
    options: options.map((option) => ({
      name: option.name,
      type: option.type ?? "text",
      values: (option.values ?? []).map((value) => ({
        label: value.label,
        value: value.value,
        priceModifier: numberText(value.priceModifier),
        metadata: value.metadata ?? null,
      })),
    })),
    variants: (product.variants ?? []).map((variant) => {
      // Order the codes like the options, whatever order the API used.
      const byOption = new Map(
        (variant.optionValues ?? []).map((s) => [s.option, s.value]),
      );
      return {
        sku: variant.sku,
        price: numberText(variant.price),
        compareAtPrice: numberText(variant.compareAtPrice),
        stockQuantity: numberText(variant.stockQuantity),
        isActive: variant.isActive,
        optionValues: options.map((o) => byOption.get(o.name) ?? ""),
        extra: {
          slug: variant.slug ?? null,
          barcode: variant.barcode ?? null,
          lowStockThreshold: variant.lowStockThreshold ?? 0,
          weight: variant.weight ?? null,
          imageUrl: variant.imageUrl ?? null,
        },
      };
    }),
    attributes: (product.attributes ?? []).map((attribute) => ({
      group: attribute.group ?? "",
      key: attribute.key,
      value: attribute.value,
      isFilterable: attribute.isFilterable ?? false,
    })),
  };
}

/**
 * Gives every option value a code, unique across the product (the backend
 * requires it). Existing codes are kept, so variants and orders stay linked.
 */
export function assignValueCodes(options: OptionRow[]): OptionRow[] {
  const used = new Set<string>();
  for (const option of options) {
    for (const value of option.values) if (value.value) used.add(value.value);
  }
  return options.map((option) => ({
    ...option,
    values: option.values.map((value) => {
      if (value.value) return value;
      const base = slugify(value.label) || "value";
      let code = base;
      for (let n = 2; used.has(code); n += 1) code = `${base}-${n}`;
      used.add(code);
      return { ...value, value: code };
    }),
  }));
}

const comboKey = (codes: string[]) => [...codes].sort().join("\u0000");

/**
 * One variant per combination of option values. A combination that already
 * has a variant keeps it (SKU, price, stock); new ones get a SKU built from
 * the product SKU. Returns null when there would be more than MAX_VARIANTS.
 */
export function buildVariants(
  options: OptionRow[],
  current: VariantRow[],
  productSku: string,
): VariantRow[] | null {
  const usable = options.filter((o) => o.values.length > 0);
  if (usable.length === 0) return [];

  const count = usable.reduce((n, o) => n * o.values.length, 1);
  if (count > MAX_VARIANTS) return null;

  let combos: OptionValueRow[][] = [[]];
  for (const option of usable) {
    combos = combos.flatMap((combo) =>
      option.values.map((value) => [...combo, value]),
    );
  }

  const existing = new Map(current.map((v) => [comboKey(v.optionValues), v]));
  const base = skuPart(productSku) || "SKU";
  const takenSkus = new Set(current.map((v) => v.sku));

  return combos.map((combo) => {
    const codes = combo.map((v) => v.value);
    const kept = existing.get(comboKey(codes));
    if (kept) return { ...kept, optionValues: codes };

    const stem = [base, ...combo.map((v) => skuPart(v.label) || skuPart(v.value))]
      .join("-")
      .slice(0, 240);
    let sku = stem;
    for (let n = 2; takenSkus.has(sku); n += 1) sku = `${stem}-${n}`;
    takenSkus.add(sku);
    return {
      sku,
      price: "",
      compareAtPrice: "",
      stockQuantity: "0",
      isActive: true,
      optionValues: codes,
      extra: {},
    };
  });
}

/** Whether the variants still match the options one-to-one (else: rebuild). */
export function variantsMatchOptions(
  options: OptionRow[],
  variants: VariantRow[],
): boolean {
  if (variants.length === 0) return true;
  const codesByOption = options.map(
    (o) => new Set(o.values.map((v) => v.value).filter(Boolean)),
  );
  return variants.every(
    (variant) =>
      variant.optionValues.length === options.length &&
      variant.optionValues.every((code, i) => codesByOption[i]?.has(code)),
  );
}

const toNumber = (text: string) => Number(text.trim());
const toNumberOrNull = (text: string) =>
  text.trim() === "" ? null : Number(text.trim());
const toTextOrNull = (text: string) => (text.trim() === "" ? null : text.trim());

export function formToInput(values: ProductFormValues): AdminProductInput {
  const options = assignValueCodes(values.options);
  const hasVariants = values.variants.length > 0;

  return {
    categoryId: values.categoryId,
    name: values.name.trim(),
    slug: values.slug.trim(),
    sku: values.sku.trim(),
    shortDescription: toTextOrNull(values.shortDescription),
    description: toTextOrNull(values.description),
    price: toNumber(values.price),
    compareAtPrice: toNumberOrNull(values.compareAtPrice),
    // With variants the backend sums their stock instead.
    ...(hasVariants ? {} : { stockQuantity: toNumber(values.stockQuantity || "0") }),
    weight: toNumberOrNull(values.weight),
    isActive: values.isActive,
    isFeatured: values.isFeatured,
    // Without variants the options mean nothing to a buyer: drop both.
    options: hasVariants
      ? options.map((option, optionIndex) => ({
          name: option.name.trim(),
          type: option.type || "text",
          displayOrder: optionIndex,
          values: option.values.map((value, valueIndex) => ({
            value: value.value,
            label: value.label.trim(),
            priceModifier: toNumberOrNull(value.priceModifier),
            displayOrder: valueIndex,
            metadata: value.metadata,
          })),
        }))
      : [],
    variants: values.variants.map((variant) => ({
      ...variant.extra,
      sku: variant.sku.trim(),
      price: toNumberOrNull(variant.price),
      compareAtPrice: toNumberOrNull(variant.compareAtPrice),
      stockQuantity: toNumber(variant.stockQuantity || "0"),
      isActive: variant.isActive,
      optionValues: variant.optionValues,
    })),
    attributes: values.attributes
      .filter((a) => a.key.trim() !== "" || a.value.trim() !== "")
      .map((attribute, index) => ({
        key: attribute.key.trim(),
        value: attribute.value.trim(),
        group: toTextOrNull(attribute.group),
        displayOrder: index,
        isFilterable: attribute.isFilterable,
      })),
  };
}
