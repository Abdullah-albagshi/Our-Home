/**
 * What the "reminders" part of the app icon badge counts, for one person: open to-dos
 * due today or overdue (theirs or for anyone), plus bills and home upkeep due today or
 * overdue. Shared by the app (while open) and the daily reminders push (while closed).
 */

export interface BadgeInputs {
  todos: { done: boolean; due_date: string | null; assignee: string | null }[];
  bills: { active: boolean; next_due: string }[];
  maintenance: { next_due: string }[];
}

export function reminderBadgeCount(data: BadgeInputs, userId: string | null, today: string): number {
  const todos = data.todos.filter(
    (t) => !t.done && t.due_date && t.due_date <= today && (!t.assignee || t.assignee === userId),
  ).length;
  const bills = data.bills.filter((b) => b.active && b.next_due <= today).length;
  const upkeep = data.maintenance.filter((m) => m.next_due <= today).length;
  return todos + bills + upkeep;
}
