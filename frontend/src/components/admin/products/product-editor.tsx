"use client";

import Link from "next/link";
import { isAxiosError } from "axios";
import { useTranslations } from "next-intl";
import { useAdminProduct } from "@/hooks/use-admin-products";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { ProductForm } from "./product-form";

/** Loads the product, then hands it to the form (remounted per product). */
export function ProductEditor({ id }: { id: string }) {
  const t = useTranslations("admin.productForm");
  const tc = useTranslations("admin.common");
  const { data, isLoading, isError, error, refetch } = useAdminProduct(id);

  if (isLoading) {
    return (
      <div className="space-y-4 p-4 md:p-8">
        <Skeleton className="h-10 w-1/3" />
        <Skeleton className="h-64 w-full" />
        <Skeleton className="h-40 w-full" />
      </div>
    );
  }

  if (isError || !data) {
    const notFound = isAxiosError(error) && error.response?.status === 404;
    return (
      <div className="flex flex-col items-center gap-3 p-16 text-center">
        <p className="text-muted-foreground">
          {notFound ? t("notFound") : tc("loadFailed")}
        </p>
        <div className="flex gap-2">
          {!notFound ? (
            <Button variant="outline" onClick={() => refetch()}>
              {tc("retry")}
            </Button>
          ) : null}
          <Button asChild>
            <Link href="/admin/products">{t("backToList")}</Link>
          </Button>
        </div>
      </div>
    );
  }

  return <ProductForm key={data.id} product={data} />;
}
