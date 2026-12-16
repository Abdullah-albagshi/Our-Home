export type TodoPriority = 0 | 1 | 2;

export interface Todo {
  id: string; household_id: string; title: string; notes: string | null; due_date: string | null
  assignee: string | null; priority: TodoPriority; done: boolean; done_by: string | null; done_at: string | null
  created_by: string | null; created_at: string
}

export type TodoInput = Pick<Todo, "title" | "notes" | "due_date" | "assignee" | "priority">;

/** Open first: overdue/soonest due date, then high priority, then newest. */
export function sortTodos(list: Todo[]): Todo[] {
  return [...list].sort((a, b) => {
    if (a.due_date !== b.due_date) {
      if (!a.due_date) return 1;
      if (!b.due_date) return -1;
      return a.due_date < b.due_date ? -1 : 1;
    }
    if (a.priority !== b.priority) return b.priority - a.priority;
    return a.created_at < b.created_at ? 1 : -1;
  });
}
