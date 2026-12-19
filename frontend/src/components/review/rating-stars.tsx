import { Star } from "lucide-react";
import { cn } from "@/lib/utils";

/** Five stars filled up to `value` (fractions allowed), read out as `label`. */
export function RatingStars({
  value,
  label,
  className,
}: {
  value: number;
  label: string;
  className?: string;
}) {
  const percent = Math.min(100, Math.max(0, (value / 5) * 100));
  const stars = (tone: string) =>
    Array.from({ length: 5 }, (_, index) => (
      <Star key={index} className={cn("h-full w-auto shrink-0", tone)} />
    ));
  return (
    <span
      role="img"
      aria-label={label}
      className={cn("relative inline-flex h-4 w-fit", className)}
    >
      <span className="flex h-full" aria-hidden>
        {stars("fill-muted text-muted-foreground/40")}
      </span>
      <span
        className="absolute inset-y-0 left-0 flex overflow-hidden"
        style={{ width: `${percent}%` }}
        aria-hidden
      >
        {stars("fill-amber-400 text-amber-400")}
      </span>
    </span>
  );
}
