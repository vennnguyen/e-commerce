import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { BrandMarquee } from "@/components/landing/brand-marquee";
import { CouponSection } from "@/components/landing/coupon-section";
import { FeaturedSpotlight } from "@/components/landing/featured-spotlight";
import { FeaturesSection } from "@/components/landing/features-section";
import { HeroSection } from "@/components/landing/hero-section";
import { ProductBento } from "@/components/landing/product-bento";
import { PromoBanners } from "@/components/landing/promo-banners";
import { SaleBanner } from "@/components/landing/sale-banner";
import { interleaveByCategory, pickSpotlight } from "@/lib/landing";
import { DEFAULT_OG_IMAGE, SITE_NAME, STORE_CONTACT, absoluteUrl, jsonLd } from "@/lib/site";
import { catalogServer } from "@/services/catalog.server";

const BENTO_SIZE = 8;
const SPOTLIGHT_SIZE = 2;

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("home");
  const title = t("metaTitle", { brand: SITE_NAME });
  const description = t("metaDescription", { brand: SITE_NAME });
  return {
    title: { absolute: title },
    description,
    alternates: { canonical: "/" },
    // A page's openGraph replaces the layout's: repeat site name and image.
    openGraph: {
      title,
      description,
      url: "/",
      type: "website",
      siteName: SITE_NAME,
      images: [DEFAULT_OG_IMAGE],
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: [DEFAULT_OG_IMAGE.url],
    },
  };
}

/**
 * Every call is served from the Data Cache (see `catalogServer`), so the page
 * costs the backend a few requests per cache period, not per visitor. A
 * failing call only hides its section.
 */
async function loadHomeData() {
  const [featured, total, macbooks, coupons] = await Promise.all([
    catalogServer.featured(20).then((r) => r.products).catch(() => []),
    catalogServer.search({ limit: 1 }).then((r) => r.total).catch(() => 0),
    catalogServer
      .search({ query: "MacBook Pro", limit: 20 })
      .then((r) => r.products)
      .catch(() => []),
    catalogServer.featuredCoupons(6).catch(() => []),
  ]);

  const bento = interleaveByCategory(featured, BENTO_SIZE);
  const spotlight = pickSpotlight(featured, bento, SPOTLIGHT_SIZE);
  const heroProduct =
    macbooks
      .filter((p) => p.name.toLowerCase().includes("macbook pro"))
      .sort((a, b) => a.price - b.price)[0] ?? null;

  return { bento, spotlight, total, coupons, heroProduct };
}

export default async function HomePage() {
  const { bento, spotlight, total, coupons, heroProduct } = await loadHomeData();
  const home = absoluteUrl("/");

  const structuredData = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "Organization",
        "@id": `${home}#organization`,
        name: SITE_NAME,
        url: home,
        contactPoint: {
          "@type": "ContactPoint",
          contactType: "customer service",
          telephone: STORE_CONTACT.phone,
          email: STORE_CONTACT.email,
          availableLanguage: "vi",
        },
      },
      {
        "@type": "WebSite",
        "@id": `${home}#website`,
        name: SITE_NAME,
        url: home,
        publisher: { "@id": `${home}#organization` },
        potentialAction: {
          "@type": "SearchAction",
          target: {
            "@type": "EntryPoint",
            urlTemplate: `${absoluteUrl("/product/catalog")}?q={search_term_string}`,
          },
          "query-input": "required name=search_term_string",
        },
      },
      ...(bento.length > 0
        ? [
            {
              "@type": "ItemList",
              itemListElement: bento.map((product, index) => ({
                "@type": "ListItem",
                position: index + 1,
                url: absoluteUrl(`/product/${product.id}`),
                name: product.name,
              })),
            },
          ]
        : []),
    ],
  };

  return (
    <main>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: jsonLd(structuredData) }}
      />
      <HeroSection
        product={heroProduct && { id: heroProduct.id, price: heroProduct.price }}
      />
      <ProductBento products={bento} total={total} />
      <CouponSection coupons={coupons} />
      <FeaturesSection />
      <PromoBanners />
      <BrandMarquee />
      <FeaturedSpotlight products={spotlight} />
      <SaleBanner />
    </main>
  );
}
