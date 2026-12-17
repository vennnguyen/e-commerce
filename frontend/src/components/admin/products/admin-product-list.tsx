"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { Pencil, Search, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { useAdminCategories } from "@/hooks/use-admin-catalog";
import {
  useAdminProducts,
  useDeleteProduct,
} from "@/hooks/use-admin-products";
import { flattenCategoryTree } from "@/lib/category-tree";
import { formatVnd } from "@/lib/format";
import { toastApiError } from "@/lib/api/api-error";
import type { ProductListItem } from "@/types/api.type";
import { AdminPagination } from "@/components/admin/admin-pagination";
import { ProductImage } from "@/components/product/product-image";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";

const PAGE_SIZE = 20;
const ALL = "all";

export type ProductListStatus = "active" | "inactive";

export interface ProductListFilters {
  q: string;
  status: ProductListStatus;
  category: string;
  page: number;
}

/** Filters live in the URL so a reload or "back" from the editor keeps them. */
function syncUrl(filters: ProductListFilters) {
  const params = new URLSearchParams();
  if (filters.q) params.set("q", filters.q);
  if (filters.status !== "active") params.set("status", filters.status);
  if (filters.category) params.set("category", filters.category);
  if (filters.page > 1) params.set("page", String(filters.page));
  const qs = params.toString();
  window.history.replaceState(null, "", qs ? `?${qs}` : window.location.pathname);
}

export function AdminProductList({ initial }: { initial: ProductListFilters }) {
  const t = useTranslations("admin.products");
  const tc = useTranslations("admin.common");
  const [filters, setFilters] = useState(initial);
  const [searchText, setSearchText] = useState(initial.q);
  const [toDelete, setToDelete] = useState<ProductListItem | null>(null);

  const update = (patch: Partial<ProductListFilters>) =>
    setFilters((current) => ({ ...current, page: 1, ...patch }));

  // After render: Next's router reacts to history changes with a state update.
  useEffect(() => syncUrl(filters), [filters]);

  // Search as the admin types, without a request per keystroke.
  useEffect(() => {
    const q = searchText.trim();
    const timer = setTimeout(() => {
      setFilters((current) =>
        q === current.q ? current : { ...current, q, page: 1 },
      );
    }, 300);
    return () => clearTimeout(timer);
  }, [searchText]);

  const { data, isLoading, isError, refetch, isFetching } = useAdminProducts({
    query: filters.q || undefined,
    categoryId: filters.category || undefined,
    isActive: filters.status === "active",
    page: filters.page,
    limit: PAGE_SIZE,
  });
  const { data: categories = [] } = useAdminCategories();
  const deleteProduct = useDeleteProduct();

  const confirmDelete = async () => {
    if (!toDelete) return;
    try {
      await deleteProduct.mutateAsync(toDelete.id);
      toast.success(t("deleted", { name: toDelete.name }));
    } catch (error) {
      toastApiError(error, t("deleteFailed"));
    } finally {
      setToDelete(null);
    }
  };

  const products = data?.products ?? [];

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-3">
        <div className="relative min-w-60 flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            type="search"
            value={searchText}
            onChange={(e) => setSearchText(e.target.value)}
            placeholder={t("searchPlaceholder")}
            aria-label={t("searchPlaceholder")}
            className="pl-9"
          />
        </div>
        <Select
          value={filters.category || ALL}
          onValueChange={(value) =>
            update({ category: value === ALL ? "" : value })
          }
        >
          <SelectTrigger className="w-56" aria-label={t("category")}>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value={ALL}>{t("allCategories")}</SelectItem>
            {flattenCategoryTree(categories).map((category) => (
              <SelectItem
                key={category.id}
                value={category.id}
                style={{ paddingLeft: `${0.5 + category.depth}rem` }}
              >
                {category.name}
                {category.isActive ? null : ` (${t("hiddenCategory")})`}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <div
          role="tablist"
          aria-label={t("status")}
          className="inline-flex rounded-md border bg-background p-0.5"
        >
          {(["active", "inactive"] as const).map((status) => (
            <button
              key={status}
              type="button"
              role="tab"
              aria-selected={filters.status === status}
              onClick={() => update({ status })}
              className={
                filters.status === status
                  ? "rounded px-3 py-1.5 text-sm font-medium bg-foreground text-background"
                  : "rounded px-3 py-1.5 text-sm text-muted-foreground hover:text-foreground"
              }
            >
              {t(`statusTab.${status}`)}
            </button>
          ))}
        </div>
      </div>

      <div className="overflow-x-auto rounded-lg border bg-background">
        <Table aria-busy={isFetching}>
          <TableHeader>
            <TableRow>
              <TableHead className="w-16" />
              <TableHead>{t("columns.name")}</TableHead>
              <TableHead>{t("columns.category")}</TableHead>
              <TableHead className="text-right">{t("columns.price")}</TableHead>
              <TableHead className="text-right">{t("columns.stock")}</TableHead>
              <TableHead>{t("columns.flags")}</TableHead>
              <TableHead className="w-24 text-right">
                <span className="sr-only">{tc("actions")}</span>
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {isLoading ? (
              Array.from({ length: 5 }, (_, i) => (
                <TableRow key={i}>
                  <TableCell colSpan={7}>
                    <Skeleton className="h-10 w-full" />
                  </TableCell>
                </TableRow>
              ))
            ) : isError ? (
              <TableRow>
                <TableCell colSpan={7} className="py-10 text-center">
                  <p className="mb-3 text-sm text-muted-foreground">
                    {tc("loadFailed")}
                  </p>
                  <Button variant="outline" size="sm" onClick={() => refetch()}>
                    {tc("retry")}
                  </Button>
                </TableCell>
              </TableRow>
            ) : products.length === 0 ? (
              <TableRow>
                <TableCell
                  colSpan={7}
                  className="py-10 text-center text-sm text-muted-foreground"
                >
                  {filters.q || filters.category ? t("noMatches") : t("empty")}
                </TableCell>
              </TableRow>
            ) : (
              products.map((product) => (
                <TableRow key={product.id}>
                  <TableCell>
                    <div className="relative h-12 w-12 overflow-hidden rounded-md border bg-muted">
                      <ProductImage src={product.imageUrl} alt="" sizes="48px" />
                    </div>
                  </TableCell>
                  <TableCell className="max-w-72">
                    <Link
                      href={`/admin/products/${product.id}`}
                      className="line-clamp-2 font-medium hover:underline"
                    >
                      {product.name}
                    </Link>
                    <span className="font-mono text-xs text-muted-foreground">
                      {product.sku}
                    </span>
                  </TableCell>
                  <TableCell className="text-sm text-muted-foreground">
                    {product.categoryName || "—"}
                  </TableCell>
                  <TableCell className="text-right tabular-nums">
                    {formatVnd(product.price)}
                  </TableCell>
                  <TableCell className="text-right tabular-nums">
                    <span
                      className={
                        product.stockQuantity === 0 ? "text-destructive" : ""
                      }
                    >
                      {product.stockQuantity}
                    </span>
                  </TableCell>
                  <TableCell>
                    <div className="flex flex-wrap gap-1">
                      {product.hasVariants ? (
                        <Badge variant="secondary">{t("hasVariants")}</Badge>
                      ) : null}
                      {product.isFeatured ? (
                        <Badge variant="outline">{t("featured")}</Badge>
                      ) : null}
                    </div>
                  </TableCell>
                  <TableCell className="text-right">
                    <div className="flex justify-end gap-1">
                      <Button variant="ghost" size="icon" asChild>
                        <Link
                          href={`/admin/products/${product.id}`}
                          aria-label={t("editNamed", { name: product.name })}
                        >
                          <Pencil className="h-4 w-4" />
                        </Link>
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={() => setToDelete(product)}
                        aria-label={t("deleteNamed", { name: product.name })}
                      >
                        <Trash2 className="h-4 w-4 text-destructive" />
                      </Button>
                    </div>
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>

      {data ? (
        <AdminPagination
          page={data.page}
          totalPages={data.totalPages}
          total={data.total}
          onPageChange={(page) => update({ page })}
        />
      ) : null}

      <AlertDialog
        open={toDelete !== null}
        onOpenChange={(open) => !open && setToDelete(null)}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{t("deleteTitle")}</AlertDialogTitle>
            <AlertDialogDescription>
              {t("deleteDescription", { name: toDelete?.name ?? "" })}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{tc("cancel")}</AlertDialogCancel>
            <AlertDialogAction
              onClick={(e) => {
                e.preventDefault();
                void confirmDelete();
              }}
              disabled={deleteProduct.isPending}
              className="bg-destructive text-white hover:bg-destructive/90"
            >
              {tc("delete")}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
