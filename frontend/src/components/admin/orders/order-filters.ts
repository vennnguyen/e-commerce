import type { OrderPaymentStatus, OrderStatus } from "@/types/api.type";

// A plain module: the server page parses the URL with these too.
export const ORDER_STATUSES = ["pending", "confirmed", "shipping", "delivered", "cancelled"] as const satisfies readonly OrderStatus[];
export const ORDER_PAYMENT_STATUSES = ["unpaid", "pending", "paid", "refunded"] as const satisfies readonly OrderPaymentStatus[];

export interface OrderListFilters {
  q: string;
  status: OrderStatus | "";
  payment: OrderPaymentStatus | "";
  page: number;
}

const one = (value: string | string[] | undefined) => (Array.isArray(value) ? value[0] : value);
const pick = <T extends string>(allowed: readonly T[], value: string | undefined): T | "" =>
  allowed.includes(value as T) ? (value as T) : "";

export function parseOrderFilters(params: Record<string, string | string[] | undefined>): OrderListFilters {
  const page = Number.parseInt(one(params.page) ?? "1", 10);
  return {
    q: (one(params.q) ?? "").trim().slice(0, 100),
    status: pick(ORDER_STATUSES, one(params.status)),
    payment: pick(ORDER_PAYMENT_STATUSES, one(params.payment)),
    page: Number.isFinite(page) && page > 0 ? page : 1,
  };
}
