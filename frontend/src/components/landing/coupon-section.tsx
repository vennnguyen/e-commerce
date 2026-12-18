import Link from "next/link";
import { getLocale, getTranslations } from "next-intl/server";
import { ArrowRight } from "lucide-react";
import { CopyCodeButton } from "@/components/landing/copy-code-button";
import { SectionHeading } from "@/components/landing/section-heading";
import { formatVnd } from "@/lib/format";
import { couponFigure } from "@/lib/landing";
import { SITE_NAME } from "@/lib/site";
import { cn } from "@/lib/utils";
import type { Coupon } from "@/types/api.type";

const FIGURE_COLORS = ["text-primary", "text-orange-500", "text-teal-500"];

/** Active coupons as tear-off tickets. Hidden when there are none. */
export async function CouponSection({ coupons }: { coupons: Coupon[] }) {
  if (coupons.length === 0) return null;
  const [t, locale] = await Promise.all([
    getTranslations("home.coupons"),
    getLocale(),
  ]);
  const date = new Intl.DateTimeFormat(locale, {
    dateStyle: "short",
    timeZone: "Asia/Ho_Chi_Minh",
  });

  return (
    <section
      aria-labelledby="coupons-title"
      className="border-t border-border bg-muted/30 py-16 lg:py-24"
    >
      <div className="container mx-auto px-4 lg:px-8">
        <div className="reveal mb-10 flex flex-col justify-between gap-6 sm:flex-row sm:items-end">
          <SectionHeading
            id="coupons-title"
            kicker={t("kicker")}
            title={t("title")}
            subtitle={t("subtitle")}
          />
          <Link
            href="/product/catalog"
            className="inline-flex shrink-0 items-center gap-1.5 self-start rounded-full border border-border bg-background px-4 py-2 text-sm font-medium shadow-sm transition-colors hover:border-primary hover:text-primary sm:self-auto"
          >
            {t("shopNow")}
            <ArrowRight className="h-4 w-4" aria-hidden />
          </Link>
        </div>

        <ul className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
          {coupons.map((coupon, index) => {
            const percent = coupon.discountType === "percentage";
            return (
              <li
                key={coupon.id}
                className="reveal flex overflow-hidden rounded-2xl bg-background shadow-sm ring-1 ring-border/60"
              >
                <div className="flex w-32 shrink-0 flex-col items-center justify-center bg-muted/50 px-2 py-6 text-center sm:w-36">
                  <span
                    className={cn(
                      "font-display text-4xl font-bold leading-none tracking-tight",
                      FIGURE_COLORS[index % FIGURE_COLORS.length],
                    )}
                  >
                    {couponFigure(coupon, t("millionSuffix"))}
                  </span>
                  <span className="mt-2 text-xs font-semibold tracking-wider text-muted-foreground">
                    {percent ? t("percentOff") : t("amountOff")}
                  </span>
                </div>

                <div className="relative flex min-w-0 flex-1 flex-col border-l-2 border-dashed border-border p-5">
                  <span aria-hidden className="ticket-notch -top-2" />
                  <span aria-hidden className="ticket-notch -bottom-2" />
                  <div className="mb-3 flex items-start justify-between gap-3">
                    <p className="font-['Times_New_Roman',Times,serif] text-lg font-bold lining-nums tracking-[0.15em] text-foreground">
                      {coupon.code}
                    </p>
                    <CopyCodeButton
                      code={coupon.code}
                      label={t("copy", { code: coupon.code })}
                      copiedMessage={t("copied", { code: coupon.code })}
                      failedMessage={t("copyFailed")}
                    />
                  </div>
                  {coupon.description && (
                    <p className="mb-3 text-sm leading-relaxed text-muted-foreground">
                      {coupon.description}
                    </p>
                  )}
                  <div className="mt-auto space-y-0.5 text-xs text-muted-foreground">
                    <p>
                      {coupon.minOrderAmount > 0
                        ? t("minOrder", { amount: formatVnd(coupon.minOrderAmount) })
                        : t("anyOrder")}
                    </p>
                    {percent && coupon.maxDiscountAmount && (
                      <p>
                        {t("maxDiscount", {
                          amount: formatVnd(coupon.maxDiscountAmount),
                        })}
                      </p>
                    )}
                    <p>
                      {t("validUntil", {
                        date: date.format(new Date(coupon.validUntil)),
                      })}
                    </p>
                  </div>
                </div>
              </li>
            );
          })}
        </ul>

        <p className="mt-8 text-center text-sm text-muted-foreground">
          {t("hint", { brand: SITE_NAME })}
        </p>
      </div>
    </section>
  );
}
