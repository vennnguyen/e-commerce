import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { AdminPageHeader } from "@/components/admin/admin-page-header";
import { AdminOrderList } from "@/components/admin/orders/admin-order-list";
import { parseOrderFilters } from "@/components/admin/orders/order-filters";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("admin.orders");
  return { title: t("title") };
}

export default async function AdminOrdersPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const t = await getTranslations("admin.orders");
  return (
    <>
      <AdminPageHeader title={t("title")} description={t("description")} />
      <div className="p-4 md:p-8">
        <AdminOrderList initial={parseOrderFilters(await searchParams)} />
      </div>
    </>
  );
}
