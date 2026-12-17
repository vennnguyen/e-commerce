"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useTranslations } from "next-intl";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { CATALOG_SORTS, type CatalogSort } from "@/components/product/catalog-sorts";

const LABEL_KEYS: Record<CatalogSort, string> = {
  created_desc: "sortNewest",
  relevance: "sortRelevance",
  price_asc: "sortPriceAsc",
  price_desc: "sortPriceDesc",
  rating_desc: "sortRating",
  popular: "sortPopular",
  name_asc: "sortNameAsc",
  name_desc: "sortNameDesc",
};

export function CatalogSortSelect({
  value,
  hasQuery,
}: {
  value: CatalogSort;
  hasQuery: boolean;
}) {
  const t = useTranslations("productCatalog");
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const onChange = (next: string) => {
    const params = new URLSearchParams(searchParams.toString());
    params.set("sort", next);
    params.delete("page");
    router.push(`${pathname}?${params.toString()}`);
  };

  return (
    <Select value={value} onValueChange={onChange}>
      <SelectTrigger className="w-[200px]" aria-label={t("sort")}>
        <SelectValue placeholder={t("sortPlaceholder")} />
      </SelectTrigger>
      <SelectContent>
        {CATALOG_SORTS.filter((sort) => hasQuery || sort !== "relevance").map(
          (sort) => (
            <SelectItem key={sort} value={sort}>
              {t(LABEL_KEYS[sort])}
            </SelectItem>
          ),
        )}
      </SelectContent>
    </Select>
  );
}
