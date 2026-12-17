import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { OrderView } from "@/components/order/order-view";
import { isUuid } from "@/lib/uuid";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("order");
  return { title: t("pageTitle"), robots: { index: false } };
}

// Orders are private and change as the shop and payOS update them, so the
// client component loads them with the visitor's session.
export default async function OrderPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { id } = await params;
  if (!isUuid(id)) notFound();
  const { placed } = await searchParams;
  return (
    <main className="container mx-auto px-4 py-8 lg:px-8">
      <OrderView id={id} placed={placed === "1"} />
    </main>
  );
}
