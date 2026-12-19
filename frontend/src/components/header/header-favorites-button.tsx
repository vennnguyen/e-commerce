import Link from "next/link";
import { Heart } from "lucide-react";

export function FavoritesButton({
  count,
  label,
}: {
  count: number;
  label: string;
}) {
  return (
    <Link
      href="/account?tab=favorites"
      aria-label={count > 0 ? `${label} (${count})` : label}
      className="header-icon-btn"
    >
      <Heart className="h-4.5 w-4.5" />
      {count > 0 && (
        <span className="absolute -right-1 -top-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-primary px-1 text-[11px] font-bold text-primary-foreground ring-2 ring-background">
          {count > 99 ? "99+" : count}
        </span>
      )}
    </Link>
  );
}
