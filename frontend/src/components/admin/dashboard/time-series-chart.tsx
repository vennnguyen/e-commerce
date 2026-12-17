"use client";

import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from "react";
import { useLocale } from "next-intl";
import { formatVnd } from "@/lib/format";

export interface SeriesPoint {
  /** YYYY-MM-DD */
  date: string;
  value: number;
  /** A second line for the tooltip, already formatted (e.g. "2 đơn huỷ"). */
  note?: string;
}

const HEIGHT = 240;
const M = { top: 12, right: 12, bottom: 28, left: 56 };
const MAX_BAR = 24;
const GAP = 2;
const RADIUS = 4;

/** 1, 2, 2.5 or 5 times a power of ten, at least `raw`. */
function niceStep(raw: number): number {
  const power = 10 ** Math.floor(Math.log10(raw));
  const f = raw / power;
  return (f <= 1 ? 1 : f <= 2 ? 2 : f <= 2.5 ? 2.5 : f <= 5 ? 5 : 10) * power;
}

function niceTicks(max: number, unit: "vnd" | "count"): number[] {
  const top = max > 0 ? max : unit === "vnd" ? 1_000_000 : 4;
  let step = niceStep(top / 4);
  if (unit === "count") step = Math.max(1, Math.ceil(step));
  const ticks: number[] = [];
  for (let v = 0; v < top + step; v += step) {
    ticks.push(v);
    if (v >= top) break;
  }
  return ticks;
}

/** A column with a rounded data end and a square foot on the baseline. */
function columnPath(x: number, y: number, w: number, h: number): string {
  const r = Math.min(RADIUS, h, w / 2);
  const base = y + h;
  return `M${x},${base}V${y + r}Q${x},${y} ${x + r},${y}H${x + w - r}Q${x + w},${y} ${x + w},${y + r}V${base}Z`;
}

const shortDate = (day: string) => `${day.slice(8, 10)}/${day.slice(5, 7)}`;

function useWidth() {
  const ref = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(640);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const observer = new ResizeObserver(([entry]) => setWidth(Math.max(240, entry.contentRect.width)));
    observer.observe(el);
    return () => observer.disconnect();
  }, []);
  return { ref, width };
}

/**
 * One series over days: an area (line + 10% wash) with a crosshair, or
 * columns with a per-column tooltip. Arrow keys move the readout too.
 */
export function TimeSeriesChart({
  points,
  kind,
  unit,
  label,
}: {
  points: SeriesPoint[];
  kind: "area" | "column";
  unit: "vnd" | "count";
  /** Accessible name: what is plotted, over which period. */
  label: string;
}) {
  const locale = useLocale();
  const { ref, width } = useWidth();
  const [active, setActive] = useState<number | null>(null);

  const n = points.length;
  const plotW = width - M.left - M.right;
  const plotH = HEIGHT - M.top - M.bottom;
  const ticks = niceTicks(Math.max(0, ...points.map((p) => p.value)), unit);
  const top = ticks[ticks.length - 1];
  const y = (v: number) => M.top + plotH - (v / top) * plotH;
  const band = plotW / Math.max(1, n);
  const x = (i: number) =>
    kind === "column" ? M.left + band * (i + 0.5) : n <= 1 ? M.left + plotW / 2 : M.left + (plotW * i) / (n - 1);

  const compact = new Intl.NumberFormat(locale, { notation: "compact", maximumFractionDigits: 1 });
  const full = new Intl.NumberFormat(locale);
  const tickText = (v: number) => (v >= 10_000 ? compact.format(v) : full.format(v));
  const valueText = (v: number) => (unit === "vnd" ? formatVnd(v) : full.format(v));

  const labelEvery = Math.max(1, Math.ceil(n / Math.max(2, Math.floor(plotW / 64))));

  const indexAt = (clientX: number, rect: DOMRect) => {
    const px = clientX - rect.left - M.left;
    const i = kind === "column" ? Math.floor(px / band) : Math.round((px / plotW) * (n - 1));
    return Math.min(n - 1, Math.max(0, i));
  };
  const onPointer = (event: PointerEvent<SVGRectElement>) => {
    const svg = event.currentTarget.ownerSVGElement;
    if (svg && n > 0) setActive(indexAt(event.clientX, svg.getBoundingClientRect()));
  };
  const onKey = (event: KeyboardEvent<SVGSVGElement>) => {
    if (n === 0) return;
    const step = event.key === "ArrowLeft" ? -1 : event.key === "ArrowRight" ? 1 : 0;
    if (event.key === "Home") setActive(0);
    else if (event.key === "End") setActive(n - 1);
    else if (step) setActive((i) => Math.min(n - 1, Math.max(0, (i ?? n - 1) + step)));
    else return;
    event.preventDefault();
  };

  const line = points.map((p, i) => `${i === 0 ? "M" : "L"}${x(i)},${y(p.value)}`).join("");
  const area = n > 0 ? `${line}L${x(n - 1)},${y(0)}L${x(0)},${y(0)}Z` : "";
  const barW = Math.max(1, Math.min(MAX_BAR, band - GAP));
  const point = active !== null ? points[active] : null;
  const tipLeft = active !== null ? Math.min(Math.max(x(active), 80), width - 80) : 0;

  return (
    <div
      ref={ref}
      className="relative overflow-hidden [--viz-axis:#c2c2c2] [--viz-grid:#e7e7e7] [--viz-series:#257de0] [--viz-surface:#ffffff] dark:[--viz-axis:#474747] dark:[--viz-grid:#303030] dark:[--viz-series:#338ced] dark:[--viz-surface:var(--card)]"
    >
      <svg
        width={width}
        height={HEIGHT}
        role="img"
        aria-label={label}
        tabIndex={0}
        onKeyDown={onKey}
        onFocus={() => setActive((i) => i ?? n - 1)}
        onBlur={() => setActive(null)}
        className="block rounded-sm outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        {ticks.map((v) => (
          <g key={v}>
            <line
              x1={M.left}
              x2={width - M.right}
              y1={y(v)}
              y2={y(v)}
              stroke={v === 0 ? "var(--viz-axis)" : "var(--viz-grid)"}
              strokeWidth={1}
              shapeRendering="crispEdges"
            />
            <text
              x={M.left - 8}
              y={y(v)}
              dy="0.32em"
              textAnchor="end"
              className="fill-muted-foreground text-[11px] tabular-nums"
            >
              {tickText(v)}
            </text>
          </g>
        ))}
        {points.map((p, i) =>
          i % labelEvery === 0 ? (
            <text
              key={p.date}
              x={x(i)}
              y={HEIGHT - 8}
              textAnchor={kind !== "area" ? "middle" : i === 0 ? "start" : i === n - 1 ? "end" : "middle"}
              className="fill-muted-foreground text-[11px] tabular-nums"
            >
              {shortDate(p.date)}
            </text>
          ) : null,
        )}

        {kind === "area" ? (
          <>
            <path d={area} fill="var(--viz-series)" fillOpacity={0.1} />
            <path d={line} fill="none" stroke="var(--viz-series)" strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />
            {active !== null ? (
              <>
                <line x1={x(active)} x2={x(active)} y1={M.top} y2={y(0)} stroke="var(--viz-axis)" strokeWidth={1} />
                <circle cx={x(active)} cy={y(points[active].value)} r={4} fill="var(--viz-series)" stroke="var(--viz-surface)" strokeWidth={2} />
              </>
            ) : null}
          </>
        ) : (
          points.map((p, i) => {
            const h = y(0) - y(p.value);
            return h > 0 ? (
              <path
                key={p.date}
                d={columnPath(x(i) - barW / 2, y(p.value), barW, h)}
                fill="var(--viz-series)"
                opacity={active === null || active === i ? 1 : 0.55}
              />
            ) : null;
          })
        )}

        {/* The hit area is the whole plot: the pointer finds the day. */}
        <rect
          x={M.left}
          y={M.top}
          width={Math.max(0, plotW)}
          height={plotH}
          fill="transparent"
          onPointerMove={onPointer}
          onPointerDown={onPointer}
          onPointerLeave={() => setActive(null)}
        />
      </svg>

      {point ? (
        <div
          role="status"
          className="pointer-events-none absolute top-0 -translate-x-1/2 rounded-md border bg-popover px-3 py-2 text-xs shadow-md"
          style={{ left: tipLeft }}
        >
          <p className="text-sm font-semibold text-foreground">{valueText(point.value)}</p>
          <p className="text-muted-foreground">{shortDate(point.date)}/{point.date.slice(0, 4)}</p>
          {point.note ? <p className="text-muted-foreground">{point.note}</p> : null}
        </div>
      ) : null}
    </div>
  );
}
