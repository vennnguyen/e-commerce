import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { ArrowRight } from "lucide-react";
import { ProductImage } from "@/components/product/product-image";
import { formatVnd } from "@/lib/format";
import type { ProductListItem } from "@/types/api.type";

/** "Featured this week": two large product cards side by side. */
export async function FeaturedSpotlight({
  products,
}: {
  products: ProductListItem[];
}) {
  if (products.length === 0) return null;
  const t = await getTranslations("home.spotlight");

  return (
    <section aria-labelledby="spotlight-title" className="py-16 lg:py-24">
      <div className="container mx-auto px-4 lg:px-8">
        <div className="reveal mb-12 flex flex-col justify-between gap-4 border-b border-border pb-8 md:flex-row md:items-end">
          <h2
            id="spotlight-title"
            className="font-display text-4xl font-light tracking-tight text-foreground lg:text-5xl"
          >
            {t("title")}
          </h2>
          <p className="max-w-sm text-sm leading-relaxed text-muted-foreground md:text-right">
            {t("subtitle")}
          </p>
        </div>

        <ul className="reveal grid overflow-hidden rounded-2xl bg-background shadow-sm ring-1 ring-border/60 md:grid-cols-2">
          {products.map((product, index) => (
            <li key={product.id} className="border-border md:even:border-l">
              <Link
                href={`/product/${product.id}`}
                className="group relative flex h-full min-h-[480px] flex-col justify-end p-8 lg:min-h-[540px] lg:p-12"
              >
              <span
                aria-hidden
                className="absolute left-8 top-6 z-10 font-display text-5xl font-light text-foreground/10 lg:left-12"
              >
                {String(index + 1).padStart(2, "0")}
              </span>
              <div className="absolute inset-x-0 top-0 h-[62%] bg-gradient-to-b from-muted to-background">
                <ProductImage
                  src={product.imageUrl}
                  alt={product.name}
                  sizes="(min-width: 768px) 50vw, 100vw"
                  className="object-cover transition-transform duration-500 group-hover:scale-105"
                />
              </div>

              <div className="relative">
                <p className="mb-2 text-[11px] font-semibold uppercase tracking-[0.25em] text-primary">
                  {t("kicker")}
                </p>
                <h3 className="mb-6 line-clamp-2 text-2xl font-light leading-snug text-foreground transition-colors group-hover:text-primary lg:text-3xl">
                  {product.name}
                </h3>
                <div className="flex items-end justify-between gap-4 border-t border-border pt-5">
                  <div>
                    <p className="text-[11px] uppercase tracking-wider text-muted-foreground">
                      {t("retailPrice")}
                    </p>
                    <p className="text-lg font-semibold text-foreground">
                      {formatVnd(product.price)}
                    </p>
                  </div>
                  <span className="inline-flex items-center gap-2 rounded-full bg-neutral-950 px-5 py-3 text-xs font-bold uppercase tracking-wider text-white transition-transform group-hover:scale-105">
                    {t("buyNow")}
                    <ArrowRight className="h-4 w-4" aria-hidden />
                  </span>
                </div>
              </div>
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
