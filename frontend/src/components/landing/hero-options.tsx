"use client";

import { useState } from "react";
import { cn } from "@/lib/utils";

const STORAGE = ["256GB", "512GB", "1TB"] as const;

/** Colour swatches and storage chips of the hero card. */
export function HeroOptions({
  colorLabel,
  storageLabel,
  colors,
}: {
  colorLabel: string;
  storageLabel: string;
  colors: { name: string; value: string }[];
}) {
  const [color, setColor] = useState(0);
  const [storage, setStorage] = useState(1);

  return (
    <>
      <div>
        <span id="hero-color-label" className="mb-2 block text-xs text-muted-foreground">
          {colorLabel}
        </span>
        <div role="radiogroup" aria-labelledby="hero-color-label" className="flex gap-2">
          {colors.map((option, index) => (
            <button
              key={option.value}
              type="button"
              role="radio"
              aria-checked={color === index}
              aria-label={option.name}
              title={option.name}
              onClick={() => setColor(index)}
              className={cn(
                "h-7 w-7 cursor-pointer rounded-full border-2 transition-transform hover:scale-110",
                color === index
                  ? "border-primary ring-2 ring-primary/30"
                  : "border-border",
              )}
              style={{ backgroundColor: option.value }}
            />
          ))}
        </div>
      </div>

      <div className="basis-full">
        <span id="hero-storage-label" className="mb-2 block text-xs text-muted-foreground">
          {storageLabel}
        </span>
        <div role="radiogroup" aria-labelledby="hero-storage-label" className="flex gap-2">
          {STORAGE.map((size, index) => (
            <button
              key={size}
              type="button"
              role="radio"
              aria-checked={storage === index}
              onClick={() => setStorage(index)}
              className={cn(
                "cursor-pointer rounded-md border px-3 py-1.5 text-xs font-medium transition-colors",
                storage === index
                  ? "border-primary bg-primary text-primary-foreground"
                  : "border-border bg-background text-foreground hover:border-primary",
              )}
            >
              {size}
            </button>
          ))}
        </div>
      </div>
    </>
  );
}
