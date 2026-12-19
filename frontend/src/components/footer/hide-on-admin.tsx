"use client";

import { usePathname } from "next/navigation";

/** Renders its (server-rendered) children everywhere but the admin panel. */
export function HideOnAdmin({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  return pathname.startsWith("/admin") ? null : children;
}
