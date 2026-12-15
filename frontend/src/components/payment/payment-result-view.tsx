"use client";

import Link from "next/link";
import { useTranslations } from "next-intl";
import { CircleCheckBig, Clock, Loader2, XCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { usePayosReturn } from "@/hooks/use-payments";
import { useAuthSession } from "@/hooks/user-auth";
import { getApiErrorMessage } from "@/lib/api/api-error";

/**
 * payOS sends the buyer here with unsigned query params; the backend asks
 * payOS for the real state, so the page only shows what the backend says.
 */
export function PaymentResultView({ params }: { params: Record<string, string> }) {
  const t = useTranslations("paymentResult");
  const { data: session, isLoading: sessionLoading } = useAuthSession();
  const registered = Boolean(session?.isAuthenticated && !session.isGuest);
  const query = registered && params.orderCode ? params : null;
  const { data, isLoading, error } = usePayosReturn(query);

  const box = (icon: React.ReactNode, title: string, desc: string, actions?: React.ReactNode) => (
    <div className="mx-auto flex max-w-lg flex-col items-center gap-4 rounded-2xl border border-border bg-card p-10 text-center">
      {icon}
      <div>
        <h1 className="font-display text-xl font-bold">{title}</h1>
        <p className="mt-1 text-sm text-muted-foreground">{desc}</p>
      </div>
      {actions && <div className="flex flex-wrap justify-center gap-2">{actions}</div>}
    </div>
  );

  if (!params.orderCode) {
    return box(
      <XCircle className="h-12 w-12 text-destructive" aria-hidden />,
      t("invalidTitle"),
      t("invalidDesc"),
      <Button asChild variant="outline"><Link href="/account?tab=orders">{t("myOrders")}</Link></Button>,
    );
  }

  if (sessionLoading || (registered && isLoading)) {
    return box(
      <Loader2 className="h-12 w-12 animate-spin text-primary" aria-hidden />,
      t("checking"),
      t("checkingDesc"),
    );
  }

  if (!registered) {
    const back = `/payment/result?${new URLSearchParams(params).toString()}`;
    return box(
      <Clock className="h-12 w-12 text-muted-foreground" aria-hidden />,
      t("signInTitle"),
      t("signInDesc"),
      <Button asChild><Link href={`/auth/signin?redirect=${encodeURIComponent(back)}`}>{t("signIn")}</Link></Button>,
    );
  }

  if (error || !data) {
    return box(
      <XCircle className="h-12 w-12 text-destructive" aria-hidden />,
      t("errorTitle"),
      getApiErrorMessage(error, t("errorDesc")),
      <Button asChild variant="outline"><Link href="/account?tab=orders">{t("myOrders")}</Link></Button>,
    );
  }

  const orderLink = (
    <Button asChild>
      <Link href={`/orders/${data.orderId}`}>{t("viewOrder", { number: data.orderNumber })}</Link>
    </Button>
  );

  if (data.paymentStatus === "paid") {
    return box(
      <CircleCheckBig className="h-12 w-12 text-success" aria-hidden />,
      t("paidTitle"),
      t("paidDesc"),
      orderLink,
    );
  }
  if (data.status === "pending") {
    return box(
      <Clock className="h-12 w-12 text-warning" aria-hidden />,
      t("pendingTitle"),
      t("pendingDesc"),
      orderLink,
    );
  }
  return box(
    <XCircle className="h-12 w-12 text-destructive" aria-hidden />,
    data.status === "cancelled" ? t("cancelledTitle") : t("failedTitle"),
    t("notPaidDesc"),
    orderLink,
  );
}
