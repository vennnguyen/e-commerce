import { cn } from "@/lib/utils";

/** Small blue kicker over an h2, as every landing section opens. */
export function SectionHeading({
  id,
  kicker,
  title,
  subtitle,
  className,
}: {
  id: string;
  kicker?: React.ReactNode;
  title: React.ReactNode;
  subtitle?: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("max-w-2xl", className)}>
      {kicker && (
        <p className="mb-2 text-xs font-semibold uppercase tracking-[0.2em] text-primary">
          {kicker}
        </p>
      )}
      <h2
        id={id}
        className="font-display text-3xl font-bold tracking-tight text-foreground sm:text-4xl"
      >
        {title}
      </h2>
      {subtitle && (
        <p className="mt-3 text-base leading-relaxed text-muted-foreground">
          {subtitle}
        </p>
      )}
    </div>
  );
}
