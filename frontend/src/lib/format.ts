const vndFormatter = new Intl.NumberFormat("vi-VN", {
  style: "currency",
  currency: "VND",
  maximumFractionDigits: 0,
});

/** Prices are always shown in VND, whatever the UI locale. */
export function formatVnd(amount: number | null | undefined): string {
  return vndFormatter.format(Number(amount ?? 0));
}

/** Whole percent off, or null when there is no real discount. */
export function discountPercent(
  price: number,
  compareAtPrice: number | null | undefined,
): number | null {
  if (!compareAtPrice || compareAtPrice <= price || price <= 0) return null;
  return Math.round(((compareAtPrice - price) / compareAtPrice) * 100);
}

export function formatDateTime(value: string | null | undefined): string {
  if (!value) return "";
  return new Date(value).toLocaleString("vi-VN", {
    dateStyle: "short",
    timeStyle: "short",
  });
}
