import type { Priority } from "./priority";

export type TodoPriority = Priority;

export interface Todo {
  id: string; household_id: string; title: string; notes: string | null; due_date: string | null
  assignee: string | null; priority: TodoPriority; remind_offsets: number[]; done: boolean; done_by: string | null; done_at: string | null
  created_by: string | null; created_at: string
  /** Only its creator can see it. */
  is_private: boolean
}

export type TodoInput = Pick<Todo, "title" | "notes" | "due_date" | "assignee" | "priority" | "remind_offsets" | "is_private">;

/** Open first: urgent first, then overdue/soonest due date, then newest. */
export function sortTodos(list: Todo[]): Todo[] {
  return [...list].sort((a, b) => {
    if (a.priority !== b.priority) return b.priority - a.priority;
    if (a.due_date !== b.due_date) {
      if (!a.due_date) return 1;
      if (!b.due_date) return -1;
      return a.due_date < b.due_date ? -1 : 1;
    }
    return a.created_at < b.created_at ? 1 : -1;
  });
}
