"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { Loader2, Minus, Plus, ShoppingCart } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { useAddCartItem } from "@/hooks/use-cart";
import { useRequireSession } from "@/hooks/use-ensure-anonymous-session";
import { toastApiError } from "@/lib/api/api-error";
import { discountPercent, formatVnd } from "@/lib/format";
import {
  findVariant,
  initialSelection,
  isValueAvailable,
  selectValue,
  variantUnitPrice,
} from "@/lib/product-variants";
import { cn } from "@/lib/utils";
import type { ProductOption, ProductVariant } from "@/types/api.type";

const MAX_QUANTITY = 99;

export function ProductPurchasePanel({
  productId,
  isActive,
  price,
  compareAtPrice,
  stockQuantity,
  options,
  variants,
}: {
  productId: string;
  isActive: boolean;
  price: number;
  compareAtPrice: number | null;
  stockQuantity: number;
  options: ProductOption[];
  /** Active variants only; empty for a product without variants. */
  variants: ProductVariant[];
}) {
  const t = useTranslations("productDetail");
  const router = useRouter();
  const requireSession = useRequireSession();
  const addItem = useAddCartItem();
  const [pendingAction, setPendingAction] = useState<"add" | "buy" | null>(null);

  const hasVariants = variants.length > 0;
  const [selection, setSelection] = useState(() => initialSelection(variants));
  const [quantity, setQuantity] = useState(1);

  const variant = hasVariants ? findVariant(variants, options, selection) : null;
  const unitPrice = variant ? variantUnitPrice(price, options, variant) : price;
  // Same fallback as the cart: a variant without its own list price uses the product's.
  const listPrice = variant?.compareAtPrice ?? compareAtPrice;
  const percent = discountPercent(unitPrice, listPrice);
  const stock = hasVariants ? (variant?.stockQuantity ?? 0) : stockQuantity;
  const maxQuantity = Math.max(1, Math.min(MAX_QUANTITY, stock));
  const qty = Math.min(quantity, maxQuantity);

  const unavailableReason = !isActive
    ? t("unavailable")
    : hasVariants && !variant
      ? t("selectVariant")
      : stock <= 0
        ? t("outOfStock")
        : null;

  const submit = async (action: "add" | "buy") => {
    if (unavailableReason) return;
    setPendingAction(action);
    try {
      await requireSession();
      await addItem.mutateAsync({
        productId,
        variantId: variant?.id,
        quantity: qty,
      });
      if (action === "buy") {
        router.push("/cart");
        return;
      }
      toast.success(t("toastAdded"), {
        action: { label: t("viewCart"), onClick: () => router.push("/cart") },
      });
    } catch (error) {
      toastApiError(error, t("toastAddError"));
    } finally {
      setPendingAction(null);
    }
  };

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-baseline gap-3">
        <span className="font-display text-3xl font-bold text-primary">
          {formatVnd(unitPrice)}
        </span>
        {percent && (
          <>
            <span className="text-lg text-muted-foreground line-through">
              {formatVnd(listPrice)}
            </span>
            <span className="rounded-full bg-destructive px-2 py-0.5 text-sm font-bold text-white">
              -{percent}%
            </span>
          </>
        )}
      </div>

      {hasVariants &&
        options.map((option) => (
          <fieldset key={option.id} className="flex flex-col gap-2">
            <legend className="mb-2 text-sm font-semibold text-foreground">
              {option.name}
            </legend>
            <div className="flex flex-wrap gap-2">
              {(option.values ?? []).map((value) => {
                const selected = selection[option.id] === value.id;
                const available = isValueAvailable(
                  variants,
                  selection,
                  option.id,
                  value.id,
                );
                return (
                  <button
                    key={value.id}
                    type="button"
                    aria-pressed={selected}
                    onClick={() =>
                      setSelection((current) =>
                        selectValue(variants, current, option.id, value.id),
                      )
                    }
                    className={cn(
                      "rounded-xl border-2 px-4 py-2 text-sm font-medium transition-colors",
                      selected
                        ? "border-primary bg-primary/5 text-primary"
                        : "border-border hover:border-primary/50",
                      !available && "text-muted-foreground line-through",
                    )}
                  >
                    {value.label || value.value}
                  </button>
                );
              })}
            </div>
          </fieldset>
        ))}

      <div className="flex flex-col gap-2">
        <span className="text-sm font-semibold text-foreground">
          {t("quantity")}
        </span>
        <div className="flex items-center gap-4">
          <div className="flex items-center rounded-xl border border-border">
            <Button
              type="button"
              variant="ghost"
              size="icon"
              aria-label={t("decrease")}
              disabled={qty <= 1}
              onClick={() => setQuantity(Math.max(1, qty - 1))}
            >
              <Minus className="h-4 w-4" />
            </Button>
            <span className="w-10 text-center font-semibold" aria-live="polite">
              {qty}
            </span>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              aria-label={t("increase")}
              disabled={qty >= maxQuantity}
              onClick={() => setQuantity(Math.min(maxQuantity, qty + 1))}
            >
              <Plus className="h-4 w-4" />
            </Button>
          </div>
          <span className="text-sm text-muted-foreground">
            {unavailableReason ?? t("stockLeft", { count: stock })}
          </span>
        </div>
      </div>

      <div className="flex flex-col gap-3 sm:flex-row">
        <Button
          type="button"
          size="lg"
          variant="outline"
          className="sm:flex-1"
          disabled={Boolean(unavailableReason) || pendingAction !== null}
          onClick={() => void submit("add")}
        >
          {pendingAction === "add" ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <ShoppingCart className="h-4 w-4" />
          )}
          {pendingAction === "add" ? t("adding") : t("addToCart")}
        </Button>
        <Button
          type="button"
          size="lg"
          className="sm:flex-1"
          disabled={Boolean(unavailableReason) || pendingAction !== null}
          onClick={() => void submit("buy")}
        >
          {pendingAction === "buy" && <Loader2 className="h-4 w-4 animate-spin" />}
          {t("buyNow")}
        </Button>
      </div>
    </div>
  );
}
