import { ImageResponse } from "next/og";
import { SITE_NAME } from "@/lib/site";

// GET handlers run per request by default; this image never changes.
export const dynamic = "force-static";

/**
 * Default social preview image (1200x630). A route, not an
 * `opengraph-image` file: file-based metadata would override the product
 * pages' own images. Static, so it is rendered once at build time.
 * Latin text only: the built-in font has no Vietnamese diacritics.
 */
export function GET() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "center",
          padding: "80px",
          background: "linear-gradient(135deg, #0a0a0a 0%, #1e3a8a 100%)",
          color: "white",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: "24px" }}>
          <div
            style={{
              width: "96px",
              height: "96px",
              borderRadius: "24px",
              background: "#2563eb",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              fontSize: "56px",
              fontWeight: 700,
            }}
          >
            M
          </div>
          <div style={{ fontSize: "72px", fontWeight: 700 }}>{SITE_NAME}</div>
        </div>
        <div style={{ marginTop: "40px", fontSize: "44px", opacity: 0.85 }}>
          Phones · Laptops · Tablets · Audio · Accessories
        </div>
      </div>
    ),
    { width: 1200, height: 630 },
  );
}
