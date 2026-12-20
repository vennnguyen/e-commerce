import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { AdminPageHeader } from "@/components/admin/admin-page-header";
import { LocaleManager } from "@/components/admin/i18n/locale-manager";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("admin.locales");
  return { title: t("title") };
}

export default async function AdminLocalesPage() {
  const t = await getTranslations("admin.locales");
  return (
    <>
      <AdminPageHeader title={t("title")} description={t("description")} />
      <div className="p-4 md:p-8">
        <LocaleManager />
      </div>
    </>
  );
}
