import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { AdminPageHeader } from "@/components/admin/admin-page-header";
import { CouponManager } from "@/components/admin/coupons/coupon-manager";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("admin.coupons");
  return { title: t("title") };
}

export default async function AdminCouponsPage() {
  const t = await getTranslations("admin.coupons");
  return (
    <>
      <AdminPageHeader title={t("title")} description={t("description")} />
      <div className="p-4 md:p-8">
        <CouponManager />
      </div>
    </>
  );
}
