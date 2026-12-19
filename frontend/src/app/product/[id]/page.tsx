import type { Metadata } from "next";
import { cache } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { ChevronRight, Star } from "lucide-react";
import { FavoriteButton } from "@/components/favorite/favorite-button";
import { ProductGallery } from "@/components/product/product-gallery";
import { ProductPurchasePanel } from "@/components/product/product-purchase-panel";
import { ProductReviews } from "@/components/review/product-reviews";
import { variantUnitPrice } from "@/lib/product-variants";
import { DEFAULT_OG_IMAGE, SITE_NAME, absoluteUrl, jsonLd } from "@/lib/site";
import { catalogServer } from "@/services/catalog.server";
import type { ProductAttribute, ProductDetailView, Review } from "@/types/api.type";

const REVIEWS_PER_PAGE = 5;

// generateMetadata and the page both need the product: fetch it once per request.
const getProduct = cache((id: string) => catalogServer.product(id));

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const product = await getProduct((await params).id);
  if (!product) return {};
  const description = product.shortDescription ?? undefined;
  const images = productImageUrls(product).slice(0, 4);
  return {
    title: product.name,
    description,
    alternates: { canonical: `/product/${product.id}` },
    // A hidden product still answers, but should not be indexed.
    robots: product.isActive ? undefined : { index: false },
    // A page's openGraph replaces the layout's: repeat the site name, and
    // fall back to the store image for a product without photos.
    openGraph: {
      title: product.name,
      description,
      url: `/product/${product.id}`,
      siteName: SITE_NAME,
      images: images.length > 0 ? images : [DEFAULT_OG_IMAGE],
    },
    twitter: {
      card: "summary_large_image",
      title: product.name,
      description,
      images: images.length > 0 ? images : [DEFAULT_OG_IMAGE.url],
    },
  };
}

/** Absolute http(s) image URLs, primary first (bare storage keys are skipped). */
function productImageUrls(product: ProductDetailView): string[] {
  return [...product.images]
    .sort((a, b) => Number(b.isPrimary) - Number(a.isPrimary))
    .map((image) => image.imageUrl)
    .filter((url) => /^https?:\/\//.test(url));
}

/** schema.org Product + BreadcrumbList, for rich results. */
function productStructuredData(
  product: ProductDetailView,
  reviews: Review[],
  catalogTitle: string,
) {
  const url = absoluteUrl(`/product/${product.id}`);
  const active = product.hasVariants
    ? product.variants.filter((variant) => variant.isActive)
    : [];
  const prices = active.map((variant) =>
    variantUnitPrice(Number(product.price), product.options, variant),
  );
  const inStock = product.hasVariants
    ? active.some((variant) => variant.stockQuantity > 0)
    : product.stockQuantity > 0;
  const availability =
    product.isActive && inStock
      ? "https://schema.org/InStock"
      : "https://schema.org/OutOfStock";

  const offers =
    prices.length > 0
      ? {
          "@type": "AggregateOffer",
          priceCurrency: "VND",
          lowPrice: Math.min(...prices),
          highPrice: Math.max(...prices),
          offerCount: prices.length,
          availability,
          url,
        }
      : {
          "@type": "Offer",
          priceCurrency: "VND",
          price: Number(product.price),
          availability,
          url,
          seller: { "@type": "Organization", name: SITE_NAME },
        };

  const crumbs = [
    { name: catalogTitle, url: absoluteUrl("/product/catalog") },
    ...(product.category
      ? [
          {
            name: product.category.name,
            url: absoluteUrl(`/product/catalog?category=${product.category.id}`),
          },
        ]
      : []),
    { name: product.name, url },
  ];

  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "Product",
        "@id": `${url}#product`,
        name: product.name,
        sku: product.sku,
        url,
        description: product.shortDescription ?? undefined,
        image: productImageUrls(product),
        category: product.category?.name,
        offers,
        ...(product.reviewCount > 0
          ? {
              aggregateRating: {
                "@type": "AggregateRating",
                ratingValue: Number(product.ratingAverage),
                reviewCount: product.reviewCount,
              },
              review: reviews.map((review) => ({
                "@type": "Review",
                author: { "@type": "Person", name: review.authorName },
                datePublished: review.createdAt,
                reviewBody: review.comment ?? undefined,
                reviewRating: { "@type": "Rating", ratingValue: review.rating },
              })),
            }
          : {}),
      },
      {
        "@type": "BreadcrumbList",
        itemListElement: crumbs.map((crumb, index) => ({
          "@type": "ListItem",
          position: index + 1,
          name: crumb.name,
          item: crumb.url,
        })),
      },
    ],
  };
}

export default async function ProductPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const product = await getProduct((await params).id);
  if (!product) notFound();

  const reviews = await catalogServer.reviews(product.id, REVIEWS_PER_PAGE);
  const t = await getTranslations("productDetail");
  const tc = await getTranslations("productCatalog");
  const variants = product.variants.filter((variant) => variant.isActive);
  const images = [...product.images].sort(
    (a, b) => Number(b.isPrimary) - Number(a.isPrimary),
  );
  const specGroups = groupAttributes(product.attributes);

  return (
    <main className="container mx-auto px-4 py-8 lg:px-8">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: jsonLd(
            productStructuredData(product, reviews.reviews, tc("title")),
          ),
        }}
      />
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
            <div className="flex items-start justify-between gap-4">
              <h1 className="font-display text-2xl font-bold text-foreground lg:text-3xl">
                {product.name}
              </h1>
              <FavoriteButton
                productId={product.id}
                productName={product.name}
                className="h-11 w-11"
              />
            </div>
            <div className="flex flex-wrap items-center gap-3 text-sm text-muted-foreground">
              <span>
                {t("sku")}: {product.sku}
              </span>
              {product.reviewCount > 0 && (
                <a href="#reviews" className="flex items-center gap-1 hover:text-primary">
                  <Star className="h-4 w-4 fill-amber-400 text-amber-400" />
                  {Number(product.ratingAverage).toFixed(1)} (
                  {product.reviewCount} {t("reviews")})
                </a>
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

      <ProductReviews
        productId={product.id}
        firstPage={reviews}
        canReview={product.isActive}
      />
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
