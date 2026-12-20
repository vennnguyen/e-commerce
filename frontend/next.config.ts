import type { NextConfig } from "next";
import createNextIntlPlugin from "next-intl/plugin";
const nextConfig: NextConfig = {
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
