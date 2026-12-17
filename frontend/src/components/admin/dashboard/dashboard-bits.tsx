import type { ReactNode } from "react";
import Link from "next/link";
import { ArrowDownRight, ArrowRight, ArrowUpRight } from "lucide-react";
import { cn } from "@/lib/utils";

/** A chart, its caption, and the same numbers as a table for anyone who needs them. */
export function ChartCard({
  title,
  subtitle,
  tableLabel,
  table,
  className,
  children,
}: {
  title: string;
  subtitle?: string;
  /** Summary text of the table toggle; omit `table` when the chart prints every value. */
  tableLabel?: string;
  table?: ReactNode;
  className?: string;
  children: ReactNode;
}) {
  return (
    <section className={cn("min-w-0 rounded-lg border bg-card p-5", className)}>
      <h2 className="font-semibold">{title}</h2>
      {subtitle ? <p className="text-sm text-muted-foreground">{subtitle}</p> : null}
      <div className="mt-4">{children}</div>
      {table ? (
        <details className="mt-3 text-sm">
          <summary className="cursor-pointer text-muted-foreground hover:text-foreground">{tableLabel}</summary>
          <div className="mt-2 max-h-72 overflow-auto">{table}</div>
        </details>
      ) : null}
    </section>
  );
}

export function DataTable({ head, rows }: { head: string[]; rows: (string | number)[][] }) {
  return (
    <table className="w-full text-sm">
      <thead>
        <tr className="border-b text-left text-muted-foreground">
          {head.map((h, i) => (
            <th key={h} className={cn("py-1.5 font-medium", i > 0 && "text-right")}>
              {h}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {rows.map((row, r) => (
          <tr key={r} className="border-b last:border-0">
            {row.map((cell, i) => (
              <td key={i} className={cn("py-1.5", i > 0 && "text-right tabular-nums")}>
                {cell}
              </td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  );
}

export interface Delta {
  /** Signed change, e.g. "+12%". */
  text: string;
  direction: "up" | "down" | "flat";
  /** "vs the 30 days before". */
  caption: string;
}

/** Label, value and an optional change against the previous period. */
export function StatTile({
  label,
  value,
  delta,
  hint,
  href,
  hero = false,
  className,
}: {
  label: string;
  value: string;
  delta?: Delta;
  hint?: string;
  href?: string;
  hero?: boolean;
  className?: string;
}) {
  const body = (
    <>
      <p className="text-sm text-muted-foreground">{label}</p>
      <p className={cn("font-semibold tracking-tight", hero ? "mt-2 text-5xl" : "mt-1 text-2xl")}>{value}</p>
      {delta ? (
        <p className="mt-1 flex items-center gap-1 text-xs text-muted-foreground">
          <span
            className={cn(
              "inline-flex items-center gap-0.5 font-medium",
              delta.direction === "up" && "text-[#006c10]",
              delta.direction === "down" && "text-[#dc3c3d]",
            )}
          >
            {delta.direction === "up" ? (
              <ArrowUpRight className="h-3.5 w-3.5" aria-hidden />
            ) : delta.direction === "down" ? (
              <ArrowDownRight className="h-3.5 w-3.5" aria-hidden />
            ) : null}
            {delta.text}
          </span>
          {delta.caption}
        </p>
      ) : null}
      {hint ? <p className="mt-1 text-xs text-muted-foreground">{hint}</p> : null}
    </>
  );
  const box = cn("rounded-lg border bg-card p-5", className);
  return href ? (
    <Link href={href} className={cn(box, "group block transition-colors hover:border-foreground/30")}>
      {body}
      <ArrowRight className="mt-2 h-4 w-4 text-muted-foreground transition-transform group-hover:translate-x-0.5" aria-hidden />
    </Link>
  ) : (
    <div className={box}>{body}</div>
  );
}

export interface BarRow {
  key: string;
  label: ReactNode;
  value: number;
  /** The one number printed at the bar's end. */
  valueText: string;
  href?: string;
}

/**
 * Ranked (or naturally ordered) horizontal bars, one hue: a name, the bar and
 * its value per row. Every value is printed, so no tooltip or table is needed.
 */
export function BarList({ rows, emptyText }: { rows: BarRow[]; emptyText: string }) {
  const max = Math.max(0, ...rows.map((r) => r.value));
  if (rows.length === 0) return <p className="py-6 text-center text-sm text-muted-foreground">{emptyText}</p>;
  return (
    <ul className="space-y-3 [--viz-series:#257de0] [--viz-track:#e7e7e7] dark:[--viz-series:#338ced] dark:[--viz-track:#303030]">
      {rows.map((row) => (
        <li key={row.key} className="text-sm">
          <div className="mb-1 flex items-baseline justify-between gap-3">
            <span className="min-w-0 truncate">
              {row.href ? (
                <Link href={row.href} className="hover:underline">
                  {row.label}
                </Link>
              ) : (
                row.label
              )}
            </span>
            <span className="shrink-0 font-medium tabular-nums">{row.valueText}</span>
          </div>
          <div className="h-2 rounded-full bg-[var(--viz-track)]" aria-hidden>
            <div
              className="h-2 rounded-full bg-[var(--viz-series)]"
              style={{ width: max > 0 ? `${(row.value / max) * 100}%` : "0%" }}
            />
          </div>
        </li>
      ))}
    </ul>
  );
}
