"use client";

import { useState, type ReactNode } from "react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { isAxiosError } from "axios";
import { AlertTriangle, ArrowLeft, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { useAdminOrder, useAdminPayments, useSetOrderStatus } from "@/hooks/use-admin-orders";
import { toastApiError } from "@/lib/api/api-error";
import { formatDateTime, formatVnd } from "@/lib/format";
import type { AdminOrderDetailed, AdminPayment, OrderStatus } from "@/types/api.type";
import { AdminPageHeader } from "@/components/admin/admin-page-header";
import { OrderStatusBadge } from "@/components/order/order-status-badge";
import { ProductImage } from "@/components/product/product-image";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { OrderPaymentBadge, PaymentAttemptBadge, usePaymentMethodLabel } from "./order-badges";
import { PaymentActionDialog, type PendingPaymentAction } from "./payment-action-dialog";

/** Mirrors the backend's ORDER_TRANSITIONS; the server still decides. */
const NEXT: Record<OrderStatus, readonly OrderStatus[]> = {
  pending: ["confirmed", "cancelled"],
  confirmed: ["shipping", "cancelled"],
  shipping: ["delivered"],
  delivered: [],
  cancelled: [],
};

function Card({ title, children, className }: { title: string; children: ReactNode; className?: string }) {
  return (
    <section className={`rounded-lg border bg-background ${className ?? ""}`}>
      <h2 className="border-b px-5 py-3 font-semibold">{title}</h2>
      <div className="p-5">{children}</div>
    </section>
  );
}

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="grid grid-cols-[7rem_1fr] gap-2 text-sm">
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="min-w-0 break-words">{children}</dd>
    </div>
  );
}

function StatusDialog({
  order,
  target,
  onClose,
}: {
  order: AdminOrderDetailed;
  target: OrderStatus;
  onClose: () => void;
}) {
  const t = useTranslations("admin.orderDetail");
  const tc = useTranslations("admin.common");
  const setStatus = useSetOrderStatus(order.id);
  const [reason, setReason] = useState("");
  const cancelling = target === "cancelled";

  const submit = async () => {
    try {
      await setStatus.mutateAsync({
        status: target,
        ...(cancelling ? { cancelReason: reason.trim() || null } : {}),
      });
      toast.success(t(`transitions.${target}.done`));
      onClose();
    } catch (error) {
      toastApiError(error, t("statusFailed"));
    }
  };

  return (
    <AlertDialogContent>
      <AlertDialogHeader>
        <AlertDialogTitle>{t(`transitions.${target}.title`)}</AlertDialogTitle>
        <AlertDialogDescription>
          {t(`transitions.${target}.description`, { number: order.orderNumber })}
        </AlertDialogDescription>
      </AlertDialogHeader>
      {cancelling ? (
        <div className="space-y-1.5">
          <Label htmlFor="cancel-reason">{t("cancelReason")}</Label>
          <Textarea
            id="cancel-reason"
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            maxLength={500}
            rows={3}
            placeholder={t("cancelReasonPlaceholder")}
          />
        </div>
      ) : null}
      <AlertDialogFooter>
        <AlertDialogCancel>{tc("cancel")}</AlertDialogCancel>
        <AlertDialogAction
          onClick={(e) => {
            e.preventDefault();
            void submit();
          }}
          disabled={setStatus.isPending}
          className={cancelling ? "bg-destructive text-white hover:bg-destructive/90" : undefined}
        >
          {setStatus.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
          {t(`transitions.${target}.submit`)}
        </AlertDialogAction>
      </AlertDialogFooter>
    </AlertDialogContent>
  );
}

function PaymentsCard({
  order,
  payments,
  loading,
  onAction,
}: {
  order: AdminOrderDetailed;
  payments: AdminPayment[];
  loading: boolean;
  onAction: (target: PendingPaymentAction) => void;
}) {
  const t = useTranslations("admin.orderDetail");
  const tp = useTranslations("admin.payments");
  const methodLabel = usePaymentMethodLabel();
  const refundable = order.status === "cancelled" || order.status === "delivered";

  return (
    <Card title={t("payments")}>
      {loading ? (
        <Skeleton className="h-16 w-full" />
      ) : payments.length === 0 ? (
        <p className="text-sm text-muted-foreground">{t("noPayments")}</p>
      ) : (
        <ul className="-my-3 divide-y">
          {payments.map((payment) => (
            <li key={payment.id} className="flex flex-wrap items-start gap-x-6 gap-y-2 py-3">
              <div className="min-w-40 flex-1">
                <p className="text-sm font-medium">{methodLabel(payment.paymentMethod)}</p>
                <p className="text-xs text-muted-foreground">{formatDateTime(payment.createdAt)}</p>
                {payment.transactionId ? (
                  <p className="mt-1 font-mono text-xs">{payment.transactionId}</p>
                ) : null}
                {payment.payosOrderCode ? (
                  <p className="text-xs text-muted-foreground">payOS #{payment.payosOrderCode}</p>
                ) : null}
                {payment.note ? <p className="text-xs text-muted-foreground">{payment.note}</p> : null}
              </div>
              <div className="min-w-36">
                <p className="text-sm font-medium tabular-nums">{formatVnd(payment.amount)}</p>
                <PaymentAttemptBadge status={payment.status} />
                {payment.paidAt ? (
                  <p className="mt-1 text-xs text-muted-foreground">
                    {tp("paidAt", { time: formatDateTime(payment.paidAt) })}
                  </p>
                ) : null}
                {payment.refundedAt ? (
                  <p className="text-xs text-muted-foreground">
                    {tp("refundedAt", { time: formatDateTime(payment.refundedAt) })}
                  </p>
                ) : null}
              </div>
              {payment.status === "pending" && order.paymentStatus !== "paid" ? (
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => onAction({ payment, action: "complete", label: order.orderNumber })}
                >
                  {tp("complete.open")}
                </Button>
              ) : payment.status === "completed" && refundable ? (
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => onAction({ payment, action: "refund", label: order.orderNumber })}
                >
                  {tp("refund.open")}
                </Button>
              ) : null}
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}

export function AdminOrderDetail({ id }: { id: string }) {
  const t = useTranslations("admin.orderDetail");
  const tc = useTranslations("admin.common");
  const to = useTranslations("order");
  const methodLabel = usePaymentMethodLabel();
  const { data: order, isLoading, isError, error, refetch } = useAdminOrder(id);
  const { data: paymentPage, isLoading: paymentsLoading } = useAdminPayments({ orderId: id, limit: 100 });
  const [target, setTarget] = useState<OrderStatus | null>(null);
  const [paymentAction, setPaymentAction] = useState<PendingPaymentAction | null>(null);

  const back = (
    <Button variant="ghost" size="sm" asChild>
      <Link href="/admin/orders">
        <ArrowLeft className="h-4 w-4" />
        {t("back")}
      </Link>
    </Button>
  );

  if (isLoading) {
    return (
      <div className="space-y-4 p-4 md:p-8">
        <Skeleton className="h-10 w-72" />
        <Skeleton className="h-64 w-full" />
      </div>
    );
  }
  if (isError || !order) {
    const notFound = isAxiosError(error) && error.response?.status === 404;
    return (
      <div className="space-y-4 p-4 md:p-8">
        {back}
        <div className="rounded-lg border bg-background p-10 text-center">
          <p className="mb-3 text-sm text-muted-foreground">{notFound ? t("notFound") : tc("loadFailed")}</p>
          {notFound ? null : (
            <Button variant="outline" size="sm" onClick={() => refetch()}>
              {tc("retry")}
            </Button>
          )}
        </div>
      </div>
    );
  }

  const next = NEXT[order.status];
  // The backend refuses to confirm an order nobody has paid for or chosen COD on.
  const confirmBlocked = order.paymentMethod !== "cod" && order.paymentStatus !== "paid";
  const payments = paymentPage?.data ?? [];

  return (
    <>
      <AdminPageHeader
        title={t("title", { number: order.orderNumber })}
        description={t("placedAt", { time: formatDateTime(order.createdAt) })}
        actions={
          <>
            {back}
            {next.map((status) => (
              <Button
                key={status}
                variant={status === "cancelled" ? "outline" : "default"}
                className={status === "cancelled" ? "text-destructive" : undefined}
                disabled={status === "confirmed" && confirmBlocked}
                onClick={() => setTarget(status)}
              >
                {t(`transitions.${status}.open`)}
              </Button>
            ))}
          </>
        }
      />

      <div className="space-y-4 p-4 md:p-8">
        <div className="flex flex-wrap items-center gap-2">
          <OrderStatusBadge status={order.status} />
          <OrderPaymentBadge status={order.paymentStatus} />
          <span className="text-sm text-muted-foreground">{methodLabel(order.paymentMethod)}</span>
        </div>

        {order.status === "pending" && confirmBlocked ? (
          <p className="rounded-md border bg-muted/50 px-4 py-3 text-sm text-muted-foreground">
            {t("confirmNeedsPayment")}
          </p>
        ) : null}
        {order.status === "cancelled" && order.paymentStatus === "paid" ? (
          <p role="alert" className="flex items-start gap-2 rounded-md border border-destructive/40 bg-destructive/5 px-4 py-3 text-sm">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-destructive" />
            {t("refundNeeded")}
          </p>
        ) : null}

        <div className="grid gap-4 lg:grid-cols-3">
          <div className="space-y-4 lg:col-span-2">
            <Card title={t("items", { count: order.totalQuantity })}>
              <ul className="divide-y">
                {order.items.map((item) => (
                  <li key={item.id} className="flex gap-3 py-3 first:pt-0">
                    <div className="relative h-14 w-14 shrink-0 overflow-hidden rounded-md border bg-muted">
                      <ProductImage src={item.imageUrl} alt="" sizes="56px" />
                    </div>
                    <div className="min-w-0 flex-1">
                      {item.productId ? (
                        <Link href={`/admin/products/${item.productId}`} className="font-medium hover:underline">
                          {item.productName}
                        </Link>
                      ) : (
                        <p className="font-medium">{item.productName}</p>
                      )}
                      {item.variantName ? <p className="text-sm text-muted-foreground">{item.variantName}</p> : null}
                      <p className="font-mono text-xs text-muted-foreground">{item.sku}</p>
                    </div>
                    <div className="text-right text-sm tabular-nums">
                      <p>
                        {formatVnd(item.unitPrice)} × {item.quantity}
                      </p>
                      <p className="font-medium">{formatVnd(item.lineTotal)}</p>
                    </div>
                  </li>
                ))}
              </ul>
              <dl className="mt-4 space-y-1.5 border-t pt-4 text-sm">
                <div className="flex justify-between">
                  <dt className="text-muted-foreground">{to("subtotal")}</dt>
                  <dd className="tabular-nums">{formatVnd(order.subtotal)}</dd>
                </div>
                {order.discountAmount > 0 || order.couponCode ? (
                  <div className="flex justify-between">
                    <dt className="text-muted-foreground">
                      {to("discount")}
                      {order.couponCode ? <span className="ml-1 font-mono">({order.couponCode})</span> : null}
                    </dt>
                    <dd className="tabular-nums">−{formatVnd(order.discountAmount)}</dd>
                  </div>
                ) : null}
                <div className="flex justify-between">
                  <dt className="text-muted-foreground">{to("shippingFee")}</dt>
                  <dd className="tabular-nums">
                    {order.shippingFee > 0 ? formatVnd(order.shippingFee) : to("free")}
                  </dd>
                </div>
                <div className="flex justify-between border-t pt-2 text-base font-semibold">
                  <dt>{to("total")}</dt>
                  <dd className="tabular-nums">{formatVnd(order.totalAmount)}</dd>
                </div>
              </dl>
            </Card>

            <PaymentsCard
              order={order}
              payments={payments}
              loading={paymentsLoading}
              onAction={setPaymentAction}
            />
          </div>

          <div className="space-y-4">
            <Card title={t("customer")}>
              <dl className="space-y-2">
                <Field label={t("account")}>
                  {order.user ? (
                    <>
                      <p>{order.user.name}</p>
                      <p className="text-muted-foreground">{order.user.email}</p>
                    </>
                  ) : (
                    <span className="text-muted-foreground">{t("accountDeleted")}</span>
                  )}
                </Field>
                <Field label={t("recipient")}>{order.customerName}</Field>
                <Field label={t("phone")}>
                  <a href={`tel:${order.customerPhone}`} className="hover:underline">
                    {order.customerPhone}
                  </a>
                </Field>
                {order.customerEmail ? <Field label={t("email")}>{order.customerEmail}</Field> : null}
                <Field label={t("address")}>{order.shippingAddress}</Field>
                {order.customerNote ? <Field label={t("note")}>{order.customerNote}</Field> : null}
              </dl>
            </Card>

            <Card title={t("timeline")}>
              <dl className="space-y-2">
                <Field label={t("events.placed")}>{formatDateTime(order.createdAt)}</Field>
                {order.status === "pending" && order.expiresAt ? (
                  <Field label={t("events.expires")}>{formatDateTime(order.expiresAt)}</Field>
                ) : null}
                {order.confirmedAt ? <Field label={t("events.confirmed")}>{formatDateTime(order.confirmedAt)}</Field> : null}
                {order.shippedAt ? <Field label={t("events.shipped")}>{formatDateTime(order.shippedAt)}</Field> : null}
                {order.deliveredAt ? <Field label={t("events.delivered")}>{formatDateTime(order.deliveredAt)}</Field> : null}
                {order.cancelledAt ? (
                  <Field label={t("events.cancelled")}>
                    <p>{formatDateTime(order.cancelledAt)}</p>
                    {order.cancelReason ? <p className="text-muted-foreground">{order.cancelReason}</p> : null}
                  </Field>
                ) : null}
              </dl>
            </Card>

            {order.coupon ? (
              <Card title={t("coupon")}>
                <p className="font-mono font-semibold">{order.coupon.code}</p>
                {order.coupon.description ? (
                  <p className="text-sm text-muted-foreground">{order.coupon.description}</p>
                ) : null}
              </Card>
            ) : null}
          </div>
        </div>
      </div>

      <AlertDialog open={target !== null} onOpenChange={(open) => !open && setTarget(null)}>
        {target ? <StatusDialog key={target} order={order} target={target} onClose={() => setTarget(null)} /> : null}
      </AlertDialog>
      <PaymentActionDialog target={paymentAction} onClose={() => setPaymentAction(null)} />
    </>
  );
}
