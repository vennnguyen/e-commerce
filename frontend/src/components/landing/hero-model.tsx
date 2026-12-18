"use client";

import { useCallback, useState, useSyncExternalStore } from "react";
import dynamic from "next/dynamic";
import Image from "next/image";
import { cn } from "@/lib/utils";

// three.js is ~150 KB gzipped: its own chunk, fetched only when shown.
const Laptop3D = dynamic(() => import("@/components/landing/laptop-3d"), {
  ssr: false,
});

const LARGE_SCREEN = "(min-width: 1024px)";

function subscribe(onChange: () => void) {
  const query = window.matchMedia(LARGE_SCREEN);
  query.addEventListener("change", onChange);
  return () => query.removeEventListener("change", onChange);
}

/** 3D only on large screens, and not when the visitor asked to save data. */
function wants3d(): boolean {
  const connection = (navigator as Navigator & {
    connection?: { saveData?: boolean };
  }).connection;
  return window.matchMedia(LARGE_SCREEN).matches && !connection?.saveData;
}

/**
 * The hero visual: a still image (server-rendered, so there is always
 * something to see), replaced by the 3D model once it has loaded.
 */
export function HeroModel({
  alt,
  attribution,
  attributionHref,
}: {
  alt: string;
  attribution: string;
  attributionHref: string;
}) {
  const show3d = useSyncExternalStore(subscribe, wants3d, () => false);
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);
  const onReady = useCallback(() => setReady(true), []);
  const onError = useCallback(() => setFailed(true), []);
  const modelShown = show3d && ready && !failed;

  return (
    <>
      <Image
        src="/images/landing/macbook-hero.jpg"
        alt={alt}
        fill
        sizes="(min-width: 1024px) 60vw, 100vw"
        loading="eager"
        fetchPriority="high"
        className={cn(
          // Phones: fill the band edge to edge (the photo's empty margins are
          // cropped). Large screens: whole laptop, until the 3D replaces it.
          "object-cover transition-opacity duration-700 lg:object-contain",
          modelShown && "opacity-0",
        )}
      />
      {show3d && !failed && <Laptop3D onReady={onReady} onError={onError} />}
      {modelShown && (
        <a
          href={attributionHref}
          target="_blank"
          rel="noopener noreferrer"
          className="absolute bottom-3 left-4 z-10 text-[11px] text-muted-foreground transition-colors hover:text-foreground"
        >
          {attribution}
        </a>
      )}
    </>
  );
}
