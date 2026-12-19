import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { ArrowRight } from "lucide-react";
import { SectionHeading } from "@/components/landing/section-heading";
import { ProductImage } from "@/components/product/product-image";
import { Button } from "@/components/ui/button";
import { formatVnd } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { ProductListItem } from "@/types/api.type";

/**
 * Grid placement on large screens: 8 cards fill 4 rows of 3 columns.
 * Big cards get a larger title.
 */
const LAYOUT = [
  { span: "lg:row-span-2", big: true },
  { span: "lg:col-span-2", big: true },
  { span: "", big: false },
  { span: "lg:row-span-2", big: true },
  { span: "lg:col-span-2", big: true },
  { span: "", big: false },
  { span: "", big: false },
  { span: "", big: false },
];

export async function ProductBento({
  products,
  total,
}: {
  products: ProductListItem[];
  total: number;
}) {
  if (products.length === 0) return null;
  const t = await getTranslations("home.explore");

  return (
    <section aria-labelledby="explore-title" className="py-16 lg:py-24">
      <div className="container mx-auto px-4 lg:px-8">
        <div className="reveal mb-10 flex items-end justify-between gap-4">
          <SectionHeading
            id="explore-title"
            kicker={t("kicker")}
            title={t.rich("title", {
              primary: (chunks) => <span className="text-primary">{chunks}</span>,
            })}
          />
          <Link
            href="/product/catalog"
            className="hidden shrink-0 items-center gap-1.5 text-sm font-medium text-muted-foreground transition-colors hover:text-primary sm:flex"
          >
            {t("viewAll")}
            <ArrowRight className="h-4 w-4" aria-hidden />
          </Link>
        </div>

        <ul className="grid auto-rows-[240px] gap-5 md:grid-cols-2 lg:auto-rows-[260px] lg:grid-cols-3">
          {products.map((product, index) => {
            const layout = LAYOUT[index] ?? LAYOUT[LAYOUT.length - 1];
            return (
              <li key={product.id} className={cn("reveal", layout.span)}>
                <Link
                  href={`/product/${product.id}`}
                  className="group relative flex h-full overflow-hidden rounded-2xl bg-gradient-to-br from-muted to-secondary shadow-sm ring-1 ring-border/60 transition-shadow hover:shadow-xl"
                >
                  <ProductImage
                    src={product.imageUrl}
                    alt={product.name}
                    sizes={
                      layout.big
                        ? "(min-width: 1024px) 66vw, (min-width: 768px) 50vw, 100vw"
                        : "(min-width: 1024px) 33vw, (min-width: 768px) 50vw, 100vw"
                    }
                    className="object-cover transition-transform duration-500 group-hover:scale-105"
                  />
                  <span className="absolute left-5 top-5 rounded-full bg-background px-3 py-1 text-xs font-semibold text-foreground shadow-sm">
                    {product.categoryName}
                  </span>
                  <span className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/80 via-black/40 to-transparent p-5 pt-16">
                    <span
                      className={cn(
                        "line-clamp-2 font-semibold text-white",
                        layout.big ? "text-lg lg:text-xl" : "text-base",
                      )}
                    >
                      {product.name}
                    </span>
                    <span className="mt-1 block text-base font-bold text-white">
                      {formatVnd(product.price)}
                    </span>
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>

        <div className="mt-10 flex flex-col items-center justify-between gap-4 border-t border-border pt-8 sm:flex-row">
          <p className="text-sm text-muted-foreground">
            {t.rich("showing", {
              shown: products.length,
              total,
              b: (chunks) => (
                <strong className="font-semibold text-foreground">{chunks}</strong>
              ),
            })}
          </p>
          <Button className="h-11 rounded-full px-6" asChild>
            <Link href="/product/catalog">
              {t("viewAll")}
              <ArrowRight className="h-4 w-4" aria-hidden />
            </Link>
          </Button>
        </div>
      </div>
    </section>
  );
}
