import { categoryKey } from "./categories";
import { addMonths, todayISO } from "./dates";
import { monthKey, round2 } from "./schedule";

export interface ReportRow {
  id: string;
  title: string;
  amount: number;
  date: string;
  category: string | null;
  store: string | null;
  by: string | null;
}

export interface ReportBudget {
  category: string | null;
  monthly_amount: number;
}

export interface Group {
  /** Category key (English for built-in ones), store name or user id; "" when missing. */
  key: string;
  total: number;
  prev: number;
  /** Monthly budget for this category, when one is set. */
  budget: number | null;
}

export interface MonthReport {
  key: string;
  prevKey: string;
  total: number;
  prevTotal: number;
  /** Percent change against last month, or null when last month had nothing. */
  change: number | null;
  count: number;
  /** Days counted for the daily average: today's day for the current month, else the whole month. */
  days: number;
  perDay: number;
  budget: number | null;
  byCategory: Group[];
  byStore: Group[];
  byPerson: Group[];
  top: ReportRow[];
}

export const shiftMonth = (key: string, by: number) => monthKey(addMonths(`${key}-01`, by));

const daysInMonth = (key: string) => {
  const [y, m] = key.split("-").map(Number);
  return new Date(y, m, 0).getDate();
};

/** Groups this month and last month side by side, biggest this month first. */
function compare(now: ReportRow[], prev: ReportRow[], pick: (r: ReportRow) => string): Group[] {
  const m = new Map<string, { total: number; prev: number }>();
  for (const r of now) {
    const g = m.get(pick(r)) ?? { total: 0, prev: 0 };
    g.total += r.amount;
    m.set(pick(r), g);
  }
  for (const r of prev) {
    const g = m.get(pick(r)) ?? { total: 0, prev: 0 };
    g.prev += r.amount;
    m.set(pick(r), g);
  }
  return [...m.entries()]
    .map(([key, g]) => ({ key, total: round2(g.total), prev: round2(g.prev), budget: null }))
    .sort((a, b) => b.total - a.total || b.prev - a.prev);
}

export const pctChange = (now: number, prev: number) => (prev > 0 ? Math.round(((now - prev) / prev) * 100) : null);

/** The monthly spending report for month `key` ("2026-12"). */
export function buildReport(rows: ReportRow[], key: string, budgets: ReportBudget[] = [], today = todayISO()): MonthReport {
  const prevKey = shiftMonth(key, -1);
  const now = rows.filter((r) => monthKey(r.date) === key);
  const prev = rows.filter((r) => monthKey(r.date) === prevKey);
  const total = round2(now.reduce((s, r) => s + r.amount, 0));
  const prevTotal = round2(prev.reduce((s, r) => s + r.amount, 0));

  const catKey = (c: string | null) => (c?.trim() ? (categoryKey(c) ?? c.trim()) : "");
  const budgetFor = (k: string) => {
    const b = budgets.find((x) => x.category && catKey(x.category).toLowerCase() === k.toLowerCase());
    return b ? Number(b.monthly_amount) : null;
  };
  const byCategory = compare(now, prev, (r) => catKey(r.category)).map((g) => ({ ...g, budget: g.key ? budgetFor(g.key) : null }));
  // Categories with a budget but no spending yet still show, so the budget is visible.
  for (const b of budgets) {
    const k = catKey(b.category);
    if (k && !byCategory.some((g) => g.key.toLowerCase() === k.toLowerCase()))
      byCategory.push({ key: k, total: 0, prev: 0, budget: Number(b.monthly_amount) });
  }

  const current = monthKey(today) === key;
  const days = current ? Number(today.slice(8, 10)) : daysInMonth(key);
  const overall = budgets.find((b) => !b.category);

  return {
    key,
    prevKey,
    total,
    prevTotal,
    change: pctChange(total, prevTotal),
    count: now.length,
    days,
    perDay: round2(total / Math.max(1, days)),
    budget: overall ? Number(overall.monthly_amount) : null,
    byCategory,
    byStore: compare(now, prev, (r) => r.store?.trim() ?? "").filter((g) => g.key && g.total > 0),
    byPerson: compare(now, [], (r) => r.by ?? "").filter((g) => g.total > 0),
    top: [...now].sort((a, b) => b.amount - a.amount).slice(0, 5),
  };
}
