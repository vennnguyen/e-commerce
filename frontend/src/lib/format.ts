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

/**
 * Day only, always in Vietnam time: server-rendered pages must print the same
 * day as the browser, whatever the server's time zone.
 */
export function formatDate(value: string): string {
  return new Date(value).toLocaleDateString("vi-VN", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    timeZone: "Asia/Ho_Chi_Minh",
  });
}

/** One line, as on the order: street, ward, (old district), province. */
export function formatAddress(address: {
  addressLine1: string;
  addressLine2?: string | null;
  ward?: string | null;
  district?: string | null;
  city?: string | null;
}): string {
  return [address.addressLine1, address.addressLine2, address.ward, address.district, address.city]
    .filter(Boolean)
    .join(", ");
}
