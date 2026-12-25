/**
 * What the "reminders" part of the app icon badge counts, for one person: everything
 * that needs attention now.
 * - to-dos due today or overdue (theirs or for anyone; personal ones only for their owner)
 * - bills and home upkeep due today or overdue
 * - warranties ending in the next 7 days
 * - documents expiring in the next 7 days, or expired in the last 30
 * - pantry items expiring in the next 2 days (and not used up)
 * - urgent groceries still on the list
 * Shared by the app (while open) and the pushes (while closed). Unread chat is added on top.
 */

export const BADGE_WINDOW = { warranties: 7, documentsAhead: 7, documentsBehind: 30, pantry: 2 } as const;

export interface BadgeInputs {
  todos: ({ done: boolean; due_date: string | null } & TodoOwner)[];
  bills: { active: boolean; next_due: string }[];
  maintenance: { next_due: string }[];
  warranties?: { end_date: string }[];
  documents?: { expiry_date: string | null }[];
  pantry?: { expires_on: string | null; quantity: number | null }[];
  groceries?: { checked: boolean; priority: number; archived_at?: string | null }[];
}

export interface TodoOwner {
  assignee: string | null;
  is_private?: boolean;
  created_by?: string | null;
}

/** A personal to-do is only its owner's; a shared one is theirs if it's assigned to them or to anyone. */
export function isTodoFor(t: TodoOwner, userId: string | null): boolean {
  if (t.is_private) return !!userId && t.created_by === userId;
  return !t.assignee || t.assignee === userId;
}

export const dayDiff = (today: string, date: string) => Math.round((Date.parse(date) - Date.parse(today)) / 86_400_000);

/** One rule per kind of thing, shared with the Today card so it lists exactly what the badge counts. */
export const needsAttention = {
  todo: (t: BadgeInputs["todos"][number], userId: string | null, today: string) =>
    !t.done && !!t.due_date && t.due_date <= today && isTodoFor(t, userId),
  bill: (b: BadgeInputs["bills"][number], today: string) => b.active && b.next_due <= today,
  upkeep: (m: BadgeInputs["maintenance"][number], today: string) => m.next_due <= today,
  warranty: (w: { end_date: string }, today: string) => {
    const d = dayDiff(today, w.end_date);
    return d >= 0 && d <= BADGE_WINDOW.warranties;
  },
  document: (x: { expiry_date: string | null }, today: string) => {
    if (!x.expiry_date) return false;
    const d = dayDiff(today, x.expiry_date);
    return d >= -BADGE_WINDOW.documentsBehind && d <= BADGE_WINDOW.documentsAhead;
  },
  pantry: (p: { expires_on: string | null; quantity: number | null }, today: string) => {
    if (!p.expires_on || (p.quantity != null && Number(p.quantity) <= 0)) return false;
    const d = dayDiff(today, p.expires_on);
    return d >= 0 && d <= BADGE_WINDOW.pantry;
  },
  grocery: (g: { checked: boolean; priority: number; archived_at?: string | null }) =>
    !g.checked && !g.archived_at && g.priority === 2,
};

export function reminderBadgeCount(data: BadgeInputs, userId: string | null, today: string): number {
  const n = needsAttention;
  return (
    data.todos.filter((t) => n.todo(t, userId, today)).length +
    data.bills.filter((b) => n.bill(b, today)).length +
    data.maintenance.filter((m) => n.upkeep(m, today)).length +
    (data.warranties ?? []).filter((w) => n.warranty(w, today)).length +
    (data.documents ?? []).filter((x) => n.document(x, today)).length +
    (data.pantry ?? []).filter((p) => n.pantry(p, today)).length +
    (data.groceries ?? []).filter((g) => n.grocery(g)).length
  );
}
