import Link from "next/link";
import { ShoppingCart } from "lucide-react";

interface CartButtonProps {
  href: string;
  active: boolean;
  count: number;
  label: string;
}

export function CartButton({ href, active, count, label }: CartButtonProps) {
  return (
    <Link
      href={href}
      aria-label={count > 0 ? `${label} (${count})` : label}
      className={`header-icon-btn ${active ? "header-cart-active" : ""}`}
    >
      <ShoppingCart className="h-4.5 w-4.5" />
      {count > 0 && (
        <span className="absolute -right-1 -top-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-primary px-1 text-[11px] font-bold text-primary-foreground ring-2 ring-background">
          {count > 99 ? "99+" : count}
        </span>
      )}
    </Link>
  );
}
