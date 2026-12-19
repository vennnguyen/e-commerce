"use client";

import { useState } from "react";
import { useForm, useWatch } from "react-hook-form";
import { useTranslations } from "next-intl";
import { Loader2, Star } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { useCreateReview, useUpdateReview } from "@/hooks/use-reviews";
import { toastApiError } from "@/lib/api/api-error";
import { cn } from "@/lib/utils";
import type { Review } from "@/types/api.type";

/** Same limit as the backend's CreateReviewDto. */
const MAX_COMMENT = 2000;
const STARS = [1, 2, 3, 4, 5] as const;

type FormValues = { rating: string; comment: string };

export function ReviewForm({
  productId,
  review,
  onDone,
}: {
  productId: string;
  /** The review being edited; absent for a new one. */
  review?: Review;
  /** Also called by the cancel button, which only an edit has. */
  onDone?: () => void;
}) {
  const t = useTranslations("reviews");
  const create = useCreateReview();
  const update = useUpdateReview();
  const [hovered, setHovered] = useState(0);
  const {
    register,
    control,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<FormValues>({
    defaultValues: {
      rating: review ? String(review.rating) : "",
      comment: review?.comment ?? "",
    },
  });
  const rating = Number(useWatch({ control, name: "rating" }));
  const comment = useWatch({ control, name: "comment" });
  const shown = hovered || rating;

  const onSubmit = handleSubmit(async (values) => {
    const input = {
      rating: Number(values.rating),
      comment: values.comment.trim(),
    };
    try {
      if (review) {
        await update.mutateAsync({ id: review.id, input });
      } else {
        await create.mutateAsync({
          productId,
          rating: input.rating,
          comment: input.comment || undefined,
        });
      }
      toast.success(review ? t("updated") : t("created"));
      onDone?.();
    } catch (error) {
      toastApiError(error, t("saveError"));
    }
  });

  return (
    <form
      onSubmit={(event) => void onSubmit(event)}
      className="flex flex-col gap-4 rounded-2xl border border-border bg-card p-5"
      noValidate
    >
      <fieldset
        aria-describedby={errors.rating ? "review-rating-error" : undefined}
      >
        <legend className="mb-2 text-sm font-semibold">
          {review ? t("editTitle") : t("writeTitle")}
        </legend>
        <div className="flex flex-wrap items-center gap-x-3">
          <div className="flex" onMouseLeave={() => setHovered(0)}>
            {STARS.map((value) => (
              <label
                key={value}
                onMouseEnter={() => setHovered(value)}
                className="relative cursor-pointer rounded-md p-1 has-focus-visible:ring-2 has-focus-visible:ring-ring"
              >
                <input
                  type="radio"
                  value={String(value)}
                  className="sr-only"
                  {...register("rating", { required: t("ratingRequired") })}
                />
                <span className="sr-only">
                  {t("starLabel", { count: value })}
                </span>
                <Star
                  aria-hidden
                  className={cn(
                    "h-7 w-7 transition-colors",
                    value <= shown
                      ? "fill-amber-400 text-amber-400"
                      : "fill-muted text-muted-foreground/40",
                  )}
                />
              </label>
            ))}
          </div>
          {shown > 0 && (
            <span className="text-sm text-muted-foreground" aria-hidden>
              {t(`ratingWords.${shown as (typeof STARS)[number]}`)}
            </span>
          )}
        </div>
        {errors.rating && (
          <p
            id="review-rating-error"
            role="alert"
            className="mt-1 text-sm text-destructive"
          >
            {errors.rating.message}
          </p>
        )}
      </fieldset>

      <div className="flex flex-col gap-2">
        <Label htmlFor="review-comment">{t("comment")}</Label>
        <Textarea
          id="review-comment"
          maxLength={MAX_COMMENT}
          placeholder={t("commentPlaceholder")}
          className="min-h-24"
          {...register("comment")}
        />
        <p className="text-right text-xs text-muted-foreground">
          {comment.length}/{MAX_COMMENT}
        </p>
      </div>

      <div className="flex justify-end gap-2">
        {review && (
          <Button
            type="button"
            variant="outline"
            onClick={onDone}
            disabled={isSubmitting}
          >
            {t("cancel")}
          </Button>
        )}
        <Button type="submit" disabled={isSubmitting}>
          {isSubmitting && <Loader2 className="h-4 w-4 animate-spin" />}
          {review ? t("save") : t("submit")}
        </Button>
      </div>
    </form>
  );
}
