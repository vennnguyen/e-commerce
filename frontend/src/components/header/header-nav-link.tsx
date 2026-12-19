import Link from "next/link";
import { cn } from "@/lib/utils";

/** Header link; the active one is blue and underlined. Anchors are plain `<a>`. */
export function NavLink({
  href,
  active,
  isAnchor,
  children,
}: {
  href: string;
  active: boolean;
  isAnchor?: boolean;
  children: React.ReactNode;
}) {
  const className = cn(
    "header-nav-link",
    active ? "header-nav-link-active" : "header-nav-link-inactive",
  );
  const content = (
    <>
      {children}
      <span
        aria-hidden
        className={cn("header-nav-underline", active ? "scale-x-100" : "scale-x-0")}
      />
    </>
  );

  if (isAnchor)
    return (
      <a href={href} className={className}>
        {content}
      </a>
    );

  return (
    <Link
      href={href}
      className={className}
      aria-current={active ? "page" : undefined}
    >
      {content}
    </Link>
  );
}
