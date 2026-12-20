import type { NextConfig } from "next";
import createNextIntlPlugin from "next-intl/plugin";

// On Vercel the production address is known at build time; a value set by hand
// (for example for an own domain) wins.
const vercelUrl = process.env.VERCEL_PROJECT_PRODUCTION_URL;

const nextConfig: NextConfig = {
  env:
    vercelUrl && !process.env.NEXT_PUBLIC_APP_URL
      ? { NEXT_PUBLIC_APP_URL: `https://${vercelUrl}` }
      : undefined,
  reactCompiler: true,
  // Only the Docker image needs the self-contained server; `next start`, used
  // elsewhere, does not support it.
  output: process.env.NEXT_OUTPUT === "standalone" ? "standalone" : undefined,
  images: {
    // Product images live in Supabase Storage public buckets. Other hosts are
    // rendered unoptimized by `ProductImage` instead of being proxied here.
    remotePatterns: [
      {
        protocol: "https",
        hostname: "**.supabase.co",
        pathname: "/storage/v1/object/public/**",
      },
    ],
  },
};
const withNextIntl = createNextIntlPlugin();
export default withNextIntl(nextConfig);
