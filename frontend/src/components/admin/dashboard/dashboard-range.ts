// A plain module: the server page and the client filter both read it.
export const RANGE_PRESETS = [7, 30, 90] as const;
export type RangePreset = (typeof RANGE_PRESETS)[number];
export const DEFAULT_PRESET: RangePreset = 30;

/** Either a preset ("last N days", ending today) or a custom pair of days. */
export type DashboardRangeSelection =
  | { kind: "preset"; days: RangePreset }
  | { kind: "custom"; from: string; to: string };

const DAY = /^\d{4}-\d{2}-\d{2}$/;
const isDay = (value: unknown): value is string =>
  typeof value === "string" && DAY.test(value) && !Number.isNaN(Date.parse(`${value}T00:00:00Z`));
const one = (value: string | string[] | undefined) => (Array.isArray(value) ? value[0] : value);

export function parseDashboardRange(
  params: Record<string, string | string[] | undefined>,
): DashboardRangeSelection {
  const from = one(params.from);
  const to = one(params.to);
  if (isDay(from) && isDay(to) && from <= to) return { kind: "custom", from, to };
  const days = Number(one(params.range));
  return {
    kind: "preset",
    days: (RANGE_PRESETS as readonly number[]).includes(days) ? (days as RangePreset) : DEFAULT_PRESET,
  };
}

/** Today in Vietnam, as the backend counts days. */
export function todayInVietnam(now = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Ho_Chi_Minh",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(now);
}

export function addDays(day: string, days: number): string {
  return new Date(Date.parse(`${day}T00:00:00Z`) + days * 86_400_000).toISOString().slice(0, 10);
}

/** The `from`/`to` query the dashboard endpoints take. */
export function rangeToQuery(selection: DashboardRangeSelection): { from: string; to: string } {
  if (selection.kind === "custom") return { from: selection.from, to: selection.to };
  const to = todayInVietnam();
  return { from: addDays(to, -(selection.days - 1)), to };
}

export function rangeToSearch(selection: DashboardRangeSelection): string {
  if (selection.kind === "custom") return `?from=${selection.from}&to=${selection.to}`;
  return selection.days === DEFAULT_PRESET ? "" : `?range=${selection.days}`;
}
