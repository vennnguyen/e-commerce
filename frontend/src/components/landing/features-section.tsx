import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { ArrowRight, BadgePercent, Sparkles, Truck } from "lucide-react";
import { SITE_NAME } from "@/lib/site";

const FEATURES = [
  { key: "tech", icon: Sparkles, href: "/product/catalog" },
  { key: "price", icon: BadgePercent, href: "/product/catalog?sort=price_asc" },
  { key: "shipping", icon: Truck, href: "/support/shipping" },
] as const;

export async function FeaturesSection() {
  const t = await getTranslations("home.features");

  return (
    <section aria-labelledby="features-title" className="py-16 lg:py-24">
      <div className="container mx-auto px-4 lg:px-8">
        <h2
          id="features-title"
          className="reveal mb-12 text-center font-display text-3xl font-bold tracking-tight sm:text-4xl"
        >
          {t.rich("heading", {
            name: SITE_NAME,
            brand: (chunks) => <span className="text-primary">{chunks}</span>,
          })}
        </h2>
        <ul className="grid gap-6 md:grid-cols-3">
          {FEATURES.map(({ key, icon: Icon, href }, index) => (
            <li
              key={key}
              className="reveal relative flex flex-col overflow-hidden rounded-2xl bg-background p-8 shadow-sm ring-1 ring-border/60 transition-shadow hover:shadow-lg"
            >
              <span
                aria-hidden
                className="pointer-events-none absolute -bottom-4 right-6 select-none font-serif text-8xl font-bold text-foreground/[0.04]"
              >
                {String(index + 1).padStart(2, "0")}
              </span>
              <span className="mb-6 flex h-14 w-14 items-center justify-center rounded-xl bg-primary/10 text-primary">
                <Icon className="h-6 w-6" aria-hidden />
              </span>
              <h3 className="mb-3 text-xl font-bold text-foreground">
                {t(`${key}Title`)}
              </h3>
              <p className="text-sm leading-relaxed text-muted-foreground">
                {t(`${key}Desc`)}
              </p>
              <hr className="my-6 w-8 border-border" />
              <ul className="mb-8 space-y-3 text-sm text-muted-foreground">
                {([1, 2, 3] as const).map((n) => (
                  <li key={n} className="flex items-start gap-3">
                    <span
                      aria-hidden
                      className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-primary/50"
                    />
                    {t(`${key}${n}`)}
                  </li>
                ))}
              </ul>
              <Link
                href={href}
                className="relative mt-auto inline-flex items-center gap-1.5 text-sm font-semibold text-primary hover:underline"
              >
                {t("learnMore")}
                <span className="sr-only">: {t(`${key}Title`)}</span>
                <ArrowRight className="h-4 w-4" aria-hidden />
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
