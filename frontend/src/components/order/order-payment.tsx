"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { Banknote, CheckCircle2, Landmark, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useCreatePayment } from "@/hooks/use-payments";
import { toastApiError } from "@/lib/api/api-error";
import { formatDateTime } from "@/lib/format";
import type { Order, PaymentMethod } from "@/types/api.type";

/** What the customer can do about paying for this order, by its state. */
export function OrderPayment({ order }: { order: Order }) {
  const t = useTranslations("order");
  const createPayment = useCreatePayment();
  const [pending, setPending] = useState<PaymentMethod | null>(null);

  const choose = async (paymentMethod: PaymentMethod) => {
    setPending(paymentMethod);
    try {
      const payment = await createPayment.mutateAsync({ orderId: order.id, paymentMethod });
      if (paymentMethod === "bank_transfer" && payment.checkoutUrl) {
        window.location.assign(payment.checkoutUrl);
        return;
      }
      // useCreatePayment refetches the order.
    } catch (error) {
      toastApiError(error, t("paymentError"));
    }
    setPending(null);
  };

  const methodLabel =
    order.paymentMethod === "cod"
      ? t("methodCod")
      : order.paymentMethod === "bank_transfer"
        ? t("methodBankTransfer")
        : t("methodNone");

  const button = (method: PaymentMethod, label: string, variant: "default" | "outline") => (
    <Button
      type="button"
      variant={variant}
      disabled={pending !== null}
      onClick={() => void choose(method)}
    >
      {pending === method ? (
        <Loader2 className="h-4 w-4 animate-spin" />
      ) : method === "cod" ? (
        <Banknote className="h-4 w-4" />
      ) : (
        <Landmark className="h-4 w-4" />
      )}
      {label}
    </Button>
  );

  const canPay =
    order.status === "pending" &&
    (order.paymentStatus === "unpaid" || order.paymentStatus === "pending");

  return (
    <section className="flex flex-col gap-3 rounded-2xl border border-border bg-card p-5">
      <h2 className="font-display text-lg font-bold">{t("payment")}</h2>
      <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-sm">
        <dt className="text-muted-foreground">{t("method")}</dt>
        <dd>{methodLabel}</dd>
        <dt className="text-muted-foreground">{t("paymentStatus")}</dt>
        <dd className={order.paymentStatus === "paid" ? "font-semibold text-success" : undefined}>
          {t(`paymentStatus_${order.paymentStatus}`)}
        </dd>
      </dl>

      {order.paymentStatus === "paid" && order.status === "cancelled" && (
        <p className="text-sm text-muted-foreground">{t("paidButCancelled")}</p>
      )}

      {canPay && order.expiresAt && (
        <p className="rounded-xl bg-warning/10 p-3 text-sm">
          {t("payBefore", { time: formatDateTime(order.expiresAt) })}
        </p>
      )}

      {canPay && order.paymentMethod === null && (
        <div className="flex flex-col gap-2">
          <p className="text-sm text-muted-foreground">{t("chooseMethod")}</p>
          <div className="flex flex-wrap gap-2">
            {button("bank_transfer", t("payBankTransfer"), "default")}
            {button("cod", t("payCod"), "outline")}
          </div>
        </div>
      )}

      {canPay && order.paymentMethod === "bank_transfer" && (
        <div className="flex flex-wrap gap-2">
          {button("bank_transfer", t("continueBankTransfer"), "default")}
          {button("cod", t("switchToCod"), "outline")}
        </div>
      )}

      {canPay && order.paymentMethod === "cod" && (
        <div className="flex flex-col gap-2">
          <p className="flex items-center gap-2 text-sm">
            <CheckCircle2 className="h-4 w-4 text-success" aria-hidden />
            {t("codChosen")}
          </p>
          <div>{button("bank_transfer", t("switchToBankTransfer"), "outline")}</div>
        </div>
      )}
    </section>
  );
}
