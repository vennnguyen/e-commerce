"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { Banknote, Landmark, Loader2, MapPin, Plus } from "lucide-react";
import { toast } from "sonner";
import { AddressForm } from "@/components/address/address-form";
import { ProductImage } from "@/components/product/product-image";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
import { useCart } from "@/hooks/use-cart";
import { useProductNames } from "@/hooks/use-i18n";
import { useCheckout } from "@/hooks/use-orders";
import { useCreatePayment } from "@/hooks/use-payments";
import { useAddresses, useCreateAddress } from "@/hooks/use-profile";
import { useAuthSession } from "@/hooks/user-auth";
import { getApiErrorMessage, mutationErrorToast, toastApiError } from "@/lib/api/api-error";
import { formatAddress, formatVnd } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { PaymentMethod } from "@/types/api.type";

const NOTE_MAX = 1000;

export function CheckoutView() {
  const t = useTranslations("checkout");
  const router = useRouter();
  const { data: session, isLoading: sessionLoading } = useAuthSession();
  const registered = Boolean(session?.isAuthenticated && !session.isGuest);
  const cart = useCart();
  const nameOf = useProductNames((cart.data?.items ?? []).map((item) => item.productId));
  const addresses = useAddresses();
  const createAddress = useCreateAddress();
  const checkout = useCheckout();
  const createPayment = useCreatePayment();

  const [addressId, setAddressId] = useState<string | null>(null);
  const [note, setNote] = useState("");
  const [method, setMethod] = useState<PaymentMethod>("cod");
  const [adding, setAdding] = useState(false);
  const [placing, setPlacing] = useState(false);

  // Checkout needs an account: guests sign in first and come back here.
  useEffect(() => {
    if (!sessionLoading && !registered) {
      router.replace(`/auth/signin?redirect=${encodeURIComponent("/checkout")}`);
    }
  }, [sessionLoading, registered, router]);

  const list = addresses.data ?? [];
  const selectedId =
    addressId && list.some((a) => a.id === addressId)
      ? addressId
      : (list.find((a) => a.isDefault) ?? list[0])?.id ?? null;

  if (sessionLoading || !registered || cart.isLoading || addresses.isLoading) {
    return (
      <div className="grid gap-8 lg:grid-cols-[1fr_380px]">
        <Skeleton className="h-96 rounded-2xl" />
        <Skeleton className="h-96 rounded-2xl" />
      </div>
    );
  }

  // Placing empties the cart: keep this screen until we navigate away.
  if (placing) {
    return (
      <div className="flex flex-col items-center gap-3 rounded-2xl border border-border p-12 text-center">
        <Loader2 className="h-8 w-8 animate-spin text-primary" aria-hidden />
        <p className="text-muted-foreground">{t("placing")}</p>
      </div>
    );
  }

  const data = cart.data;
  if (!data || data.items.length === 0) {
    return (
      <div className="flex flex-col items-center gap-4 rounded-2xl border border-dashed border-border p-12 text-center">
        <p className="text-muted-foreground">{t("emptyCart")}</p>
        <Button asChild>
          <Link href="/product/catalog">{t("continueShopping")}</Link>
        </Button>
      </div>
    );
  }

  if (data.hasUnavailableItems) {
    return (
      <div className="flex flex-col items-center gap-4 rounded-2xl border border-destructive/40 bg-destructive/5 p-12 text-center">
        <p>{t("fixCart")}</p>
        <Button asChild variant="outline">
          <Link href="/cart">{t("backToCart")}</Link>
        </Button>
      </div>
    );
  }

  const placeOrder = async () => {
    if (!selectedId) {
      toast.error(t("needAddress"));
      return;
    }
    setPlacing(true);
    let orderId: string;
    try {
      const order = await checkout.mutateAsync({
        addressId: selectedId,
        customerNote: note.trim() || null,
      });
      orderId = order.id;
    } catch (error) {
      toastApiError(error, t("placeError"));
      setPlacing(false);
      return;
    }

    // The order exists from here on: a failed payment step is retried on its page.
    try {
      const payment = await createPayment.mutateAsync({ orderId, paymentMethod: method });
      if (method === "bank_transfer" && payment.checkoutUrl) {
        window.location.assign(payment.checkoutUrl);
        return;
      }
      router.push(`/orders/${orderId}?placed=1`);
    } catch (error) {
      toast.error(t("paymentStepFailed", { reason: getApiErrorMessage(error, "") }));
      router.push(`/orders/${orderId}`);
    }
  };

  return (
    <div className="grid items-start gap-8 lg:grid-cols-[1fr_380px]">
      <div className="flex flex-col gap-6">
        <section className="rounded-2xl border border-border bg-card p-5">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="flex items-center gap-2 font-display text-lg font-bold">
              <MapPin className="h-5 w-5 text-primary" aria-hidden />
              {t("shippingAddress")}
            </h2>
            <Button type="button" variant="outline" size="sm" onClick={() => setAdding(true)}>
              <Plus className="h-4 w-4" />
              {t("addAddress")}
            </Button>
          </div>

          {list.length === 0 ? (
            <p className="text-sm text-muted-foreground">{t("noAddress")}</p>
          ) : (
            <div role="radiogroup" aria-label={t("shippingAddress")} className="flex flex-col gap-3">
              {list.map((address) => (
                <button
                  key={address.id}
                  type="button"
                  role="radio"
                  aria-checked={selectedId === address.id}
                  onClick={() => setAddressId(address.id)}
                  className={cn(
                    "flex flex-col gap-1 rounded-xl border-2 p-4 text-left transition-colors",
                    selectedId === address.id
                      ? "border-primary bg-primary/5"
                      : "border-border hover:border-primary/40",
                  )}
                >
                  <span className="flex items-center gap-2 font-semibold">
                    {address.fullName}
                    <span className="font-normal text-muted-foreground">· {address.phone}</span>
                    {address.isDefault && (
                      <span className="rounded-full bg-primary/10 px-2 py-0.5 text-xs font-medium text-primary">
                        {t("default")}
                      </span>
                    )}
                  </span>
                  <span className="text-sm text-muted-foreground">{formatAddress(address)}</span>
                </button>
              ))}
            </div>
          )}
        </section>

        <section className="rounded-2xl border border-border bg-card p-5">
          <h2 className="mb-4 font-display text-lg font-bold">{t("paymentMethod")}</h2>
          <div role="radiogroup" aria-label={t("paymentMethod")} className="grid gap-3 sm:grid-cols-2">
            {(
              [
                ["cod", Banknote, t("cod"), t("codDesc")],
                ["bank_transfer", Landmark, t("bankTransfer"), t("bankTransferDesc")],
              ] as const
            ).map(([value, Icon, label, desc]) => (
              <button
                key={value}
                type="button"
                role="radio"
                aria-checked={method === value}
                onClick={() => setMethod(value)}
                className={cn(
                  "flex gap-3 rounded-xl border-2 p-4 text-left transition-colors",
                  method === value
                    ? "border-primary bg-primary/5"
                    : "border-border hover:border-primary/40",
                )}
              >
                <Icon className="mt-0.5 h-5 w-5 shrink-0 text-primary" aria-hidden />
                <span>
                  <span className="block font-semibold">{label}</span>
                  <span className="text-sm text-muted-foreground">{desc}</span>
                </span>
              </button>
            ))}
          </div>
        </section>

        <section className="rounded-2xl border border-border bg-card p-5">
          <label htmlFor="checkout-note" className="mb-2 block font-display text-lg font-bold">
            {t("note")}
          </label>
          <Textarea
            id="checkout-note"
            value={note}
            maxLength={NOTE_MAX}
            onChange={(event) => setNote(event.target.value)}
            placeholder={t("notePlaceholder")}
            rows={3}
          />
        </section>
      </div>

      <aside className="flex flex-col gap-4 rounded-2xl border border-border bg-card p-5 lg:sticky lg:top-24">
        <h2 className="font-display text-lg font-bold">{t("summary")}</h2>
        <ul className="flex flex-col gap-3">
          {data.items.map((item) => (
            <li key={item.id} className="flex gap-3">
              <div className="relative h-14 w-14 shrink-0 overflow-hidden rounded-lg border border-border bg-white">
                <ProductImage src={item.imageUrl} alt="" sizes="56px" className="p-1" />
              </div>
              <div className="min-w-0 flex-1 text-sm">
                <p className="line-clamp-1 font-medium">{nameOf(item.productId, item.name)}</p>
                {item.options.length > 0 && (
                  <p className="text-xs text-muted-foreground">
                    {item.options.map((o) => o.value).join(" · ")}
                  </p>
                )}
                <p className="text-xs text-muted-foreground">× {item.quantity}</p>
              </div>
              <span className="text-sm font-semibold">{formatVnd(item.lineTotal)}</span>
            </li>
          ))}
        </ul>

        <dl className="flex flex-col gap-2 border-t border-border pt-4 text-sm">
          <div className="flex justify-between">
            <dt className="text-muted-foreground">{t("subtotal")}</dt>
            <dd>{formatVnd(data.subtotal)}</dd>
          </div>
          {data.discountAmount > 0 && (
            <div className="flex justify-between text-success">
              <dt>
                {t("discount")} {data.coupon && `(${data.coupon.code})`}
              </dt>
              <dd>-{formatVnd(data.discountAmount)}</dd>
            </div>
          )}
          <div className="flex justify-between">
            <dt className="text-muted-foreground">{t("shippingFee")}</dt>
            <dd>{data.shippingFee > 0 ? formatVnd(data.shippingFee) : t("free")}</dd>
          </div>
          <div className="mt-2 flex justify-between border-t border-border pt-3 text-base font-bold">
            <dt>{t("total")}</dt>
            <dd className="text-primary">{formatVnd(data.total)}</dd>
          </div>
        </dl>

        <Button
          type="button"
          size="lg"
          disabled={placing || !selectedId}
          onClick={() => void placeOrder()}
        >
          {placing && <Loader2 className="h-4 w-4 animate-spin" />}
          {method === "bank_transfer" ? t("placeAndPay") : t("placeOrder")}
        </Button>
        <p className="text-center text-xs text-muted-foreground">
          {method === "bank_transfer" ? t("bankTransferHint") : t("codHint")}
        </p>
        <Link href="/cart" className="text-center text-sm text-muted-foreground hover:text-primary">
          {t("backToCart")}
        </Link>
      </aside>

      <Dialog open={adding} onOpenChange={setAdding}>
        <DialogContent className="sm:max-w-xl">
          <DialogHeader>
            <DialogTitle>{t("addAddress")}</DialogTitle>
          </DialogHeader>
          <AddressForm
            submitting={createAddress.isPending}
            showDefaultToggle={list.length > 0}
            onCancel={() => setAdding(false)}
            onSubmit={(values) =>
              createAddress.mutate(values, {
                onSuccess: (address) => {
                  setAddressId(address.id);
                  setAdding(false);
                  toast.success(t("addressAdded"));
                },
                onError: mutationErrorToast(t("addressError")),
              })
            }
          />
        </DialogContent>
      </Dialog>
    </div>
  );
}
