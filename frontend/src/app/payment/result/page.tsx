import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { PaymentResultView } from "@/components/payment/payment-result-view";

/** The query params payOS adds to the return and cancel URLs. */
const PAYOS_PARAMS = ["code", "id", "cancel", "status", "orderCode"] as const;

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("paymentResult");
  return { title: t("pageTitle"), robots: { index: false } };
}

export default async function PaymentResultPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const raw = await searchParams;
  const params: Record<string, string> = {};
  for (const key of PAYOS_PARAMS) {
    const value = raw[key];
    const first = Array.isArray(value) ? value[0] : value;
    if (first) params[key] = first;
  }
  if (params.orderCode && !/^\d{1,15}$/.test(params.orderCode)) delete params.orderCode;

  return (
    <main className="container mx-auto px-4 py-12 lg:px-8">
      <PaymentResultView params={params} />
    </main>
  );
}
