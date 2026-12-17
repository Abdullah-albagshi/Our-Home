/**
 * What the "reminders" part of the app icon badge counts, for one person: everything
 * that needs attention now.
 * - to-dos due today or overdue (theirs or for anyone)
 * - bills and home upkeep due today or overdue
 * - warranties ending in the next 7 days
 * - documents expiring in the next 7 days, or expired in the last 30
 * - pantry items expiring in the next 2 days (and not used up)
 * - urgent groceries still on the list
 * Shared by the app (while open) and the pushes (while closed). Unread chat is added on top.
 */

export const BADGE_WINDOW = { warranties: 7, documentsAhead: 7, documentsBehind: 30, pantry: 2 } as const;

export interface BadgeInputs {
  todos: { done: boolean; due_date: string | null; assignee: string | null }[];
  bills: { active: boolean; next_due: string }[];
  maintenance: { next_due: string }[];
  warranties?: { end_date: string }[];
  documents?: { expiry_date: string | null }[];
  pantry?: { expires_on: string | null; quantity: number | null }[];
  groceries?: { checked: boolean; priority: number; archived_at?: string | null }[];
}

const dayDiff = (today: string, date: string) => Math.round((Date.parse(date) - Date.parse(today)) / 86_400_000);

export function reminderBadgeCount(data: BadgeInputs, userId: string | null, today: string): number {
  const todos = data.todos.filter(
    (t) => !t.done && t.due_date && t.due_date <= today && (!t.assignee || t.assignee === userId),
  ).length;
  const bills = data.bills.filter((b) => b.active && b.next_due <= today).length;
  const upkeep = data.maintenance.filter((m) => m.next_due <= today).length;
  const warranties = (data.warranties ?? []).filter((w) => {
    const d = dayDiff(today, w.end_date);
    return d >= 0 && d <= BADGE_WINDOW.warranties;
  }).length;
  const documents = (data.documents ?? []).filter((x) => {
    if (!x.expiry_date) return false;
    const d = dayDiff(today, x.expiry_date);
    return d >= -BADGE_WINDOW.documentsBehind && d <= BADGE_WINDOW.documentsAhead;
  }).length;
  const pantry = (data.pantry ?? []).filter((p) => {
    if (!p.expires_on || (p.quantity != null && Number(p.quantity) <= 0)) return false;
    const d = dayDiff(today, p.expires_on);
    return d >= 0 && d <= BADGE_WINDOW.pantry;
  }).length;
  const groceries = (data.groceries ?? []).filter((g) => !g.checked && !g.archived_at && g.priority === 2).length;
  return todos + bills + upkeep + warranties + documents + pantry + groceries;
}
