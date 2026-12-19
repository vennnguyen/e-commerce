import type { Coupon, ProductListItem } from "@/types/api.type";

/**
 * Up to `count` products taking one per category in turn, so a run of
 * products from the same category does not fill the grid. The order inside a
 * category, and of the categories (first appearance), is kept.
 */
export function interleaveByCategory(
  products: ProductListItem[],
  count: number,
): ProductListItem[] {
  const queues = new Map<string, ProductListItem[]>();
  for (const product of products) {
    const queue = queues.get(product.categoryId);
    if (queue) queue.push(product);
    else queues.set(product.categoryId, [product]);
  }

  const picked: ProductListItem[] = [];
  while (picked.length < count) {
    let took = false;
    for (const queue of queues.values()) {
      const next = queue.shift();
      if (!next) continue;
      picked.push(next);
      took = true;
      if (picked.length === count) break;
    }
    if (!took) break;
  }
  return picked;
}

/** The `count` dearest products not already in `exclude`. */
export function pickSpotlight(
  products: ProductListItem[],
  exclude: ProductListItem[],
  count: number,
): ProductListItem[] {
  const taken = new Set(exclude.map((product) => product.id));
  return products
    .filter((product) => !taken.has(product.id))
    .sort((a, b) => b.price - a.price)
    .slice(0, count);
}

/** "500K", "1.5M": a money amount short enough for a coupon stub. */
export function compactAmount(amount: number, millionSuffix: string): string {
  if (amount >= 1_000_000) {
    const millions = Math.round((amount / 1_000_000) * 10) / 10;
    return `${millions}${millionSuffix}`;
  }
  if (amount >= 1_000) return `${Math.round(amount / 1_000)}K`;
  return String(amount);
}

/** The big figure on a coupon stub: "10" (percent) or "500K" (amount). */
export function couponFigure(coupon: Coupon, millionSuffix: string): string {
  return coupon.discountType === "percentage"
    ? String(Number(coupon.discountValue))
    : compactAmount(Number(coupon.discountValue), millionSuffix);
}
