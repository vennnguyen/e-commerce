import {
  addDays,
  previousRange,
  resolveDashboardRange,
  todayInVietnam,
} from './dashboard-range';

// 2026-12-17 01:00 in Vietnam is 2026-12-16 18:00 UTC.
const LATE_UTC = new Date('2026-12-16T18:00:00Z');

describe('dashboard range', () => {
  it('uses the Vietnam calendar day', () => {
    expect(todayInVietnam(LATE_UTC)).toBe('2026-12-17');
  });

  it('defaults to the last 30 days up to today', () => {
    expect(resolveDashboardRange(undefined, undefined, LATE_UTC)).toEqual({
      ok: true,
      range: { from: '2026-11-18', to: '2026-12-17', days: 30 },
    });
  });

  it('anchors 30 days on the one end given', () => {
    expect(resolveDashboardRange('2026-02-01', undefined)).toEqual({
      ok: true,
      range: { from: '2026-02-01', to: '2026-03-02', days: 30 },
    });
    expect(resolveDashboardRange(undefined, '2026-03-02')).toEqual({
      ok: true,
      range: { from: '2026-02-01', to: '2026-03-02', days: 30 },
    });
  });

  it('accepts a single day', () => {
    expect(resolveDashboardRange('2026-12-17', '2026-12-17')).toEqual({
      ok: true,
      range: { from: '2026-12-17', to: '2026-12-17', days: 1 },
    });
  });

  it('rejects a reversed or too long range', () => {
    expect(resolveDashboardRange('2026-12-18', '2026-12-17').ok).toBe(false);
    // 366 days is the most allowed.
    expect(resolveDashboardRange('2025-01-01', '2026-01-02').ok).toBe(false);
    expect(resolveDashboardRange('2025-01-01', '2026-01-01').ok).toBe(true);
  });

  it('crosses month and leap-year ends', () => {
    expect(addDays('2028-02-28', 1)).toBe('2028-02-29');
    expect(addDays('2026-03-01', -1)).toBe('2026-02-28');
  });

  it('builds the previous period of the same length', () => {
    expect(
      previousRange({ from: '2026-12-01', to: '2026-12-10', days: 10 }),
    ).toEqual({ from: '2026-11-21', to: '2026-11-30', days: 10 });
  });
});
