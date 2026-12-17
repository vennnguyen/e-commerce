"use client";

import { useTranslations } from "next-intl";
import { Badge } from "@/components/ui/badge";
import type { OrderPaymentStatus, PaymentMethod, PaymentStatus } from "@/types/api.type";

const ORDER_PAYMENT_VARIANT: Record<OrderPaymentStatus, "default" | "secondary" | "outline"> = {
  unpaid: "outline",
  pending: "secondary",
  paid: "default",
  refunded: "outline",
};

/** The order's own payment state (`unpaid` … `refunded`). */
export function OrderPaymentBadge({ status }: { status: OrderPaymentStatus }) {
  const t = useTranslations("order");
  return <Badge variant={ORDER_PAYMENT_VARIANT[status]}>{t(`paymentStatus_${status}`)}</Badge>;
}

const ATTEMPT_VARIANT: Record<PaymentStatus, "default" | "secondary" | "outline" | "destructive"> = {
  pending: "secondary",
  completed: "default",
  failed: "destructive",
  cancelled: "outline",
  expired: "outline",
  refunded: "outline",
};

/** One payment attempt's state. */
export function PaymentAttemptBadge({ status }: { status: PaymentStatus }) {
  const t = useTranslations("admin.payments.statuses");
  return <Badge variant={ATTEMPT_VARIANT[status]}>{t(status)}</Badge>;
}

export function usePaymentMethodLabel() {
  const t = useTranslations("order");
  return (method: PaymentMethod | null) =>
    method === "cod" ? t("methodCod") : method === "bank_transfer" ? t("methodBankTransfer") : t("methodNone");
}
