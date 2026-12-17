import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { CartView } from "@/components/cart/cart-view";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("shopcart");
  return { title: t("breadcrumb"), robots: { index: false } };
}

// The cart belongs to the visitor's session and changes on every click, so it
// is rendered by a client component that reads the shared query cache.
export default async function CartPage() {
  const t = await getTranslations("shopcart");
  return (
    <main className="container mx-auto px-4 py-8 lg:px-8">
      <h1 className="mb-6 font-display text-2xl font-bold">{t("title")}</h1>
      <CartView />
    </main>
  );
}
