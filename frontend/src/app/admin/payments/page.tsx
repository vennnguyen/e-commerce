import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { AdminPageHeader } from "@/components/admin/admin-page-header";
import { AdminPaymentList } from "@/components/admin/payments/admin-payment-list";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("admin.payments");
  return { title: t("title") };
}

export default async function AdminPaymentsPage() {
  const t = await getTranslations("admin.payments");
  return (
    <>
      <AdminPageHeader title={t("title")} description={t("description")} />
      <div className="p-4 md:p-8">
        <AdminPaymentList />
      </div>
    </>
  );
}
