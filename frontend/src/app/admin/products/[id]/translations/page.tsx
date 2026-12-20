import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { ProductTranslationEditor } from "@/components/admin/i18n/product-translation-editor";
import { isUuid } from "@/lib/uuid";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("admin.translations");
  return { title: t("title") };
}

export default async function AdminProductTranslationsPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  if (!isUuid(id)) notFound();
  return <ProductTranslationEditor id={id} />;
}
