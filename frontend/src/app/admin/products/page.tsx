import type { Metadata } from "next";
import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { Plus } from "lucide-react";
import { AdminPageHeader } from "@/components/admin/admin-page-header";
import { AdminProductList } from "@/components/admin/products/admin-product-list";
import { Button } from "@/components/ui/button";
import { isUuid } from "@/lib/uuid";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("admin.products");
  return { title: t("title") };
}

const one = (value: string | string[] | undefined) =>
  Array.isArray(value) ? value[0] : value;

export default async function AdminProductsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const t = await getTranslations("admin.products");
  const params = await searchParams;
  const category = one(params.category);
  const page = Number.parseInt(one(params.page) ?? "1", 10);

  return (
    <>
      <AdminPageHeader
        title={t("title")}
        description={t("description")}
        actions={
          <Button asChild>
            <Link href="/admin/products/new">
              <Plus className="h-4 w-4" />
              {t("new")}
            </Link>
          </Button>
        }
      />
      <div className="p-4 md:p-8">
        <AdminProductList
          initial={{
            q: (one(params.q) ?? "").trim().slice(0, 100),
            status: one(params.status) === "inactive" ? "inactive" : "active",
            category: category && isUuid(category) ? category : "",
            page: Number.isFinite(page) && page > 0 ? page : 1,
          }}
        />
      </div>
    </>
  );
}
