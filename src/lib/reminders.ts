/**
 * Reminder lead times, in days before something is due or ends. Every item that can
 * remind (warranties, documents, bills, home upkeep, pantry, to-dos) keeps a list of
 * them in its `remind_offsets` column, so one item can remind e.g. a month AND a week before.
 */

/** Lead times offered in the forms, in days. 0 means on the day. */
export const REMIND_OPTIONS = [0, 1, 2, 3, 7, 14, 30, 60, 90] as const;

/** Defaults for new items, matching the column defaults in migration 0085. */
export const DEFAULT_REMINDERS = {
  warranties: [30, 7, 1],
  documents: [30, 7, 1, 0],
  bills: [3, 0],
  maintenance: [0],
  pantry: [2, 0],
  todos: [0],
} as const satisfies Record<string, readonly number[]>;

/** Unique whole days between 0 and 365, largest first. */
export function normalizeOffsets(offsets: readonly number[] | null | undefined): number[] {
  const clean = (offsets ?? []).filter((d) => Number.isInteger(d) && d >= 0 && d <= 365);
  return [...new Set(clean)].sort((a, b) => b - a);
}

/** Whether the daily job should remind about something due in `days` days. */
export function shouldRemind(days: number, offsets: readonly number[] | null | undefined): boolean {
  return days >= 0 && (offsets ?? []).includes(days);
}

/** The earliest reminder, in days before; 0 when there are none. */
export function remindWindow(offsets: readonly number[] | null | undefined): number {
  return Math.max(0, ...normalizeOffsets(offsets));
}

/** Days from `from` to `to`, both YYYY-MM-DD. */
export function daysBetween(from: string, to: string): number {
  return Math.round((Date.parse(to) - Date.parse(from)) / 86_400_000);
}

/** How a lead time is named in the picker: "on the day", days, weeks or months. */
export function offsetLabelKey(days: number): { key: string; count: number } {
  if (days === 0) return { key: "remind.onDay", count: 0 };
  if (days % 30 === 0) return { key: "remind.months", count: days / 30 };
  if (days % 7 === 0) return { key: "remind.weeks", count: days / 7 };
  return { key: "remind.days", count: days };
}
