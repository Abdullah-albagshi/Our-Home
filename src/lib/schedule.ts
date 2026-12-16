import { addMonths, daysUntil, todayISO } from "./dates";
import type { BillCycle, EveryUnit } from "./home-types";

export function addDays(iso: string, days: number): string {
  const [y, m, d] = iso.split("-").map(Number);
  const date = new Date(y, m - 1, d + days);
  return [date.getFullYear(), String(date.getMonth() + 1).padStart(2, "0"), String(date.getDate()).padStart(2, "0")].join("-");
}

/** Next due date after paying a bill that was due on `due`. Null for one-off bills. */
export function nextBillDue(due: string, cycle: BillCycle): string | null {
  switch (cycle) {
    case "weekly":
      return addDays(due, 7);
    case "monthly":
      return addMonths(due, 1);
    case "quarterly":
      return addMonths(due, 3);
    case "yearly":
      return addMonths(due, 12);
    case "once":
      return null;
  }
}

/** When a maintenance task is next due, counted from the day it was done. */
export function nextMaintenanceDue(done: string, count: number, unit: EveryUnit): string {
  switch (unit) {
    case "day":
      return addDays(done, count);
    case "week":
      return addDays(done, count * 7);
    case "month":
      return addMonths(done, count);
    case "year":
      return addMonths(done, count * 12);
  }
}

export type DueStatus = "overdue" | "today" | "soon" | "later";

/** "soon" is within `soonDays` days. */
export function dueStatus(iso: string, soonDays = 7): DueStatus {
  const d = daysUntil(iso);
  if (d < 0) return "overdue";
  if (d === 0) return "today";
  if (d <= soonDays) return "soon";
  return "later";
}

/** Rough monthly cost of a bill, for the dashboard total. */
export function monthlyCost(amount: number | null, cycle: BillCycle): number {
  if (!amount) return 0;
  return { weekly: (amount * 52) / 12, monthly: amount, quarterly: amount / 3, yearly: amount / 12, once: 0 }[cycle];
}

/** "2026-12" for a YYYY-MM-DD date. */
export const monthKey = (iso: string) => iso.slice(0, 7);

export function previousMonthKey(key = monthKey(todayISO())): string {
  return monthKey(addMonths(`${key}-01`, -1));
}

interface Spend {
  amount: number;
  date: string;
  category: string | null;
  store: string | null;
}

export interface MonthSummary {
  total: number;
  byCategory: { key: string; total: number }[];
  byStore: { key: string; total: number }[];
  count: number;
}

const UNCATEGORIZED = "";

/** Totals for one month, largest groups first. */
export function summarizeMonth(rows: Spend[], key: string): MonthSummary {
  const inMonth = rows.filter((r) => monthKey(r.date) === key);
  const group = (pick: (r: Spend) => string | null) => {
    const m = new Map<string, number>();
    for (const r of inMonth) {
      const k = pick(r)?.trim() || UNCATEGORIZED;
      m.set(k, (m.get(k) ?? 0) + r.amount);
    }
    return [...m.entries()].map(([k, total]) => ({ key: k, total: round2(total) })).sort((a, b) => b.total - a.total);
  };
  return {
    total: round2(inMonth.reduce((s, r) => s + r.amount, 0)),
    byCategory: group((r) => r.category),
    byStore: group((r) => r.store),
    count: inMonth.length,
  };
}

/** Totals for the last `months` months, oldest first, for the trend bars. */
export function monthlyTotals(rows: Spend[], months = 6, today = todayISO()): { key: string; total: number }[] {
  const keys = Array.from({ length: months }, (_, i) => monthKey(addMonths(`${monthKey(today)}-01`, i - months + 1)));
  return keys.map((key) => ({
    key,
    total: round2(rows.filter((r) => monthKey(r.date) === key).reduce((s, r) => s + r.amount, 0)),
  }));
}

export type BudgetLevel = "ok" | "warn" | "over";

export function budgetLevel(spent: number, budget: number): BudgetLevel {
  if (budget <= 0) return spent > 0 ? "over" : "ok";
  const ratio = spent / budget;
  if (ratio > 1) return "over";
  if (ratio >= 0.8) return "warn";
  return "ok";
}

export const round2 = (n: number) => Math.round(n * 100) / 100;
