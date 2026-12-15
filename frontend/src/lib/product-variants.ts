import type { ProductOption, ProductVariant } from "@/types/api.type";

/** optionId -> optionValueId */
export type VariantSelection = Record<string, string>;

function valueIds(variant: ProductVariant): Set<string> {
  return new Set((variant.optionValues ?? []).map((v) => v.optionValueId));
}

function matches(variant: ProductVariant, selection: VariantSelection): boolean {
  const ids = valueIds(variant);
  return Object.values(selection).every((id) => ids.has(id));
}

/** The variant with exactly the selected values, once every option is chosen. */
export function findVariant(
  variants: ProductVariant[],
  options: ProductOption[],
  selection: VariantSelection,
): ProductVariant | null {
  if (options.some((option) => !selection[option.id])) return null;
  return variants.find((variant) => matches(variant, selection)) ?? null;
}

export function selectionOf(variant: ProductVariant): VariantSelection {
  const selection: VariantSelection = {};
  for (const v of variant.optionValues ?? []) selection[v.optionId] = v.optionValueId;
  return selection;
}

/** Start on the first variant in stock, else the first one. */
export function initialSelection(variants: ProductVariant[]): VariantSelection {
  const variant =
    variants.find((v) => v.stockQuantity > 0) ?? variants[0] ?? null;
  return variant ? selectionOf(variant) : {};
}

/**
 * Picking a value keeps the other choices when that combination exists;
 * otherwise it jumps to a variant with the picked value (in stock first).
 */
export function selectValue(
  variants: ProductVariant[],
  selection: VariantSelection,
  optionId: string,
  valueId: string,
): VariantSelection {
  const next = { ...selection, [optionId]: valueId };
  if (variants.some((variant) => matches(variant, next))) return next;
  const withValue = variants.filter((variant) => valueIds(variant).has(valueId));
  const fallback =
    withValue.find((v) => v.stockQuantity > 0) ?? withValue[0] ?? null;
  return fallback ? selectionOf(fallback) : next;
}

/** Whether some in-stock variant has this value together with the other current choices. */
export function isValueAvailable(
  variants: ProductVariant[],
  selection: VariantSelection,
  optionId: string,
  valueId: string,
): boolean {
  const others = { ...selection, [optionId]: valueId };
  return variants.some(
    (variant) => variant.stockQuantity > 0 && matches(variant, others),
  );
}

/** Same rule as the backend: the variant's own price, else base + option modifiers. */
export function variantUnitPrice(
  basePrice: number,
  options: ProductOption[],
  variant: ProductVariant,
): number {
  const explicit = Number(variant.price ?? 0);
  if (explicit > 0) return explicit;
  const modifiers = new Map<string, number>();
  for (const option of options) {
    for (const value of option.values ?? []) {
      modifiers.set(value.id, Number(value.priceModifier ?? 0));
    }
  }
  return (variant.optionValues ?? []).reduce(
    (sum, v) => sum + (modifiers.get(v.optionValueId) ?? 0),
    Number(basePrice),
  );
}
