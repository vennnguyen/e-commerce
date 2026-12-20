/** Store identity shared by the header, footer, metadata and structured data. */
export const SITE_NAME = "Mtiktech";

/** How customers reach the store: footer, support pages and structured data. */
export const STORE_CONTACT = {
  phone: "+84869547255",
  phoneLabel: "0869 547 255",
  email: "tuan100205@gmail.com",
};

/** Store-wide social preview image, served by `app/og/route.tsx`. */
export const DEFAULT_OG_IMAGE = {
  url: "/og",
  width: 1200,
  height: 630,
  alt: SITE_NAME,
};

/** Absolute origin of the storefront, for canonical URLs, sitemap and JSON-LD. */
export function siteUrl(): URL {
  const raw = (process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000").trim();
  return new URL(raw.replace(/\/+$/, "") + "/");
}

/** `path` made absolute against the storefront origin. */
export function absoluteUrl(path: string): string {
  return new URL(path.replace(/^\/+/, ""), siteUrl()).toString();
}

/** Serializes JSON-LD for a `<script>`; `<` is escaped so data cannot close the tag. */
export function jsonLd(data: unknown): string {
  return JSON.stringify(data).replace(/</g, "\\u003c");
}
