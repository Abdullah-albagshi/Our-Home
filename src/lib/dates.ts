/** Dates are handled as plain YYYY-MM-DD strings (no time zone surprises). */

export function todayISO(): string {
  const d = new Date()
  return toISO(d)
}

function toISO(d: Date): string {
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${y}-${m}-${day}`
}

function parse(iso: string): Date {
  const [y, m, d] = iso.split('-').map(Number)
  return new Date(y, m - 1, d)
}

/** Adds months, clamping to the last day of the month (Jan 31 + 1 month = Feb 28/29). */
const pad = (n: number) => String(n).padStart(2, '0')

/**
 * The app's one date format, dd/mm/yyyy, in both languages (he asked for it over the locale
 * defaults: "Dec 19, 2026" in English, "2026/12/19" in Arabic). Takes a YYYY-MM-DD string,
 * a full timestamp, or a Date; timestamps show the local calendar day.
 */
export function formatDMY(value: string | Date): string {
  const d = value instanceof Date ? value : /^\d{4}-\d{2}-\d{2}$/.test(value) ? parse(value) : new Date(value)
  return `${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${d.getFullYear()}`
}

/** Adds months, clamping to the last day of the month (Jan 31 + 1 month = Feb 28/29). */
export function addMonths(iso: string, months: number): string {
  const d = parse(iso)
  const day = d.getDate()
  const target = new Date(d.getFullYear(), d.getMonth() + months, 1)
  const lastDay = new Date(target.getFullYear(), target.getMonth() + 1, 0).getDate()
  target.setDate(Math.min(day, lastDay))
  return toISO(target)
}

export function daysUntil(iso: string): number {
  const ms = parse(iso).getTime() - parse(todayISO()).getTime()
  return Math.round(ms / 86_400_000)
}

export function addDays(iso: string, days: number): string {
  const d = parse(iso)
  d.setDate(d.getDate() + days)
  return toISO(d)
}
