"use client";

import Link from "next/link";
import { useTranslations } from "next-intl";
import { AlertTriangle, ShoppingBag } from "lucide-react";
import { CartCoupon } from "@/components/cart/cart-coupon";
import { CartLine } from "@/components/cart/cart-line";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { useCart } from "@/hooks/use-cart";
import { useProductNames } from "@/hooks/use-i18n";
import { useAuthSession } from "@/hooks/user-auth";
import { formatVnd } from "@/lib/format";

export function CartView() {
  const t = useTranslations("shopcart");
  const { data: session, isLoading: sessionLoading } = useAuthSession();
  const { data: cart, isLoading, isError, refetch } = useCart();
  const nameOf = useProductNames((cart?.items ?? []).map((item) => item.productId));

  if (sessionLoading || (session?.isAuthenticated && isLoading)) {
    return (
      <div className="grid gap-8 lg:grid-cols-[1fr_360px]">
        <Skeleton className="h-64 rounded-2xl" />
        <Skeleton className="h-64 rounded-2xl" />
      </div>
    );
  }

  if (isError) {
    return (
      <div className="flex flex-col items-center gap-4 rounded-2xl border border-border p-12 text-center">
        <p className="text-muted-foreground">{t("loadError")}</p>
        <Button variant="outline" onClick={() => void refetch()}>
          {t("retry")}
        </Button>
      </div>
    );
  }

  // No session yet means nothing was ever added: the cart is empty.
  if (!cart || cart.items.length === 0) {
    return (
      <div className="flex flex-col items-center gap-4 rounded-2xl border border-dashed border-border p-12 text-center">
        <ShoppingBag className="h-12 w-12 text-muted-foreground" aria-hidden />
        <div>
          <p className="text-lg font-semibold">{t("empty")}</p>
          <p className="text-sm text-muted-foreground">{t("emptyDesc")}</p>
        </div>
        <Button asChild>
          <Link href="/product/catalog">{t("continueShopping")}</Link>
        </Button>
      </div>
    );
  }

  const isGuest = Boolean(session?.isGuest);

  return (
    <div className="grid items-start gap-8 lg:grid-cols-[1fr_360px]">
      <section className="rounded-2xl border border-border bg-card px-5">
        <ul className="divide-y divide-border">
          {cart.items.map((item) => (
            <CartLine key={item.id} item={item} name={nameOf(item.productId, item.name)} />
          ))}
        </ul>
      </section>

      <aside className="flex flex-col gap-4 rounded-2xl border border-border bg-card p-5 lg:sticky lg:top-24">
        <h2 className="font-display text-lg font-bold">{t("summary")}</h2>

        <CartCoupon coupon={cart.coupon} />

        <dl className="flex flex-col gap-2 text-sm">
          <div className="flex justify-between">
            <dt className="text-muted-foreground">
              {t("subtotalLabel", { count: cart.totalQuantity })}
            </dt>
            <dd>{formatVnd(cart.subtotal)}</dd>
          </div>
          {cart.discountAmount > 0 && (
            <div className="flex justify-between text-success">
              <dt>{t("discount")}</dt>
              <dd>-{formatVnd(cart.discountAmount)}</dd>
            </div>
          )}
          <div className="flex justify-between">
            <dt className="text-muted-foreground">{t("shippingFee")}</dt>
            <dd>
              {cart.shippingFee > 0 ? formatVnd(cart.shippingFee) : t("shippingFree")}
            </dd>
          </div>
          <div className="mt-2 flex justify-between border-t border-border pt-3 text-base font-bold">
            <dt>{t("total")}</dt>
            <dd className="text-primary">{formatVnd(cart.total)}</dd>
          </div>
        </dl>

        {cart.hasUnavailableItems && (
          <p className="flex gap-2 rounded-xl bg-destructive/10 p-3 text-sm text-destructive">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
            {t("fixItemsHint")}
          </p>
        )}

        {isGuest ? (
          <>
            <p className="text-sm text-muted-foreground">{t("guestCheckoutHint")}</p>
            <Button asChild size="lg">
              <Link href={`/auth/signin?redirect=${encodeURIComponent("/checkout")}`}>
                {t("signInToCheckout")}
              </Link>
            </Button>
          </>
        ) : cart.hasUnavailableItems ? (
          <Button size="lg" disabled>
            {t("proceedCheckout")}
          </Button>
        ) : (
          <Button asChild size="lg">
            <Link href="/checkout">{t("proceedCheckout")}</Link>
          </Button>
        )}

        <Link
          href="/product/catalog"
          className="text-center text-sm text-muted-foreground hover:text-primary"
        >
          {t("continueShopping")}
        </Link>
      </aside>
    </div>
  );
}
