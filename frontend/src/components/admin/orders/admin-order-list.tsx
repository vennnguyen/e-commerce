"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { Search } from "lucide-react";
import { useAdminOrders } from "@/hooks/use-admin-orders";
import { formatDateTime, formatVnd } from "@/lib/format";
import type { OrderPaymentStatus, OrderStatus } from "@/types/api.type";
import { AdminPagination } from "@/components/admin/admin-pagination";
import { OrderStatusBadge } from "@/components/order/order-status-badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { OrderPaymentBadge, usePaymentMethodLabel } from "./order-badges";
import { ORDER_PAYMENT_STATUSES, ORDER_STATUSES, type OrderListFilters } from "./order-filters";

const PAGE_SIZE = 20;
const ALL = "all";

/** Filters live in the URL so "back" from an order keeps them. */
function syncUrl(filters: OrderListFilters) {
  const params = new URLSearchParams();
  if (filters.q) params.set("q", filters.q);
  if (filters.status) params.set("status", filters.status);
  if (filters.payment) params.set("payment", filters.payment);
  if (filters.page > 1) params.set("page", String(filters.page));
  const qs = params.toString();
  window.history.replaceState(null, "", qs ? `?${qs}` : window.location.pathname);
}

export function AdminOrderList({ initial }: { initial: OrderListFilters }) {
  const t = useTranslations("admin.orders");
  const tc = useTranslations("admin.common");
  const ts = useTranslations("orderStatus");
  const to = useTranslations("order");
  const methodLabel = usePaymentMethodLabel();
  const [filters, setFilters] = useState(initial);
  const [searchText, setSearchText] = useState(initial.q);

  const update = (patch: Partial<OrderListFilters>) =>
    setFilters((current) => ({ ...current, page: 1, ...patch }));

  useEffect(() => syncUrl(filters), [filters]);

  useEffect(() => {
    const q = searchText.trim();
    const timer = setTimeout(() => {
      setFilters((current) => (q === current.q ? current : { ...current, q, page: 1 }));
    }, 300);
    return () => clearTimeout(timer);
  }, [searchText]);

  const { data, isLoading, isError, refetch, isFetching } = useAdminOrders({
    page: filters.page,
    limit: PAGE_SIZE,
    search: filters.q || undefined,
    status: filters.status || undefined,
    paymentStatus: filters.payment || undefined,
  });
  const orders = data?.data ?? [];
  const filtered = Boolean(filters.q || filters.status || filters.payment);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-3">
        <div className="relative min-w-60 flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            type="search"
            value={searchText}
            onChange={(e) => setSearchText(e.target.value)}
            placeholder={t("searchPlaceholder")}
            aria-label={t("searchPlaceholder")}
            className="pl-9"
            maxLength={100}
          />
        </div>
        <Select
          value={filters.status || ALL}
          onValueChange={(value) => update({ status: value === ALL ? "" : (value as OrderStatus) })}
        >
          <SelectTrigger className="w-44" aria-label={t("status")}>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value={ALL}>{t("allStatuses")}</SelectItem>
            {ORDER_STATUSES.map((status) => (
              <SelectItem key={status} value={status}>
                {ts(status)}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Select
          value={filters.payment || ALL}
          onValueChange={(value) =>
            update({ payment: value === ALL ? "" : (value as OrderPaymentStatus) })
          }
        >
          <SelectTrigger className="w-48" aria-label={t("paymentStatus")}>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value={ALL}>{t("allPaymentStatuses")}</SelectItem>
            {ORDER_PAYMENT_STATUSES.map((status) => (
              <SelectItem key={status} value={status}>
                {to(`paymentStatus_${status}`)}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <div className="overflow-x-auto rounded-lg border bg-background">
        <Table aria-busy={isFetching}>
          <TableHeader>
            <TableRow>
              <TableHead>{t("columns.order")}</TableHead>
              <TableHead>{t("columns.customer")}</TableHead>
              <TableHead>{t("columns.items")}</TableHead>
              <TableHead className="text-right">{t("columns.total")}</TableHead>
              <TableHead>{t("columns.status")}</TableHead>
              <TableHead>{t("columns.payment")}</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {isLoading ? (
              Array.from({ length: 5 }, (_, i) => (
                <TableRow key={i}>
                  <TableCell colSpan={6}>
                    <Skeleton className="h-10 w-full" />
                  </TableCell>
                </TableRow>
              ))
            ) : isError ? (
              <TableRow>
                <TableCell colSpan={6} className="py-10 text-center">
                  <p className="mb-3 text-sm text-muted-foreground">{tc("loadFailed")}</p>
                  <Button variant="outline" size="sm" onClick={() => refetch()}>
                    {tc("retry")}
                  </Button>
                </TableCell>
              </TableRow>
            ) : orders.length === 0 ? (
              <TableRow>
                <TableCell colSpan={6} className="py-10 text-center text-sm text-muted-foreground">
                  {filtered ? t("noMatches") : t("empty")}
                </TableCell>
              </TableRow>
            ) : (
              orders.map((order) => (
                <TableRow key={order.id}>
                  <TableCell>
                    <Link
                      href={`/admin/orders/${order.id}`}
                      className="font-mono font-semibold hover:underline"
                    >
                      {order.orderNumber}
                    </Link>
                    <p className="text-xs text-muted-foreground">{formatDateTime(order.createdAt)}</p>
                  </TableCell>
                  <TableCell>
                    <p className="font-medium">{order.customerName}</p>
                    <p className="text-xs text-muted-foreground">{order.customerPhone}</p>
                  </TableCell>
                  <TableCell className="max-w-64">
                    <p className="line-clamp-1 text-sm">
                      {order.previewItem?.productName ?? "—"}
                    </p>
                    {order.itemCount > 1 ? (
                      <p className="text-xs text-muted-foreground">
                        {t("moreItems", { count: order.itemCount - 1 })}
                      </p>
                    ) : null}
                  </TableCell>
                  <TableCell className="text-right font-medium tabular-nums">
                    {formatVnd(order.totalAmount)}
                  </TableCell>
                  <TableCell>
                    <OrderStatusBadge status={order.status} />
                  </TableCell>
                  <TableCell className="space-y-1">
                    <OrderPaymentBadge status={order.paymentStatus} />
                    <p className="text-xs text-muted-foreground">{methodLabel(order.paymentMethod)}</p>
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>

      {data ? (
        <AdminPagination
          page={data.page}
          totalPages={data.totalPages}
          total={data.total}
          onPageChange={(page) => setFilters((current) => ({ ...current, page }))}
        />
      ) : null}
    </div>
  );
}
