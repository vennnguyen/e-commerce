"use client";

import { useState } from "react";
import { ProductImage } from "@/components/product/product-image";
import { cn } from "@/lib/utils";

export function ProductGallery({
  images,
  name,
}: {
  images: Array<{ id: string; imageUrl: string; altText: string | null }>;
  name: string;
}) {
  const [index, setIndex] = useState(0);
  const current = images[index] ?? null;

  return (
    <div className="flex flex-col gap-3">
      <div className="relative aspect-square overflow-hidden rounded-2xl border border-border bg-white">
        <ProductImage
          src={current?.imageUrl}
          alt={current?.altText || name}
          sizes="(min-width: 1024px) 45vw, 100vw"
          className="p-6"
          preload
        />
      </div>
      {images.length > 1 && (
        <div className="flex gap-2 overflow-x-auto pb-1">
          {images.map((image, i) => (
            <button
              key={image.id}
              type="button"
              onClick={() => setIndex(i)}
              aria-label={image.altText || `${name} ${i + 1}`}
              aria-current={i === index}
              className={cn(
                "relative h-16 w-16 shrink-0 overflow-hidden rounded-lg border-2 bg-white",
                i === index ? "border-primary" : "border-border hover:border-primary/50",
              )}
            >
              <ProductImage
                src={image.imageUrl}
                alt=""
                sizes="64px"
                className="p-1"
              />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
