/**
 * Spending months. A home's month can start on its salary day instead of the 1st: with 27,
 * "2026-12" runs from 27 December to 26 January. A month is always named by the calendar
 * month it starts in, so stepping between months works the same for every start day.
 */
import { addDays, addMonths, todayISO } from "./dates";

const lastDay = (key: string) => {
  const [y, m] = key.split("-").map(Number);
  return new Date(y, m, 0).getDate();
};

export const shiftMonth = (key: string, by: number) => addMonths(`${key}-01`, by).slice(0, 7);

/** First day of the month. A start day of 31 falls on the 30th (or 28th) in shorter months. */
export const monthStart = (key: string, startDay = 1) => `${key}-${String(Math.min(startDay, lastDay(key))).padStart(2, "0")}`;

export const monthEnd = (key: string, startDay = 1) => addDays(monthStart(shiftMonth(key, 1), startDay), -1);

/** The spending month a YYYY-MM-DD date belongs to, as "2026-12". */
export function monthKey(iso: string, startDay = 1): string {
  const key = iso.slice(0, 7);
  return iso.slice(0, 10) >= monthStart(key, startDay) ? key : shiftMonth(key, -1);
}

export function previousMonthKey(key = monthKey(todayISO())): string {
  return shiftMonth(key, -1);
}

/** "December 2026", or "27 Dec – 26 Jan 2027" when the month starts on another day. */
export function monthLabel(key: string, startDay: number, locale: string): string {
  const tag = locale === "ar" ? "ar-SA-u-nu-latn-ca-gregory" : "en-GB";
  const format = (iso: string, options: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat(tag, options).format(new Date(`${iso}T00:00:00`));
  if (startDay === 1) return format(`${key}-01`, { month: "long", year: "numeric" });
  const day = (iso: string) => format(iso, { day: "numeric", month: "short" });
  const end = monthEnd(key, startDay);
  return `${day(monthStart(key, startDay))} – ${day(end)} ${end.slice(0, 4)}`;
}
