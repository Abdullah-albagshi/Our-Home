import { addDays, addMonths } from "./dates";
import type { Bill, BillCycle } from "./home-types";
import { monthKey, monthlyCost, round2 } from "./schedule";
import type { Purchase } from "./types";

export type CalendarBill = Pick<Bill, "id" | "name" | "provider" | "category" | "amount" | "cycle" | "next_due" | "active">;
export type CalendarPurchase = Pick<Purchase, "id" | "title" | "store" | "category" | "amount" | "purchased_on" | "source">;

export interface MoneyEvent<B = CalendarBill, P = CalendarPurchase> {
  id: string;
  date: string;
  /** due: a bill still to pay · paid: a bill that was paid · spend: any other purchase */
  kind: "due" | "paid" | "spend";
  title: string;
  /** null when the bill's amount changes every time. */
  amount: number | null;
  bill?: B;
  purchase?: P;
  /** The bill's current due date, so it can be marked paid (later ones are only expected). */
  payable?: boolean;
}

export interface MoneyDay<B = CalendarBill, P = CalendarPurchase> {
  events: MoneyEvent<B, P>[];
  spent: number;
}

export interface MoneyMonth<B = CalendarBill, P = CalendarPurchase> {
  days: Map<string, MoneyDay<B, P>>;
  /** Bills from earlier months that are still unpaid. Only filled for the current month. */
  overdue: MoneyEvent<B, P>[];
  spent: number;
  /** Known amounts still to pay, overdue ones included. */
  due: number;
  /** How many of those have no fixed amount, so `due` leaves them out. */
  varies: number;
  maxSpent: number;
}

const MONTHS: Record<Exclude<BillCycle, "weekly" | "once">, number> = { monthly: 1, quarterly: 3, yearly: 12 };

/** Dates a bill falls on between `from` and `to` (inclusive), starting at its next due date. */
export function occurrences(bill: Pick<CalendarBill, "next_due" | "cycle">, from: string, to: string): string[] {
  const out: string[] = [];
  // Counted from the first date each time, so the 31st doesn't slide to the 28th after February.
  for (let i = 0; i < 5000; i++) {
    const date =
      i === 0 ? bill.next_due
      : bill.cycle === "weekly" ? addDays(bill.next_due, 7 * i)
      : bill.cycle === "once" ? null
      : addMonths(bill.next_due, MONTHS[bill.cycle] * i);
    if (!date || date > to) break;
    if (date >= from) out.push(date);
  }
  return out;
}

export const monthEnd = (key: string) => addDays(addMonths(`${key}-01`, 1), -1);
export const shiftMonth = (key: string, by: number) => monthKey(addMonths(`${key}-01`, by));

/** The month as weeks of 7, Sunday first, with null outside the month. */
export function monthWeeks(key: string): (string | null)[][] {
  const [y, m] = key.split("-").map(Number);
  const count = Number(monthEnd(key).slice(8));
  const cells: (string | null)[] = Array(new Date(y, m - 1, 1).getDay()).fill(null);
  for (let d = 1; d <= count; d++) cells.push(`${key}-${String(d).padStart(2, "0")}`);
  while (cells.length % 7) cells.push(null);
  return Array.from({ length: cells.length / 7 }, (_, i) => cells.slice(i * 7, i * 7 + 7));
}

export function buildMoneyMonth<B extends CalendarBill, P extends CalendarPurchase>(
  bills: B[],
  purchases: P[],
  key: string,
  today: string,
): MoneyMonth<B, P> {
  const from = `${key}-01`;
  const to = monthEnd(key);
  const days: MoneyMonth<B, P>["days"] = new Map();
  const month: MoneyMonth<B, P> = { days, overdue: [], spent: 0, due: 0, varies: 0, maxSpent: 0 };
  const day = (iso: string) => {
    let d = days.get(iso);
    if (!d) days.set(iso, (d = { events: [], spent: 0 }));
    return d;
  };
  const owe = (amount: number | null) => {
    if (amount == null) month.varies++;
    else month.due += amount;
  };

  for (const bill of bills) {
    if (!bill.active) continue;
    const amount = bill.amount == null ? null : Number(bill.amount);
    const event = (date: string): MoneyEvent<B, P> => ({
      id: `${bill.id}:${date}`, date, kind: "due", title: bill.name, amount, bill, payable: date === bill.next_due,
    });
    if (key === monthKey(today) && bill.next_due < from) {
      month.overdue.push(event(bill.next_due));
      owe(amount);
    }
    for (const date of occurrences(bill, from, to)) {
      day(date).events.push(event(date));
      owe(amount);
    }
  }
  for (const purchase of purchases) {
    if (monthKey(purchase.purchased_on) !== key) continue;
    const amount = Number(purchase.amount) || 0;
    const d = day(purchase.purchased_on);
    d.events.push({
      id: purchase.id, date: purchase.purchased_on, kind: purchase.source === "bill" ? "paid" : "spend",
      title: purchase.title, amount, purchase,
    });
    d.spent += amount;
    month.spent += amount;
  }

  const order = { due: 0, paid: 1, spend: 2 };
  for (const d of days.values()) {
    d.events.sort((a, b) => order[a.kind] - order[b.kind] || (b.amount ?? 0) - (a.amount ?? 0));
    d.spent = round2(d.spent);
    month.maxSpent = Math.max(month.maxSpent, d.spent);
  }
  month.overdue.sort((a, b) => a.date.localeCompare(b.date));
  month.spent = round2(month.spent);
  month.due = round2(month.due);
  return month;
}

/** 0 (nothing) to 4 (the month's biggest day). Square root, so one big day doesn't hide the rest. */
export function heatLevel(spent: number, max: number): 0 | 1 | 2 | 3 | 4 {
  if (spent <= 0 || max <= 0) return 0;
  return Math.min(4, Math.max(1, Math.ceil(Math.sqrt(spent / max) * 4))) as 1 | 2 | 3 | 4;
}

/** What the active repeating bills come to in a month and a year. */
export function billsRunRate(bills: Pick<CalendarBill, "amount" | "cycle" | "active">[]): { month: number; year: number } {
  const month = bills.filter((b) => b.active).reduce((s, b) => s + monthlyCost(b.amount == null ? null : Number(b.amount), b.cycle), 0);
  return { month: round2(month), year: round2(month * 12) };
}
