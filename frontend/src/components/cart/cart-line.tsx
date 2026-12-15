"use client";

import Link from "next/link";
import { useTranslations } from "next-intl";
import { Loader2, Minus, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { ProductImage } from "@/components/product/product-image";
import { Button } from "@/components/ui/button";
import { useRemoveCartItem, useUpdateCartItem } from "@/hooks/use-cart";
import { mutationErrorToast } from "@/lib/api/api-error";
import { formatVnd } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { CartItem } from "@/types/api.type";

const MAX_QUANTITY = 99;

export function CartLine({ item }: { item: CartItem }) {
  const t = useTranslations("shopcart");
  const update = useUpdateCartItem();
  const remove = useRemoveCartItem();
  const busy = update.isPending || remove.isPending;

  const sellable = item.status === "available" || item.status === "insufficient_stock";
  const maxQuantity = Math.max(1, Math.min(MAX_QUANTITY, item.stockQuantity));

  const setQuantity = (quantity: number) =>
    update.mutate(
      { itemId: item.id, quantity },
      { onError: mutationErrorToast(t("updateError")) },
    );

  const onRemove = () =>
    remove.mutate(item.id, {
      onSuccess: () => toast.success(t("removed", { name: item.name })),
      onError: mutationErrorToast(t("updateError")),
    });

  const problem =
    item.status === "insufficient_stock"
      ? t("statusInsufficient", { count: item.stockQuantity })
      : item.status === "out_of_stock"
        ? t("statusOutOfStock")
        : item.status === "unavailable"
          ? t("statusUnavailable")
          : null;

  return (
    <li className="flex gap-4 py-5">
      <Link
        href={`/product/${item.productId}`}
        className="relative h-24 w-24 shrink-0 overflow-hidden rounded-xl border border-border bg-white"
        tabIndex={-1}
        aria-hidden
      >
        <ProductImage src={item.imageUrl} alt="" sizes="96px" className="p-2" />
      </Link>

      <div className="flex min-w-0 flex-1 flex-col gap-2 sm:flex-row sm:justify-between">
        <div className="flex min-w-0 flex-col gap-1">
          <Link
            href={`/product/${item.productId}`}
            className="line-clamp-2 font-semibold text-foreground hover:text-primary"
          >
            {item.name}
          </Link>
          {item.options.length > 0 && (
            <p className="text-sm text-muted-foreground">
              {item.options.map((o) => `${o.name}: ${o.value}`).join(" · ")}
            </p>
          )}
          <p className="text-sm">
            <span className="font-semibold">{formatVnd(item.unitPrice)}</span>
            {item.compareAtPrice != null && item.compareAtPrice > item.unitPrice && (
              <span className="ml-2 text-muted-foreground line-through">
                {formatVnd(item.compareAtPrice)}
              </span>
            )}
          </p>
          {problem && (
            <p className="text-sm font-medium text-destructive" role="status">
              {problem}
            </p>
          )}
        </div>

        <div className="flex items-center justify-between gap-4 sm:flex-col sm:items-end">
          {sellable ? (
            <div
              className={cn(
                "flex items-center rounded-xl border border-border",
                busy && "opacity-60",
              )}
            >
              <Button
                type="button"
                variant="ghost"
                size="icon"
                aria-label={t("decrease")}
                disabled={busy || item.quantity <= 1}
                onClick={() => setQuantity(Math.min(item.quantity - 1, maxQuantity))}
              >
                <Minus className="h-4 w-4" />
              </Button>
              <span className="w-10 text-center font-semibold" aria-live="polite">
                {update.isPending ? (
                  <Loader2 className="mx-auto h-4 w-4 animate-spin" />
                ) : (
                  item.quantity
                )}
              </span>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                aria-label={t("increase")}
                disabled={busy || item.quantity >= maxQuantity}
                onClick={() => setQuantity(item.quantity + 1)}
              >
                <Plus className="h-4 w-4" />
              </Button>
            </div>
          ) : (
            <span className="text-sm text-muted-foreground">
              {t("quantity")} {item.quantity}
            </span>
          )}

          <div className="flex items-center gap-3">
            <span className="font-bold text-primary">
              {item.status === "available" ? formatVnd(item.lineTotal) : "—"}
            </span>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              aria-label={t("remove", { name: item.name })}
              disabled={busy}
              onClick={onRemove}
              className="text-muted-foreground hover:text-destructive"
            >
              <Trash2 className="h-4 w-4" />
            </Button>
          </div>
        </div>
      </div>
    </li>
  );
}
