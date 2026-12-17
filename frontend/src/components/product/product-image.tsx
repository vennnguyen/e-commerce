"use client";

import { useState } from "react";
import Image from "next/image";
import { ImageOff } from "lucide-react";
import { cn } from "@/lib/utils";

/** Must match `images.remotePatterns` in next.config.ts. */
function isOptimizable(url: URL): boolean {
  return (
    url.protocol === "https:" &&
    url.hostname.endsWith(".supabase.co") &&
    url.pathname.startsWith("/storage/v1/object/public/")
  );
}

function parseUrl(src: string | null | undefined): URL | null {
  if (!src) return null;
  try {
    const url = new URL(src);
    return url.protocol === "https:" || url.protocol === "http:" ? url : null;
  } catch {
    // A bare storage key: the backend has no public URL configured.
    return null;
  }
}

/**
 * Fills its (relatively positioned) parent. Shows a placeholder when there is
 * no usable URL or the file fails to load (e.g. deleted from storage).
 */
export function ProductImage({
  src,
  alt,
  sizes,
  className,
  preload,
}: {
  src: string | null | undefined;
  alt: string;
  sizes: string;
  className?: string;
  preload?: boolean;
}) {
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  const url = parseUrl(src);

  if (!url || failedSrc === src) {
    return (
      <div className="absolute inset-0 flex items-center justify-center bg-muted text-muted-foreground">
        <ImageOff className="h-8 w-8" aria-hidden />
        {alt && <span className="sr-only">{alt}</span>}
      </div>
    );
  }
  return (
    <Image
      src={url.toString()}
      alt={alt}
      fill
      sizes={sizes}
      preload={preload}
      unoptimized={!isOptimizable(url)}
      onError={() => setFailedSrc(src ?? null)}
      className={cn("object-contain", className)}
    />
  );
}
