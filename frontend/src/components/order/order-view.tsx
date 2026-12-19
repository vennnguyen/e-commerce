"use client";

import Link from "next/link";
import { useTranslations } from "next-intl";
import { Check, CircleCheckBig, Loader2, Star, XCircle } from "lucide-react";
import { toast } from "sonner";
import { OrderPayment } from "@/components/order/order-payment";
import { ProductImage } from "@/components/product/product-image";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { useCancelOrder, useOrder } from "@/hooks/use-orders";
import { useAuthSession } from "@/hooks/user-auth";
import { mutationErrorToast } from "@/lib/api/api-error";
import { formatDateTime, formatVnd } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { Order, OrderStatus } from "@/types/api.type";

const STEPS: Array<{ status: Exclude<OrderStatus, "cancelled">; at: keyof Order }> = [
  { status: "pending", at: "createdAt" },
  { status: "confirmed", at: "confirmedAt" },
  { status: "shipping", at: "shippedAt" },
  { status: "delivered", at: "deliveredAt" },
];

export function OrderView({ id, placed }: { id: string; placed: boolean }) {
  const t = useTranslations("order");
  const ts = useTranslations("orderStatus");
  const { data: session, isLoading: sessionLoading } = useAuthSession();
  const registered = Boolean(session?.isAuthenticated && !session.isGuest);
  const { data: order, isLoading, isError } = useOrder(id);
  const cancel = useCancelOrder();

  if (sessionLoading || (registered && isLoading)) {
    return <Skeleton className="h-96 rounded-2xl" />;
  }

  if (!registered) {
    return (
      <div className="flex flex-col items-center gap-4 rounded-2xl border border-border p-12 text-center">
        <p className="text-muted-foreground">{t("signInToView")}</p>
        <Button asChild>
          <Link href={`/auth/signin?redirect=${encodeURIComponent(`/orders/${id}`)}`}>
            {t("signIn")}
          </Link>
        </Button>
      </div>
    );
  }

  if (isError || !order) {
    return (
      <div className="flex flex-col items-center gap-4 rounded-2xl border border-border p-12 text-center">
        <p className="text-muted-foreground">{t("notFound")}</p>
        <Button asChild variant="outline">
          <Link href="/account?tab=orders">{t("myOrders")}</Link>
        </Button>
      </div>
    );
  }

  const cancellable =
    (order.status === "pending" || order.status === "confirmed") &&
    order.paymentStatus !== "paid";
  const currentStep = STEPS.findIndex((s) => s.status === order.status);

  return (
    <div className="flex flex-col gap-6">
      {placed && order.status !== "cancelled" && (
        <div className="flex items-start gap-3 rounded-2xl border border-success/40 bg-success/5 p-5">
          <CircleCheckBig className="mt-0.5 h-6 w-6 shrink-0 text-success" aria-hidden />
          <div>
            <p className="font-semibold">{t("placedTitle")}</p>
            <p className="text-sm text-muted-foreground">{t("placedDesc")}</p>
          </div>
        </div>
      )}

      <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="font-display text-2xl font-bold">
            {t("title", { number: order.orderNumber })}
          </h1>
          <p className="text-sm text-muted-foreground">
            {t("placedAt", { time: formatDateTime(order.createdAt) })}
          </p>
        </div>
        {cancellable && (
          <AlertDialog>
            <AlertDialogTrigger asChild>
              <Button variant="outline" className="text-destructive" disabled={cancel.isPending}>
                {cancel.isPending && <Loader2 className="h-4 w-4 animate-spin" />}
                {t("cancel")}
              </Button>
            </AlertDialogTrigger>
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>{t("cancelTitle")}</AlertDialogTitle>
                <AlertDialogDescription>{t("cancelDesc")}</AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel>{t("keep")}</AlertDialogCancel>
                <AlertDialogAction
                  onClick={() =>
                    cancel.mutate(order.id, {
                      onSuccess: () => toast.success(t("cancelled")),
                      onError: mutationErrorToast(t("cancelError")),
                    })
                  }
                >
                  {t("confirmCancel")}
                </AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
        )}
      </div>

      <section className="rounded-2xl border border-border bg-card p-5">
        {order.status === "cancelled" ? (
          <div className="flex items-start gap-3">
            <XCircle className="mt-0.5 h-6 w-6 shrink-0 text-destructive" aria-hidden />
            <div>
              <p className="font-semibold">{ts("cancelled")}</p>
              <p className="text-sm text-muted-foreground">
                {[order.cancelReason, formatDateTime(order.cancelledAt)].filter(Boolean).join(" · ")}
              </p>
            </div>
          </div>
        ) : (
          <ol className="grid grid-cols-4 gap-2">
            {STEPS.map((step, index) => {
              const done = index <= currentStep;
              const at = order[step.at] as string | null;
              return (
                <li key={step.status} className="flex flex-col items-center gap-2 text-center">
                  <span
                    className={cn(
                      "flex h-9 w-9 items-center justify-center rounded-full border-2",
                      done
                        ? "border-primary bg-primary text-primary-foreground"
                        : "border-border text-muted-foreground",
                    )}
                    aria-current={index === currentStep ? "step" : undefined}
                  >
                    {done ? <Check className="h-4 w-4" /> : index + 1}
                  </span>
                  <span className={cn("text-xs font-medium sm:text-sm", !done && "text-muted-foreground")}>
                    {ts(step.status)}
                  </span>
                  {done && at && (
                    <span className="text-[11px] text-muted-foreground">{formatDateTime(at)}</span>
                  )}
                </li>
              );
            })}
          </ol>
        )}
      </section>

      <div className="grid items-start gap-6 lg:grid-cols-[1fr_380px]">
        <section className="rounded-2xl border border-border bg-card p-5">
          <h2 className="mb-2 font-display text-lg font-bold">{t("items")}</h2>
          <ul className="divide-y divide-border">
            {order.items.map((item) => (
              <li key={item.id} className="flex gap-3 py-3">
                <div className="relative h-16 w-16 shrink-0 overflow-hidden rounded-lg border border-border bg-white">
                  <ProductImage src={item.imageUrl} alt="" sizes="64px" className="p-1" />
                </div>
                <div className="min-w-0 flex-1 text-sm">
                  {item.productId ? (
                    <Link href={`/product/${item.productId}`} className="font-medium hover:text-primary">
                      {item.productName}
                    </Link>
                  ) : (
                    <p className="font-medium">{item.productName}</p>
                  )}
                  {item.variantName && (
                    <p className="text-xs text-muted-foreground">{item.variantName}</p>
                  )}
                  <p className="text-xs text-muted-foreground">
                    {formatVnd(item.unitPrice)} × {item.quantity}
                  </p>
                  {order.status === "delivered" && item.productId && (
                    <Link
                      href={`/product/${item.productId}#reviews`}
                      className="mt-1 inline-flex items-center gap-1 text-xs font-semibold text-primary hover:underline"
                    >
                      <Star className="h-3.5 w-3.5" aria-hidden />
                      {t("review")}
                    </Link>
                  )}
                </div>
                <span className="text-sm font-semibold">{formatVnd(item.lineTotal)}</span>
              </li>
            ))}
          </ul>
          <dl className="mt-2 flex flex-col gap-2 border-t border-border pt-4 text-sm">
            <div className="flex justify-between">
              <dt className="text-muted-foreground">{t("subtotal")}</dt>
              <dd>{formatVnd(order.subtotal)}</dd>
            </div>
            {order.discountAmount > 0 && (
              <div className="flex justify-between text-success">
                <dt>
                  {t("discount")} {order.couponCode && `(${order.couponCode})`}
                </dt>
                <dd>-{formatVnd(order.discountAmount)}</dd>
              </div>
            )}
            <div className="flex justify-between">
              <dt className="text-muted-foreground">{t("shippingFee")}</dt>
              <dd>{order.shippingFee > 0 ? formatVnd(order.shippingFee) : t("free")}</dd>
            </div>
            <div className="flex justify-between border-t border-border pt-3 text-base font-bold">
              <dt>{t("total")}</dt>
              <dd className="text-primary">{formatVnd(order.totalAmount)}</dd>
            </div>
          </dl>
        </section>

        <div className="flex flex-col gap-6">
          <OrderPayment order={order} />
          <section className="flex flex-col gap-1 rounded-2xl border border-border bg-card p-5 text-sm">
            <h2 className="mb-2 font-display text-lg font-bold">{t("delivery")}</h2>
            <p className="font-semibold">
              {order.customerName} · {order.customerPhone}
            </p>
            <p className="text-muted-foreground">{order.shippingAddress}</p>
            {order.customerNote && (
              <p className="mt-2 whitespace-pre-line">
                <span className="text-muted-foreground">{t("note")}: </span>
                {order.customerNote}
              </p>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
