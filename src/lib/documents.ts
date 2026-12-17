import { daysUntil } from "./dates";

/** Document kinds, with the usual validity in months for a quick expiry suggestion. */
export const DOCUMENT_KINDS = {
  car_registration: { icon: "🚗", months: 36 },
  car_insurance: { icon: "🛡️", months: 12 },
  national_id: { icon: "🪪", months: 120 },
  iqama: { icon: "🪪", months: 12 },
  passport: { icon: "🛂", months: 60 },
  driving_license: { icon: "🚘", months: 120 },
  health_insurance: { icon: "🏥", months: 12 },
  contract: { icon: "📄", months: 12 },
  other: { icon: "📁", months: null },
} as const satisfies Record<string, { icon: string; months: number | null }>;

export type DocumentKind = keyof typeof DOCUMENT_KINDS;

export const DOCUMENT_KIND_LIST = Object.keys(DOCUMENT_KINDS) as DocumentKind[];

/** Reminder lead times offered in the form, in days. */
export const REMIND_CHOICES = [7, 30, 60, 90] as const;

export type DocumentStatus = "none" | "valid" | "soon" | "expired";

/** "soon" means inside the document's own reminder window. */
export function documentStatus(expiry: string | null, remindDays: number): { kind: DocumentStatus; days: number } {
  if (!expiry) return { kind: "none", days: 0 };
  const days = daysUntil(expiry);
  if (days < 0) return { kind: "expired", days };
  return { kind: days <= remindDays ? "soon" : "valid", days };
}

/**
 * Whether the daily job should remind about a document `days` before it expires:
 * once when its reminder window opens, then 7 days, 1 day and on the day.
 */
export function shouldRemindDocument(days: number, remindDays: number): boolean {
  if (days < 0 || days > remindDays) return false;
  return days === remindDays || days === 7 || days === 1 || days === 0;
}
