import type { Metadata } from "next";
import { cache } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { ChevronRight, Star } from "lucide-react";
import { ProductGallery } from "@/components/product/product-gallery";
import { ProductPurchasePanel } from "@/components/product/product-purchase-panel";
import { catalogServer } from "@/services/catalog.server";
import type { ProductAttribute } from "@/types/api.type";

// generateMetadata and the page both need the product: fetch it once per request.
const getProduct = cache((id: string) => catalogServer.product(id));

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const product = await getProduct((await params).id);
  if (!product) return {};
  return {
    title: product.name,
    description: product.shortDescription ?? undefined,
  };
}

export default async function ProductPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const product = await getProduct((await params).id);
  if (!product) notFound();

  const t = await getTranslations("productDetail");
  const tc = await getTranslations("productCatalog");
  const variants = product.variants.filter((variant) => variant.isActive);
  const images = [...product.images].sort(
    (a, b) => Number(b.isPrimary) - Number(a.isPrimary),
  );
  const specGroups = groupAttributes(product.attributes);

  return (
    <main className="container mx-auto px-4 py-8 lg:px-8">
      <nav
        aria-label="breadcrumb"
        className="mb-6 flex items-center gap-1 text-sm text-muted-foreground"
      >
        <Link href="/product/catalog" className="hover:text-primary">
          {tc("title")}
        </Link>
        {product.category && (
          <>
            <ChevronRight className="h-4 w-4" />
            <Link
              href={`/product/catalog?category=${product.category.id}`}
              className="hover:text-primary"
            >
              {product.category.name}
            </Link>
          </>
        )}
        <ChevronRight className="h-4 w-4" />
        <span className="truncate text-foreground">{product.name}</span>
      </nav>

      <div className="grid gap-10 lg:grid-cols-2">
        <ProductGallery images={images} name={product.name} />

        <div className="flex flex-col gap-6">
          <div className="flex flex-col gap-2">
            <h1 className="font-display text-2xl font-bold text-foreground lg:text-3xl">
              {product.name}
            </h1>
            <div className="flex flex-wrap items-center gap-3 text-sm text-muted-foreground">
              <span>
                {t("sku")}: {product.sku}
              </span>
              {product.reviewCount > 0 && (
                <span className="flex items-center gap-1">
                  <Star className="h-4 w-4 fill-amber-400 text-amber-400" />
                  {Number(product.ratingAverage).toFixed(1)} (
                  {product.reviewCount} {t("reviews")})
                </span>
              )}
            </div>
            {product.shortDescription && (
              <p className="text-muted-foreground">{product.shortDescription}</p>
            )}
          </div>

          <ProductPurchasePanel
            productId={product.id}
            isActive={product.isActive}
            price={Number(product.price)}
            compareAtPrice={
              product.compareAtPrice == null ? null : Number(product.compareAtPrice)
            }
            stockQuantity={product.stockQuantity}
            options={product.hasVariants ? product.options : []}
            variants={product.hasVariants ? variants : []}
          />
        </div>
      </div>

      <div className="mt-12 grid gap-10 lg:grid-cols-[1fr_380px]">
        <section>
          <h2 className="mb-4 font-display text-xl font-bold">
            {t("tabDescription")}
          </h2>
          <p className="whitespace-pre-line leading-7 text-muted-foreground">
            {product.description || t("noDescription")}
          </p>
        </section>

        {specGroups.length > 0 && (
          <section>
            <h2 className="mb-4 font-display text-xl font-bold">{t("specs")}</h2>
            <div className="overflow-hidden rounded-2xl border border-border">
              {specGroups.map(([group, attributes]) => (
                <table key={group ?? "_"} className="w-full text-sm">
                  {group && (
                    <caption className="bg-secondary px-4 py-2 text-left font-semibold">
                      {group}
                    </caption>
                  )}
                  <tbody>
                    {attributes.map((attribute) => (
                      <tr key={attribute.id} className="border-t border-border">
                        <th
                          scope="row"
                          className="w-2/5 px-4 py-2 text-left font-medium text-muted-foreground"
                        >
                          {attribute.key}
                        </th>
                        <td className="px-4 py-2">{attribute.value}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              ))}
            </div>
          </section>
        )}
      </div>
    </main>
  );
}

function groupAttributes(
  attributes: ProductAttribute[],
): Array<[string | null, ProductAttribute[]]> {
  const groups = new Map<string | null, ProductAttribute[]>();
  for (const attribute of attributes) {
    const key = attribute.group || null;
    groups.set(key, [...(groups.get(key) ?? []), attribute]);
  }
  return [...groups.entries()];
}
