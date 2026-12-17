import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { CheckoutView } from "@/components/checkout/checkout-view";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("checkout");
  return { title: t("title"), robots: { index: false } };
}

export default async function CheckoutPage() {
  const t = await getTranslations("checkout");
  return (
    <main className="container mx-auto px-4 py-8 lg:px-8">
      <h1 className="mb-6 font-display text-2xl font-bold">{t("title")}</h1>
      <CheckoutView />
    </main>
  );
}
