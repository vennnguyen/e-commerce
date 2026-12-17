import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { ProductForm } from "@/components/admin/products/product-form";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("admin.productForm");
  return { title: t("newTitle") };
}

export default function AdminProductNewPage() {
  return <ProductForm />;
}
