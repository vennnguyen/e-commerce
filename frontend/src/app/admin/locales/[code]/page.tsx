import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { AdminPageHeader } from "@/components/admin/admin-page-header";
import { MessageEditor } from "@/components/admin/i18n/message-editor";
import { normalizeLocaleCode } from "@/i18n/config";
import { loadMessageFile } from "@/i18n/messages";
import { flattenMessages } from "@/lib/i18n-messages";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("admin.messages");
  return { title: t("title") };
}

export default async function AdminMessagesPage({
  params,
}: {
  params: Promise<{ code: string }>;
}) {
  const { code } = await params;
  // Also keeps anything but a language code out of the file path.
  if (normalizeLocaleCode(code) !== code) notFound();
  const [t, file] = await Promise.all([
    getTranslations("admin.messages"),
    loadMessageFile(code),
  ]);
  return (
    <>
      <AdminPageHeader
        title={`${t("title")} (${code.toUpperCase()})`}
        description={t("description")}
      />
      <div className="p-4 md:p-8">
        <MessageEditor code={code} base={flattenMessages(file)} />
      </div>
    </>
  );
}
