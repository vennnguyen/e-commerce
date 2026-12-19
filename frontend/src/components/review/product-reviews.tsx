"use client";

import { useState } from "react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import {
  BadgeCheck,
  ChevronLeft,
  ChevronRight,
  Loader2,
  Pencil,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";
import { RatingStars } from "@/components/review/rating-stars";
import { ReviewForm } from "@/components/review/review-form";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { useDeleteReview, useProductReviews } from "@/hooks/use-reviews";
import { useCurrentUser } from "@/hooks/user-auth";
import { mutationErrorToast } from "@/lib/api/api-error";
import { formatDate } from "@/lib/format";
import type {
  ProductReviews as ProductReviewsData,
  Review,
} from "@/types/api.type";

const STARS = [5, 4, 3, 2, 1] as const;

export function ProductReviews({
  productId,
  firstPage,
  canReview,
}: {
  productId: string;
  /** Rendered on the server, so search engines and guests get it at once. */
  firstPage: ProductReviewsData;
  /** False for a hidden product: the backend takes no reviews for it. */
  canReview: boolean;
}) {
  const t = useTranslations("reviews");
  const [page, setPage] = useState(1);
  const { data: user, isLoading: userLoading } = useCurrentUser();
  const query = useProductReviews(productId, page, firstPage);
  const data = query.data ?? firstPage;
  const { summary, myReview } = data;
  // The server's copy does not know whether this user already wrote a review.
  const mineLoading =
    userLoading || (Boolean(user) && query.isPlaceholderData && page === 1);

  // Deleting the last review of the last page leaves that page empty.
  if (!query.isPlaceholderData && page > 1 && page > data.totalPages) {
    setPage(Math.max(1, data.totalPages));
  }

  // The user's own review has its own box above the list.
  const others = data.reviews.filter((review) => review.id !== myReview?.id);

  return (
    <section id="reviews" className="mt-12 scroll-mt-24">
      <h2 className="mb-4 font-display text-xl font-bold">
        {t("title", { count: summary.count })}
      </h2>
      <div className="grid items-start gap-8 lg:grid-cols-[320px_1fr]">
        <Summary summary={summary} />

        <div className="flex min-w-0 flex-col gap-6">
          {query.isError ? (
            <div className="flex items-center gap-3 text-sm text-muted-foreground">
              {t("loadError")}
              <Button
                variant="outline"
                size="sm"
                onClick={() => void query.refetch()}
              >
                {t("retry")}
              </Button>
            </div>
          ) : mineLoading ? (
            <Skeleton className="h-24 rounded-2xl" />
          ) : myReview ? (
            <MyReview key={myReview.id} review={myReview} />
          ) : !canReview ? null : user ? (
            <ReviewForm productId={productId} />
          ) : (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-border bg-card p-5">
              <p className="text-sm text-muted-foreground">
                {t("signInToReview")}
              </p>
              <Button asChild size="sm">
                <Link
                  href={`/auth/signin?redirect=${encodeURIComponent(`/product/${productId}#reviews`)}`}
                >
                  {t("signIn")}
                </Link>
              </Button>
            </div>
          )}

          {summary.count === 0 ? (
            <p className="rounded-2xl border border-dashed border-border p-8 text-center text-muted-foreground">
              {t("empty")}
            </p>
          ) : (
            others.length > 0 && (
              <ul
                className="divide-y divide-border"
                aria-busy={query.isFetching}
              >
                {others.map((review) => (
                  <li key={review.id} className="py-5 first:pt-0">
                    <ReviewBody review={review} />
                  </li>
                ))}
              </ul>
            )
          )}

          {data.totalPages > 1 && (
            <nav
              className="flex items-center justify-center gap-3"
              aria-label={t("pagination")}
            >
              <Button
                variant="outline"
                size="icon"
                aria-label={t("prevPage")}
                disabled={page <= 1}
                onClick={() => setPage(page - 1)}
              >
                <ChevronLeft className="h-4 w-4" />
              </Button>
              <span className="text-sm text-muted-foreground">
                {t("pageInfo", { page, total: data.totalPages })}
              </span>
              <Button
                variant="outline"
                size="icon"
                aria-label={t("nextPage")}
                disabled={page >= data.totalPages}
                onClick={() => setPage(page + 1)}
              >
                <ChevronRight className="h-4 w-4" />
              </Button>
            </nav>
          )}
        </div>
      </div>
    </section>
  );
}

function Summary({ summary }: { summary: ProductReviewsData["summary"] }) {
  const t = useTranslations("reviews");
  const average = Number(summary.average);
  return (
    <div className="flex flex-col gap-4 rounded-2xl border border-border bg-card p-5">
      <div className="flex items-center gap-4">
        <span className="font-display text-4xl font-bold">
          {summary.count > 0 ? average.toFixed(1) : "–"}
        </span>
        <div className="flex flex-col gap-1">
          <RatingStars
            value={average}
            label={t("averageLabel", { value: average.toFixed(1) })}
            className="h-5"
          />
          <span className="text-sm text-muted-foreground">
            {t("count", { count: summary.count })}
          </span>
        </div>
      </div>
      <ul className="flex flex-col gap-2">
        {STARS.map((star) => {
          const count = summary.breakdown[star] ?? 0;
          const percent = summary.count > 0 ? (count / summary.count) * 100 : 0;
          return (
            <li key={star} className="flex items-center gap-3 text-sm">
              <span className="w-12 shrink-0 text-muted-foreground">
                {t("starLabel", { count: star })}
              </span>
              <span
                className="h-2 flex-1 overflow-hidden rounded-full bg-muted"
                aria-hidden
              >
                <span
                  className="block h-full rounded-full bg-amber-400"
                  style={{ width: `${percent}%` }}
                />
              </span>
              <span className="w-8 shrink-0 text-right tabular-nums">
                {count}
              </span>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

function MyReview({ review }: { review: Review }) {
  const t = useTranslations("reviews");
  const [editing, setEditing] = useState(false);
  const remove = useDeleteReview();

  if (editing) {
    return (
      <ReviewForm
        productId={review.productId}
        review={review}
        onDone={() => setEditing(false)}
      />
    );
  }

  return (
    <div className="rounded-2xl border border-primary/30 bg-primary/5 p-5">
      <div className="mb-3 flex items-center justify-between gap-2">
        <h3 className="text-sm font-semibold">{t("yourReview")}</h3>
        <div className="flex gap-1">
          <Button variant="ghost" size="sm" onClick={() => setEditing(true)}>
            <Pencil className="h-4 w-4" />
            {t("edit")}
          </Button>
          <AlertDialog>
            <AlertDialogTrigger asChild>
              <Button
                variant="ghost"
                size="sm"
                className="text-destructive hover:text-destructive"
                disabled={remove.isPending}
              >
                {remove.isPending ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Trash2 className="h-4 w-4" />
                )}
                {t("delete")}
              </Button>
            </AlertDialogTrigger>
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>{t("deleteTitle")}</AlertDialogTitle>
                <AlertDialogDescription>{t("deleteDesc")}</AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel>{t("cancel")}</AlertDialogCancel>
                <AlertDialogAction
                  // mutateAsync: this box unmounts once the review is gone, and
                  // callbacks given to mutate() would then be dropped.
                  onClick={() =>
                    void remove
                      .mutateAsync(review.id)
                      .then(() => toast.success(t("deleted")))
                      .catch(mutationErrorToast(t("deleteError")))
                  }
                >
                  {t("delete")}
                </AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
        </div>
      </div>
      <ReviewBody review={review} />
    </div>
  );
}

function ReviewBody({ review }: { review: Review }) {
  const t = useTranslations("reviews");
  return (
    <article className="flex flex-col gap-2">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
        <span className="font-semibold">{review.authorName}</span>
        {review.isVerified && (
          <span className="flex items-center gap-1 text-xs font-medium text-success">
            <BadgeCheck className="h-4 w-4" aria-hidden />
            {t("verified")}
          </span>
        )}
        <time
          dateTime={review.createdAt}
          className="text-xs text-muted-foreground"
        >
          {formatDate(review.createdAt)}
        </time>
      </div>
      <RatingStars
        value={review.rating}
        label={t("averageLabel", { value: review.rating })}
      />
      {review.comment && (
        <p className="whitespace-pre-line wrap-anywhere text-sm leading-6">
          {review.comment}
        </p>
      )}
    </article>
  );
}
