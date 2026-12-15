import { useTranslations } from "next-intl";
import { cn } from "@/lib/utils";
import type { OrderStatus } from "@/types/api.type";

// Literal class names so Tailwind generates them (theme tokens in globals.css).
const STYLES: Record<OrderStatus, string> = {
  pending: "bg-status-pending/15 text-foreground",
  confirmed: "bg-status-confirmed/15 text-status-confirmed",
  shipping: "bg-status-shipping/15 text-status-shipping",
  delivered: "bg-status-delivered/15 text-status-delivered",
  cancelled: "bg-status-cancelled/15 text-status-cancelled",
};

export function OrderStatusBadge({ status }: { status: OrderStatus }) {
  const t = useTranslations("orderStatus");
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold",
        STYLES[status],
      )}
    >
      {t(status)}
    </span>
  );
}
