import Link from "next/link";
import { useTranslations } from "next-intl";
import { Star } from "lucide-react";
import { FavoriteButton } from "@/components/favorite/favorite-button";
import { ProductImage } from "@/components/product/product-image";
import { discountPercent, formatVnd } from "@/lib/format";
import type { ProductListItem } from "@/types/api.type";

export function ProductCard({
  product,
  preload,
}: {
  product: ProductListItem;
  preload?: boolean;
}) {
  const t = useTranslations("productCatalog");
  const percent = discountPercent(product.price, product.compareAtPrice);
  const soldOut = product.stockQuantity <= 0;

  return (
    <div className="relative">
      <Link
        href={`/product/${product.id}`}
        className="group flex h-full flex-col overflow-hidden rounded-2xl border border-border bg-card transition-shadow hover:shadow-md"
      >
        <div className="relative aspect-square bg-white">
          <ProductImage
            src={product.imageUrl}
            // The card's title already names the product.
            alt=""
            sizes="(min-width: 1280px) 22vw, (min-width: 768px) 30vw, 50vw"
            className="p-4 transition-transform duration-200 group-hover:scale-105"
            preload={preload}
          />
          {percent && (
            <span className="absolute left-3 top-3 rounded-full bg-destructive px-2 py-0.5 text-xs font-bold text-white">
              -{percent}%
            </span>
          )}
          {soldOut && (
            <span className="absolute bottom-3 left-3 rounded-full bg-foreground/80 px-2 py-0.5 text-xs font-semibold text-background">
              {t("soldOut")}
            </span>
          )}
        </div>
        <div className="flex flex-1 flex-col gap-1.5 p-4">
          <h3 className="line-clamp-2 text-sm font-semibold text-foreground group-hover:text-primary">
            {product.name}
          </h3>
          <div className="mt-auto flex flex-wrap items-baseline gap-x-2">
            {product.hasVariants && (
              <span className="text-xs text-muted-foreground">{t("from")}</span>
            )}
            <span className="text-base font-bold text-primary">
              {formatVnd(product.price)}
            </span>
            {percent && (
              <span className="text-xs text-muted-foreground line-through">
                {formatVnd(product.compareAtPrice)}
              </span>
            )}
          </div>
          {product.reviewCount > 0 && (
            <div className="flex items-center gap-1 text-xs text-muted-foreground">
              <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />
              {Number(product.ratingAverage).toFixed(1)} ({product.reviewCount})
            </div>
          )}
        </div>
      </Link>
      {/* A button may not sit inside the link. */}
      <FavoriteButton
        productId={product.id}
        productName={product.name}
        className="absolute right-3 top-3"
      />
    </div>
  );
}
