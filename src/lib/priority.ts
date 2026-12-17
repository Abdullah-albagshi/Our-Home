/** How much something is needed, shared by groceries and to-dos: 0 whenever, 1 normal, 2 urgent. */
export type Priority = 0 | 1 | 2;

export const PRIORITIES: Priority[] = [2, 1, 0];

/** i18n key for each level. */
export const priorityKey = { 0: "priority.low", 1: "priority.normal", 2: "priority.high" } as const;

/** Open grocery items: urgent first, whenever last; newest first within a level. */
export function sortByPriority<T extends { priority: Priority; created_at: string }>(list: T[]): T[] {
  return [...list].sort((a, b) => {
    if (a.priority !== b.priority) return b.priority - a.priority;
    return a.created_at < b.created_at ? 1 : -1;
  });
}
