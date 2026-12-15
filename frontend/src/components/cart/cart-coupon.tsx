"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { Loader2, TicketPercent, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useApplyCartCoupon, useRemoveCartCoupon } from "@/hooks/use-cart";
import { mutationErrorToast } from "@/lib/api/api-error";
import { cn } from "@/lib/utils";
import type { CartCoupon as CartCouponView } from "@/types/api.type";

export function CartCoupon({ coupon }: { coupon: CartCouponView | null }) {
  const t = useTranslations("shopcart");
  const [code, setCode] = useState("");
  const apply = useApplyCartCoupon();
  const remove = useRemoveCartCoupon();

  if (coupon) {
    return (
      <div
        className={cn(
          "flex items-start justify-between gap-3 rounded-xl border p-3",
          coupon.valid
            ? "border-success/40 bg-success/5"
            : "border-destructive/40 bg-destructive/5",
        )}
      >
        <div className="flex min-w-0 gap-2">
          <TicketPercent
            className={cn(
              "mt-0.5 h-4 w-4 shrink-0",
              coupon.valid ? "text-success" : "text-destructive",
            )}
          />
          <div className="min-w-0">
            <p className="font-mono text-sm font-bold">{coupon.code}</p>
            <p className="text-xs text-muted-foreground">
              {coupon.valid ? t("couponApplied") : coupon.message}
            </p>
          </div>
        </div>
        <Button
          type="button"
          variant="ghost"
          size="icon"
          className="h-7 w-7"
          aria-label={t("removeCoupon")}
          disabled={remove.isPending}
          onClick={() =>
            remove.mutate(undefined, {
              onSuccess: () => toast.success(t("couponRemoved")),
              onError: mutationErrorToast(t("couponError")),
            })
          }
        >
          {remove.isPending ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <X className="h-4 w-4" />
          )}
        </Button>
      </div>
    );
  }

  return (
    <form
      className="flex gap-2"
      onSubmit={(event) => {
        event.preventDefault();
        const value = code.trim();
        if (!value) return;
        apply.mutate(value, {
          onSuccess: () => {
            setCode("");
            toast.success(t("couponAppliedToast"));
          },
          onError: mutationErrorToast(t("couponError")),
        });
      }}
    >
      <Input
        value={code}
        onChange={(event) => setCode(event.target.value.toUpperCase())}
        placeholder={t("couponPlaceholder")}
        aria-label={t("couponTitle")}
        maxLength={50}
        className="font-mono placeholder:font-sans"
      />
      <Button
        type="submit"
        variant="outline"
        disabled={apply.isPending || !code.trim()}
      >
        {apply.isPending && <Loader2 className="h-4 w-4 animate-spin" />}
        {t("applyCoupon")}
      </Button>
    </form>
  );
}
