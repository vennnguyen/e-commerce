import Image from "next/image";
import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { ArrowRight } from "lucide-react";

/**
 * Two half-and-half banners. On phones the photo turns into a tinted
 * background behind the text, which would not fit beside it.
 */
export async function PromoBanners() {
  const t = await getTranslations("home.promo");

  return (
    <section className="pb-16 lg:pb-24">
      <div className="container mx-auto grid gap-8 px-4 lg:grid-cols-2 lg:px-8">
        <article className="reveal relative flex min-h-[300px] overflow-hidden rounded-2xl bg-neutral-950 text-white shadow-2xl">
          <div className="absolute inset-0 sm:left-auto sm:w-1/2">
            <Image
              src="/images/landing/promo-1.jpg"
              alt={t("flagshipAlt")}
              fill
              sizes="(min-width: 1024px) 25vw, (min-width: 640px) 50vw, 100vw"
              className="object-cover"
            />
            <div className="absolute inset-0 bg-neutral-950/75 sm:bg-transparent sm:bg-gradient-to-r sm:from-neutral-950 sm:via-transparent sm:to-transparent" />
          </div>
          <div className="relative flex w-full flex-col justify-center p-8 sm:w-1/2 lg:p-10">
            <h2 className="mb-3 font-display text-2xl font-bold tracking-tight lg:text-3xl">
              {t("flagshipTitle")}
            </h2>
            <p className="mb-6 text-sm leading-relaxed text-white/70">
              {t("flagshipDesc")}
            </p>
            <Link
              href="/product/catalog?sort=price_desc"
              className="inline-flex w-fit items-center gap-2 rounded-full bg-white px-5 py-2.5 text-xs font-bold uppercase tracking-wider text-neutral-950 transition-transform hover:scale-105"
            >
              {t("flagshipCta")}
              <ArrowRight className="h-4 w-4" aria-hidden />
            </Link>
          </div>
        </article>

        <article className="reveal relative flex min-h-[300px] justify-end overflow-hidden rounded-2xl bg-white shadow-2xl ring-1 ring-border/60">
          <div className="absolute inset-0 sm:right-auto sm:w-1/2">
            <Image
              src="/images/landing/promo-2.jpg"
              alt={t("specialAlt")}
              fill
              sizes="(min-width: 1024px) 25vw, (min-width: 640px) 50vw, 100vw"
              className="object-cover"
            />
            <div className="absolute inset-0 bg-white/80 sm:bg-transparent sm:bg-gradient-to-l sm:from-white sm:via-transparent sm:to-transparent" />
          </div>
          <div className="relative flex w-full flex-col justify-center p-8 sm:w-1/2 lg:p-10">
            <h2 className="mb-3 font-display text-2xl font-bold tracking-tight text-indigo-950 lg:text-3xl">
              {t("specialTitle")}
            </h2>
            <p className="mb-6 text-sm leading-relaxed text-neutral-600">
              {t("specialDesc")}
            </p>
            <Link
              href="/product/catalog"
              className="inline-flex w-fit items-center gap-2 rounded-full bg-neutral-950 px-5 py-2.5 text-xs font-bold uppercase tracking-wider text-white transition-transform hover:scale-105"
            >
              {t("specialCta")}
              <ArrowRight className="h-4 w-4" aria-hidden />
            </Link>
          </div>
        </article>
      </div>
    </section>
  );
}
