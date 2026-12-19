import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { HeroModel } from "@/components/landing/hero-model";
import { HeroOptions } from "@/components/landing/hero-options";
import { ShareButton } from "@/components/landing/share-button";
import { Button } from "@/components/ui/button";
import { formatVnd } from "@/lib/format";

const MODEL_SOURCE =
  "https://sketchfab.com/3d-models/macbook-3d-model-2b6b3acd0bef43f4bad4e8aa68ba77ef";

/**
 * Full-height hero: the MacBook visual on the left, the product card on the
 * right. `product` is the cheapest "MacBook Pro" in the catalog, if any: it
 * gives the "from" price and the link.
 */
export async function HeroSection({
  product,
}: {
  product: { id: string; price: number } | null;
}) {
  const t = await getTranslations("home.hero");
  const href = product ? `/product/${product.id}` : "/product/catalog";

  return (
    <section
      aria-labelledby="hero-title"
      className="relative overflow-hidden bg-muted/40"
    >
      <div className="relative h-72 sm:h-96 lg:absolute lg:inset-y-0 lg:left-0 lg:h-auto lg:w-3/5">
        <HeroModel
          alt={t("modelAlt")}
          attribution={t("modelAttribution")}
          attributionHref={MODEL_SOURCE}
        />
      </div>

      <div className="container relative z-10 mx-auto flex px-4 pb-12 lg:min-h-[calc(100svh-72px)] lg:items-center lg:justify-end lg:px-8 lg:py-16">
        <div className="w-full max-w-xl rounded-2xl border border-border/80 bg-background/95 p-6 shadow-2xl backdrop-blur-md sm:p-8 lg:p-10">
          <div aria-hidden className="mb-8 flex items-center gap-4">
            <span className="font-display text-6xl font-bold text-foreground/10 lg:text-7xl">
              01
            </span>
            <span className="flex flex-col gap-1.5">
              <span className="h-0.5 w-10 bg-foreground" />
              <span className="h-0.5 w-5 bg-foreground/30" />
              <span className="h-0.5 w-5 bg-foreground/30" />
            </span>
          </div>

          <h1
            id="hero-title"
            className="mb-4 font-display text-4xl font-bold leading-[1.05] tracking-tight text-foreground sm:text-5xl xl:text-6xl"
          >
            {t("name")}
            <br />
            <span className="text-primary">{t("variant")}</span>
          </h1>
          <p className="mb-8 max-w-md text-base leading-relaxed text-muted-foreground">
            {t("description")}
          </p>

          <div className="mb-8 flex flex-wrap items-start gap-x-12 gap-y-6">
            {product && (
              <div>
                <span className="mb-1 block text-xs text-muted-foreground">
                  {t("priceFrom")}
                </span>
                <span className="font-display text-2xl font-bold text-foreground lg:text-3xl">
                  {formatVnd(product.price)}
                </span>
              </div>
            )}
            <HeroOptions
              colorLabel={t("colorLabel")}
              storageLabel={t("storageLabel")}
              colors={[
                { name: t("colorBlack"), value: "#1a1a2e" },
                { name: t("colorSilver"), value: "#c0c0c0" },
                { name: t("colorWhite"), value: "#f5f5f5" },
              ]}
            />
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <Button size="lg" className="h-12 rounded-xl px-8 font-semibold" asChild>
              <Link href={href}>{t("buyNow")}</Link>
            </Button>
            <ShareButton
              path={href}
              title={`${t("name")} ${t("variant")}`}
              label={t("share")}
              copiedMessage={t("linkCopied")}
            />
          </div>
        </div>
      </div>
    </section>
  );
}
