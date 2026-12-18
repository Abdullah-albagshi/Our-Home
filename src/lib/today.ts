/**
 * The Today card on Home: one list of what needs attention now, built from the
 * same rules as the app icon badge (see needsAttention in badge-count.ts), so the
 * card and the number on the icon always agree. No browser or Supabase imports,
 * so tests can load it.
 */
import { dayDiff, needsAttention } from "./badge-count";
import type { Bill, MaintenanceTask } from "./home-types";
import type { PantryItem } from "./kitchen";
import type { Todo } from "./todo-sort";
import type { GroceryItem, Warranty } from "./types";

export type TodayKind = "todo" | "bill" | "upkeep" | "warranty" | "document" | "pantry";

export interface TodayItem {
  kind: TodayKind;
  id: string;
  title: string;
  /** Days from today: negative = overdue or expired. */
  days: number;
  href: string;
  /** Extra text on the end side, such as a bill amount. */
  amount?: number | null;
  urgent?: boolean;
}

export interface TodaySummary {
  /** To-dos, bills and upkeep due today or overdue. */
  due: TodayItem[];
  /** Warranties, documents and pantry food about to expire (or expired documents). */
  expiring: TodayItem[];
  /** Urgent groceries still on the list, names only. */
  urgentGroceries: string[];
  unreadChat: number;
  /** Same as the app icon number. */
  total: number;
}

export interface TodayInputs {
  todos?: Todo[];
  bills?: Bill[];
  maintenance?: MaintenanceTask[];
  warranties?: Warranty[];
  documents?: { id: string; title: string; expiry_date: string | null }[];
  pantry?: PantryItem[];
  groceries?: GroceryItem[];
  unreadChat?: number;
}

const byDays = (a: TodayItem, b: TodayItem) => a.days - b.days || Number(!!b.urgent) - Number(!!a.urgent);

export function buildToday(data: TodayInputs, userId: string | null, today: string): TodaySummary {
  const n = needsAttention;
  const due: TodayItem[] = [
    ...(data.todos ?? [])
      .filter((t) => n.todo(t, userId, today))
      .map((t) => ({
        kind: "todo" as const,
        id: t.id,
        title: t.title,
        days: dayDiff(today, t.due_date!),
        href: "/todos",
        urgent: t.priority === 2,
      })),
    ...(data.bills ?? [])
      .filter((b) => n.bill(b, today))
      .map((b) => ({ kind: "bill" as const, id: b.id, title: b.name, days: dayDiff(today, b.next_due), href: "/bills", amount: b.amount })),
    ...(data.maintenance ?? [])
      .filter((m) => n.upkeep(m, today))
      .map((m) => ({ kind: "upkeep" as const, id: m.id, title: m.title, days: dayDiff(today, m.next_due), href: "/maintenance" })),
  ].sort(byDays);

  const expiring: TodayItem[] = [
    ...(data.warranties ?? [])
      .filter((w) => n.warranty(w, today))
      .map((w) => ({ kind: "warranty" as const, id: w.id, title: w.product, days: dayDiff(today, w.end_date), href: "/warranties" })),
    ...(data.documents ?? [])
      .filter((d) => n.document(d, today))
      .map((d) => ({ kind: "document" as const, id: d.id, title: d.title, days: dayDiff(today, d.expiry_date!), href: "/documents" })),
    ...(data.pantry ?? [])
      .filter((p) => n.pantry(p, today))
      .map((p) => ({ kind: "pantry" as const, id: p.id, title: p.name, days: dayDiff(today, p.expires_on!), href: "/pantry" })),
  ].sort(byDays);

  const urgentGroceries = (data.groceries ?? []).filter((g) => n.grocery(g)).map((g) => g.name);
  const unreadChat = data.unreadChat ?? 0;
  return {
    due,
    expiring,
    urgentGroceries,
    unreadChat,
    total: due.length + expiring.length + urgentGroceries.length + unreadChat,
  };
}
