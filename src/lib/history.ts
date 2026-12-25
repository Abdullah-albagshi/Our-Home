/** Pure helpers for the History page: date presets and month grouping. Dates are YYYY-MM-DD. */
import { todayISO } from "./dates";
import { monthEnd, monthKey, monthStart, shiftMonth } from "./month";

export type PeriodPreset = "thisMonth" | "lastMonth" | "last3Months" | "thisYear" | "all" | "custom";
export const PERIOD_PRESETS: PeriodPreset[] = ["thisMonth", "lastMonth", "last3Months", "thisYear", "all", "custom"];

export interface DateRange {
  from: string | null;
  to: string | null;
}

function iso(y: number, m: number, d: number): string {
  // m is 0-based and may be out of range; Date normalises it.
  const date = new Date(y, m, d);
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

/** Inclusive date range for a preset. "custom" returns the given range unchanged. */
export function presetRange(preset: PeriodPreset, today = todayISO(), custom: DateRange = { from: null, to: null }, startDay = 1): DateRange {
  const y = today.slice(0, 4);
  const month = monthKey(today, startDay);
  const months = (first: number, last: number): DateRange => ({
    from: monthStart(shiftMonth(month, first), startDay),
    to: monthEnd(shiftMonth(month, last), startDay),
  });
  switch (preset) {
    case "thisMonth":
      return months(0, 0);
    case "lastMonth":
      return months(-1, -1);
    case "last3Months":
      return months(-2, 0);
    case "thisYear":
      return { from: `${y}-01-01`, to: `${y}-12-31` };
    case "all":
      return { from: null, to: null };
    case "custom":
      return custom;
  }
}

export function inRange(date: string, range: DateRange): boolean {
  const d = date.slice(0, 10);
  return (!range.from || d >= range.from) && (!range.to || d <= range.to);
}

export interface MonthGroup<T> {
  month: string; // YYYY-MM, the month it starts in
  items: T[];
  total: number;
}

/** Groups items by spending month, newest month first, keeping each month's items in the given order. */
export function groupByMonth<T>(items: T[], dateOf: (t: T) => string, amountOf: (t: T) => number, startDay = 1): MonthGroup<T>[] {
  const groups = new Map<string, MonthGroup<T>>();
  for (const item of items) {
    const month = monthKey(dateOf(item), startDay);
    let g = groups.get(month);
    if (!g) groups.set(month, (g = { month, items: [], total: 0 }));
    g.items.push(item);
    g.total += amountOf(item);
  }
  return [...groups.values()].sort((a, b) => b.month.localeCompare(a.month));
}

/** Local YYYY-MM-DD for a timestamp, so a late-evening purchase lands on the right day. */
export function localDay(timestamp: string): string {
  if (/^\d{4}-\d{2}-\d{2}$/.test(timestamp)) return timestamp;
  const d = new Date(timestamp);
  return iso(d.getFullYear(), d.getMonth(), d.getDate());
}
