import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { AdminPageHeader } from "@/components/admin/admin-page-header";
import { AdminReviewList } from "@/components/admin/reviews/admin-review-list";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("admin.reviews");
  return { title: t("title") };
}

export default async function AdminReviewsPage() {
  const t = await getTranslations("admin.reviews");
  return (
    <>
      <AdminPageHeader title={t("title")} description={t("description")} />
      <div className="p-4 md:p-8">
        <AdminReviewList />
      </div>
    </>
  );
}
