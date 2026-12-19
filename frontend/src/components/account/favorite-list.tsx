"use client";

import { useState } from "react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { ProductCard } from "@/components/product/product-card";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { useFavorites } from "@/hooks/use-favorites";

const PAGE_SIZE = 12;

export function FavoriteList() {
  const t = useTranslations("favorites");
  const ta = useTranslations("account");
  const [page, setPage] = useState(1);
  const { data, isLoading, isError, isPlaceholderData } = useFavorites({
    page,
    limit: PAGE_SIZE,
  });

  // Removing the last product of the last page leaves that page empty.
  if (data && !isPlaceholderData && page > 1 && page > data.totalPages) {
    setPage(Math.max(1, data.totalPages));
  }

  if (isLoading) return <Skeleton className="h-72 rounded-2xl" />;
  if (isError || !data) {
    return <p className="text-muted-foreground">{ta("loadError")}</p>;
  }

  if (data.total === 0) {
    return (
      <div className="flex flex-col items-center gap-4 rounded-2xl border border-dashed border-border p-12 text-center">
        <p className="text-muted-foreground">{t("empty")}</p>
        <Button asChild>
          <Link href="/product/catalog">{t("browse")}</Link>
        </Button>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      <h2 className="font-display text-lg font-bold">
        {t("title", { count: data.total })}
      </h2>
      <div className="grid grid-cols-2 gap-4 md:grid-cols-3 xl:grid-cols-4">
        {data.products.map((product) => (
          <ProductCard key={product.id} product={product} />
        ))}
      </div>
      {data.totalPages > 1 && (
        <div className="flex items-center justify-center gap-3">
          <Button
            variant="outline"
            size="icon"
            aria-label={ta("prevPage")}
            disabled={page <= 1}
            onClick={() => setPage(page - 1)}
          >
            <ChevronLeft className="h-4 w-4" />
          </Button>
          <span className="text-sm text-muted-foreground">
            {ta("pageInfo", { page: data.page, total: data.totalPages })}
          </span>
          <Button
            variant="outline"
            size="icon"
            aria-label={ta("nextPage")}
            disabled={page >= data.totalPages}
            onClick={() => setPage(page + 1)}
          >
            <ChevronRight className="h-4 w-4" />
          </Button>
        </div>
      )}
    </div>
  );
}
