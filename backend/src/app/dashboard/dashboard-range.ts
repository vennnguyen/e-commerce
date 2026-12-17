/**
 * Dashboard periods are whole days in Vietnam time, `from` and `to`
 * inclusive, as `YYYY-MM-DD`.
 */
export const DASHBOARD_TIME_ZONE = 'Asia/Ho_Chi_Minh';
export const DEFAULT_DASHBOARD_DAYS = 30;
export const MAX_DASHBOARD_DAYS = 366;

export interface DashboardRange {
  from: string;
  to: string;
  days: number;
}

const DAY_MS = 86_400_000;
const toMs = (day: string) => Date.parse(`${day}T00:00:00Z`);
const fromMs = (ms: number) => new Date(ms).toISOString().slice(0, 10);

export const addDays = (day: string, days: number) =>
  fromMs(toMs(day) + days * DAY_MS);

/** Today's date in Vietnam. */
export const todayInVietnam = (now = new Date()) =>
  new Intl.DateTimeFormat('en-CA', {
    timeZone: DASHBOARD_TIME_ZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(now);

export type RangeResult =
  | { ok: true; range: DashboardRange }
  | { ok: false; message: string };

/**
 * Missing ends default to the last 30 days up to today; one given end
 * anchors a 30-day period on that side.
 */
export function resolveDashboardRange(
  from: string | undefined,
  to: string | undefined,
  now = new Date(),
): RangeResult {
  const span = DEFAULT_DASHBOARD_DAYS - 1;
  const end = to ?? (from ? addDays(from, span) : todayInVietnam(now));
  const start = from ?? addDays(end, -span);
  if (toMs(start) > toMs(end)) {
    return {
      ok: false,
      message: 'Ngày bắt đầu phải trước hoặc bằng ngày kết thúc',
    };
  }
  const days = (toMs(end) - toMs(start)) / DAY_MS + 1;
  if (days > MAX_DASHBOARD_DAYS) {
    return {
      ok: false,
      message: `Khoảng thời gian tối đa ${MAX_DASHBOARD_DAYS} ngày`,
    };
  }
  return { ok: true, range: { from: start, to: end, days } };
}

/** The period of the same length that ends the day before `range` starts. */
export const previousRange = (range: DashboardRange): DashboardRange => ({
  from: addDays(range.from, -range.days),
  to: addDays(range.from, -1),
  days: range.days,
});
