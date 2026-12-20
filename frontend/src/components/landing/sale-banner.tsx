import Image from "next/image";
import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { ArrowRight } from "lucide-react";

export async function SaleBanner() {
  const t = await getTranslations("home.sale");

  return (
    <section aria-labelledby="sale-title" className="pb-16 lg:pb-24">
      <div className="container mx-auto px-4 lg:px-8">
        <div className="reveal relative overflow-hidden rounded-3xl bg-primary text-primary-foreground">
          <div className="absolute inset-y-0 right-0 hidden w-1/2 md:block">
            <Image
              src="/images/landing/sale-banner.jpg"
              alt={t("imageAlt")}
              fill
              sizes="50vw"
              className="object-cover"
            />
            <div className="absolute inset-0 bg-gradient-to-r from-primary via-primary/40 to-transparent" />
          </div>
          <div className="relative max-w-xl px-8 py-14 sm:px-12 lg:py-20">
            <p className="mb-3 text-xs font-semibold uppercase tracking-[0.2em] text-primary-foreground/80">
              {t("badge")}
            </p>
            <h2
              id="sale-title"
              className="mb-4 text-balance font-display text-4xl font-bold tracking-tight lg:text-5xl"
            >
              {t("title")}
            </h2>
            <p className="mb-8 leading-relaxed text-primary-foreground/85">
              {t("description")}
            </p>
            <Link
              href="/product/catalog"
              className="inline-flex items-center gap-2 rounded-xl bg-white px-5 py-3 text-sm font-semibold text-primary transition-transform hover:scale-105"
            >
              {t("cta")}
              <ArrowRight className="h-4 w-4" aria-hidden />
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}
