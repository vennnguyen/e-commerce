"use client";

import { useState } from "react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { ChevronLeft, ChevronRight, ChevronRightCircle } from "lucide-react";
import { OrderStatusBadge } from "@/components/order/order-status-badge";
import { ProductImage } from "@/components/product/product-image";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { useOrderHistory } from "@/hooks/use-orders";
import { formatDateTime, formatVnd } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { OrderStatus } from "@/types/api.type";

const PAGE_SIZE = 10;
const FILTERS: Array<OrderStatus | "all"> = [
  "all",
  "pending",
  "confirmed",
  "shipping",
  "delivered",
  "cancelled",
];

export function OrderHistory() {
  const t = useTranslations("account");
  const ts = useTranslations("orderStatus");
  const to = useTranslations("order");
  const [status, setStatus] = useState<OrderStatus | "all">("all");
  const [page, setPage] = useState(1);
  const { data, isLoading, isError } = useOrderHistory({
    page,
    pageSize: PAGE_SIZE,
    status: status === "all" ? undefined : status,
  });

  return (
    <div className="flex flex-col gap-4">
      <h2 className="font-display text-lg font-bold">{t("ordersTitle")}</h2>

      <div className="flex gap-2 overflow-x-auto pb-1" role="tablist" aria-label={t("ordersTitle")}>
        {FILTERS.map((filter) => (
          <button
            key={filter}
            type="button"
            role="tab"
            aria-selected={status === filter}
            onClick={() => {
              setStatus(filter);
              setPage(1);
            }}
            className={cn(
              "shrink-0 rounded-full border px-3 py-1 text-sm transition-colors",
              status === filter
                ? "border-primary bg-primary text-primary-foreground"
                : "border-border hover:border-primary/50",
            )}
          >
            {filter === "all" ? t("allOrders") : ts(filter)}
          </button>
        ))}
      </div>

      {isLoading ? (
        <Skeleton className="h-48 rounded-2xl" />
      ) : isError || !data ? (
        <p className="text-muted-foreground">{t("loadError")}</p>
      ) : data.data.length === 0 ? (
        <p className="rounded-2xl border border-dashed border-border p-8 text-center text-muted-foreground">
          {t("noOrders")}
        </p>
      ) : (
        <ul className="flex flex-col gap-3">
          {data.data.map((order) => (
            <li key={order.id}>
              <Link
                href={`/orders/${order.id}`}
                className="flex items-center gap-4 rounded-2xl border border-border bg-card p-4 transition-colors hover:border-primary/50"
              >
                <div className="relative h-16 w-16 shrink-0 overflow-hidden rounded-lg border border-border bg-white">
                  <ProductImage src={order.previewItem?.imageUrl} alt="" sizes="64px" className="p-1" />
                </div>
                <div className="flex min-w-0 flex-1 flex-col gap-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-semibold">#{order.orderNumber}</span>
                    <OrderStatusBadge status={order.status} />
                    <span className="text-xs text-muted-foreground">
                      {to(`paymentStatus_${order.paymentStatus}`)}
                    </span>
                  </div>
                  <p className="line-clamp-1 text-sm text-muted-foreground">
                    {order.previewItem?.productName}
                    {order.itemCount > 1 && ` ${t("andMore", { count: order.itemCount - 1 })}`}
                  </p>
                  <p className="text-xs text-muted-foreground">{formatDateTime(order.createdAt)}</p>
                </div>
                <div className="flex items-center gap-2">
                  <span className="font-bold text-primary">{formatVnd(order.totalAmount)}</span>
                  <ChevronRightCircle className="hidden h-5 w-5 text-muted-foreground sm:block" aria-hidden />
                </div>
              </Link>
            </li>
          ))}
        </ul>
      )}

      {data && data.totalPages > 1 && (
        <div className="flex items-center justify-center gap-3">
          <Button
            type="button"
            variant="outline"
            size="icon"
            aria-label={t("prevPage")}
            disabled={page <= 1}
            onClick={() => setPage(page - 1)}
          >
            <ChevronLeft className="h-4 w-4" />
          </Button>
          <span className="text-sm text-muted-foreground">
            {t("pageInfo", { page: data.page, total: data.totalPages })}
          </span>
          <Button
            type="button"
            variant="outline"
            size="icon"
            aria-label={t("nextPage")}
            disabled={page >= data.totalPages}
            onClick={() => setPage(page + 1)}
          >
            <ChevronRight className="h-4 w-4" />
          </Button>
        </div>
      )}
    </div>
  );
}
