"use client";

import { useState } from "react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { useAdminPayments } from "@/hooks/use-admin-orders";
import { formatDateTime, formatVnd } from "@/lib/format";
import type { PaymentMethod, PaymentStatus } from "@/types/api.type";
import { AdminPagination } from "@/components/admin/admin-pagination";
import { PaymentAttemptBadge, usePaymentMethodLabel } from "@/components/admin/orders/order-badges";
import {
  PaymentActionDialog,
  type PendingPaymentAction,
} from "@/components/admin/orders/payment-action-dialog";
import { Button } from "@/components/ui/button";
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

const PAGE_SIZE = 20;
const ALL = "all";
const STATUSES = ["pending", "completed", "failed", "cancelled", "expired", "refunded"] as const satisfies readonly PaymentStatus[];
const METHODS = ["cod", "bank_transfer"] as const satisfies readonly PaymentMethod[];

export function AdminPaymentList() {
  const t = useTranslations("admin.payments");
  const tc = useTranslations("admin.common");
  const methodLabel = usePaymentMethodLabel();
  const [status, setStatus] = useState<PaymentStatus | "">("");
  const [method, setMethod] = useState<PaymentMethod | "">("");
  const [page, setPage] = useState(1);
  const [action, setAction] = useState<PendingPaymentAction | null>(null);

  const { data, isLoading, isError, refetch, isFetching } = useAdminPayments({
    page,
    limit: PAGE_SIZE,
    status: status || undefined,
    paymentMethod: method || undefined,
  });
  const payments = data?.data ?? [];

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-3">
        <Select
          value={status || ALL}
          onValueChange={(value) => {
            setStatus(value === ALL ? "" : (value as PaymentStatus));
            setPage(1);
          }}
        >
          <SelectTrigger className="w-48" aria-label={t("columns.status")}>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value={ALL}>{t("allStatuses")}</SelectItem>
            {STATUSES.map((value) => (
              <SelectItem key={value} value={value}>
                {t(`statuses.${value}`)}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Select
          value={method || ALL}
          onValueChange={(value) => {
            setMethod(value === ALL ? "" : (value as PaymentMethod));
            setPage(1);
          }}
        >
          <SelectTrigger className="w-56" aria-label={t("columns.method")}>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value={ALL}>{t("allMethods")}</SelectItem>
            {METHODS.map((value) => (
              <SelectItem key={value} value={value}>
                {methodLabel(value)}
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
              <TableHead>{t("columns.method")}</TableHead>
              <TableHead className="text-right">{t("columns.amount")}</TableHead>
              <TableHead>{t("columns.status")}</TableHead>
              <TableHead>{t("columns.reference")}</TableHead>
              <TableHead className="text-right">
                <span className="sr-only">{t("columns.actions")}</span>
              </TableHead>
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
            ) : payments.length === 0 ? (
              <TableRow>
                <TableCell colSpan={6} className="py-10 text-center text-sm text-muted-foreground">
                  {status || method ? t("noMatches") : t("empty")}
                </TableCell>
              </TableRow>
            ) : (
              payments.map((payment) => (
                <TableRow key={payment.id}>
                  <TableCell>
                    <Link href={`/admin/orders/${payment.orderId}`} className="font-mono font-semibold hover:underline">
                      {payment.orderNumber ?? payment.orderId.slice(0, 8)}
                    </Link>
                    <p className="text-xs text-muted-foreground">{formatDateTime(payment.createdAt)}</p>
                  </TableCell>
                  <TableCell className="text-sm">{methodLabel(payment.paymentMethod)}</TableCell>
                  <TableCell className="text-right font-medium tabular-nums">{formatVnd(payment.amount)}</TableCell>
                  <TableCell>
                    <PaymentAttemptBadge status={payment.status} />
                    {payment.paidAt ? (
                      <p className="mt-1 text-xs text-muted-foreground">
                        {t("paidAt", { time: formatDateTime(payment.paidAt) })}
                      </p>
                    ) : null}
                  </TableCell>
                  <TableCell className="max-w-52 text-xs">
                    {payment.transactionId ? <p className="font-mono">{payment.transactionId}</p> : null}
                    {payment.payosOrderCode ? (
                      <p className="text-muted-foreground">payOS #{payment.payosOrderCode}</p>
                    ) : null}
                    {payment.note ? <p className="line-clamp-2 text-muted-foreground">{payment.note}</p> : null}
                  </TableCell>
                  <TableCell className="text-right">
                    {payment.status === "pending" ? (
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() =>
                          setAction({ payment, action: "complete", label: payment.orderNumber ?? "" })
                        }
                      >
                        {t("complete.open")}
                      </Button>
                    ) : payment.status === "completed" ? (
                      // Only for cancelled or delivered orders; the server explains otherwise.
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() =>
                          setAction({ payment, action: "refund", label: payment.orderNumber ?? "" })
                        }
                      >
                        {t("refund.open")}
                      </Button>
                    ) : null}
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>

      {data ? (
        <AdminPagination page={data.page} totalPages={data.totalPages} total={data.total} onPageChange={setPage} />
      ) : null}

      <PaymentActionDialog target={action} onClose={() => setAction(null)} />
    </div>
  );
}
