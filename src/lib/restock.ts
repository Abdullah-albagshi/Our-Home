import type { GroceryItem } from "./types";

/** Names are matched the way the database does it: trimmed and case-insensitive. */
export const sameName = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();

/** True when the item is already on the list and not yet bought. */
export function onGroceryList(groceries: GroceryItem[] | undefined, name: string): boolean {
  return (groceries ?? []).some((g) => !g.checked && !g.archived_at && sameName(g.name, name));
}

/** At or below the "running low" amount (finished, when no amount is set). */
export function isRunningLow(quantity: number | null, lowAt: number | null): boolean {
  return quantity != null && quantity <= (lowAt ?? 0);
}

/** True only on the step that takes it from above the low mark to at or below it. */
export function crossedLow(before: number | null, after: number | null, lowAt: number | null): boolean {
  return !isRunningLow(before, lowAt) && isRunningLow(after, lowAt);
}

/** Preset repeat schedules, in days. Anything else is a custom "every N days". */
export const REPEAT_PRESETS = [7, 14, 30] as const;

/** Repeat choices for household tasks, which can be daily or a few months apart. */
export const TASK_REPEAT_PRESETS = [1, 3, 7, 14, 30, 90] as const;
