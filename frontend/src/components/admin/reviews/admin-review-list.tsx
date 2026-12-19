"use client";

import { useState } from "react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { BadgeCheck, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { AdminPagination } from "@/components/admin/admin-pagination";
import { RatingStars } from "@/components/review/rating-stars";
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
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { useAdminReviews, useDeleteReview } from "@/hooks/use-reviews";
import { toastApiError } from "@/lib/api/api-error";
import { formatDateTime } from "@/lib/format";
import type { AdminReview } from "@/types/api.type";

const PAGE_SIZE = 20;

export function AdminReviewList() {
  const t = useTranslations("admin.reviews");
  const tc = useTranslations("admin.common");
  const tr = useTranslations("reviews");
  const [page, setPage] = useState(1);
  const [toDelete, setToDelete] = useState<AdminReview | null>(null);
  const { data, isLoading, isError, refetch, isFetching, isPlaceholderData } =
    useAdminReviews({ page, limit: PAGE_SIZE });
  const remove = useDeleteReview();
  const reviews = data?.reviews ?? [];

  // Deleting the last review of the last page leaves that page empty.
  if (data && !isPlaceholderData && page > 1 && page > data.totalPages) {
    setPage(Math.max(1, data.totalPages));
  }

  const confirmDelete = async () => {
    if (!toDelete) return;
    try {
      await remove.mutateAsync(toDelete.id);
      toast.success(t("deleted"));
    } catch (error) {
      toastApiError(error, t("deleteFailed"));
    } finally {
      setToDelete(null);
    }
  };

  return (
    <div className="space-y-4">
      <div className="overflow-x-auto rounded-lg border bg-background">
        <Table aria-busy={isFetching}>
          <TableHeader>
            <TableRow>
              <TableHead>{t("columns.product")}</TableHead>
              <TableHead>{t("columns.review")}</TableHead>
              <TableHead>{t("columns.author")}</TableHead>
              <TableHead>{t("columns.date")}</TableHead>
              <TableHead className="w-16 text-right">
                <span className="sr-only">{tc("actions")}</span>
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {isLoading ? (
              Array.from({ length: 5 }, (_, i) => (
                <TableRow key={i}>
                  <TableCell colSpan={5}>
                    <Skeleton className="h-10 w-full" />
                  </TableCell>
                </TableRow>
              ))
            ) : isError ? (
              <TableRow>
                <TableCell colSpan={5} className="py-10 text-center">
                  <p className="mb-3 text-sm text-muted-foreground">{tc("loadFailed")}</p>
                  <Button variant="outline" size="sm" onClick={() => refetch()}>
                    {tc("retry")}
                  </Button>
                </TableCell>
              </TableRow>
            ) : reviews.length === 0 ? (
              <TableRow>
                <TableCell colSpan={5} className="py-10 text-center text-sm text-muted-foreground">
                  {t("empty")}
                </TableCell>
              </TableRow>
            ) : (
              reviews.map((review) => (
                <TableRow key={review.id} className="[&>td]:align-top">
                  <TableCell className="min-w-40 max-w-56 whitespace-normal">
                    <Link
                      href={`/product/${review.productId}#reviews`}
                      className="line-clamp-3 text-sm font-medium hover:underline"
                    >
                      {review.productName}
                    </Link>
                  </TableCell>
                  <TableCell className="min-w-64 max-w-md whitespace-normal">
                    <RatingStars
                      value={review.rating}
                      label={tr("averageLabel", { value: review.rating })}
                    />
                    {/* In full: this text is what an admin decides from. */}
                    {review.comment ? (
                      <p className="mt-1 max-h-40 overflow-y-auto whitespace-pre-line wrap-anywhere text-sm">
                        {review.comment}
                      </p>
                    ) : (
                      <p className="mt-1 text-sm text-muted-foreground">{t("noComment")}</p>
                    )}
                  </TableCell>
                  <TableCell className="text-sm">
                    <p className="font-medium">{review.authorName}</p>
                    <p className="text-xs text-muted-foreground">{review.authorEmail}</p>
                    {review.orderId ? (
                      <Link
                        href={`/admin/orders/${review.orderId}`}
                        className="mt-1 inline-flex items-center gap-1 text-xs font-medium text-success hover:underline"
                      >
                        <BadgeCheck className="h-3.5 w-3.5" aria-hidden />
                        {tr("verified")}
                      </Link>
                    ) : null}
                  </TableCell>
                  <TableCell className="text-xs text-muted-foreground">
                    {formatDateTime(review.createdAt)}
                  </TableCell>
                  <TableCell className="text-right">
                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={() => setToDelete(review)}
                      aria-label={t("deleteNamed", { name: review.authorName })}
                    >
                      <Trash2 className="h-4 w-4 text-destructive" />
                    </Button>
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>

      {data ? (
        <AdminPagination page={data.page} totalPages={data.totalPages} total={data.total} onPageChange={setPage} />
      ) : null}

      <AlertDialog open={toDelete !== null} onOpenChange={(open) => !open && setToDelete(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{t("deleteTitle")}</AlertDialogTitle>
            <AlertDialogDescription>
              {t("deleteDescription", {
                name: toDelete?.authorName ?? "",
                product: toDelete?.productName ?? "",
              })}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{tc("cancel")}</AlertDialogCancel>
            <AlertDialogAction
              onClick={(e) => {
                e.preventDefault();
                void confirmDelete();
              }}
              disabled={remove.isPending}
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
