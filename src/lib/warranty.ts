import { addMonths, daysUntil } from "./dates";

export type DurationChoice = "12" | "24" | "custom";

export function computeEndDate(start: string, choice: DurationChoice, customEnd: string): string {
  return choice === "custom" ? customEnd : addMonths(start, Number(choice));
}

export type WarrantyStatus = { kind: "active" | "soon" | "today" | "expired"; days: number };

/** "soon" = 60 days or less left, highlighted so nobody misses a claim window. */
export function warrantyStatus(endDate: string): WarrantyStatus {
  const days = daysUntil(endDate);
  if (days < 0) return { kind: "expired", days: -days };
  if (days === 0) return { kind: "today", days: 0 };
  return { kind: days <= 60 ? "soon" : "active", days };
}
