"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useUserId } from "./auth";
import { notifyHousehold } from "./push/client";
import { qk, useHousehold } from "./queries";
import { db } from "./supabase";

export { sortTodos, type Todo, type TodoInput, type TodoPriority } from "./todo-sort";
import type { Todo, TodoInput } from "./todo-sort";

export function useTodos() {
  const household = useHousehold();
  return useQuery({
    queryKey: qk.todos(household.id),
    queryFn: async () => {
      const { data, error } = await db()
        .from("todos")
        .select("*")
        .eq("household_id", household.id)
        .order("created_at", { ascending: false });
      if (error) throw error;
      return data as Todo[];
    },
  });
}

export function useSaveTodo() {
  const household = useHousehold();
  const userId = useUserId();
  const client = useQueryClient();
  return useMutation({
    mutationFn: async (v: { id?: string; previousAssignee?: string | null; values: TodoInput }) => {
      if (v.id) {
        const { error } = await db().from("todos").update(v.values).eq("id", v.id);
        if (error) throw error;
        // Re-assigned to someone else: let them know.
        if (v.values.assignee && v.values.assignee !== v.previousAssignee && v.values.assignee !== userId) {
          void notifyHousehold({ event: "todo_assigned", todoId: v.id });
        }
        return v.id;
      }
      const { data, error } = await db()
        .from("todos")
        .insert({ ...v.values, household_id: household.id, created_by: userId })
        .select("id")
        .single();
      if (error) throw error;
      // A personal to-do is nobody else's business.
      if (!v.values.is_private) void notifyHousehold({ event: "todo_assigned", todoId: data.id as string });
      return data.id as string;
    },
    onSettled: () => client.invalidateQueries({ queryKey: qk.todos(household.id) }),
  });
}

export function useToggleTodo() {
  const household = useHousehold();
  const userId = useUserId();
  const client = useQueryClient();
  const key = qk.todos(household.id);
  return useMutation({
    mutationFn: async (todo: Todo) => {
      const done = !todo.done;
      const { error } = await db()
        .from("todos")
        .update({ done, done_by: done ? userId : null, done_at: done ? new Date().toISOString() : null })
        .eq("id", todo.id);
      if (error) throw error;
      if (done && !todo.is_private) void notifyHousehold({ event: "todo_done", todoId: todo.id });
    },
    onMutate: async (todo) => {
      await client.cancelQueries({ queryKey: key });
      const prev = client.getQueryData<Todo[]>(key);
      client.setQueryData<Todo[]>(key, (list) =>
        list?.map((t) =>
          t.id === todo.id
            ? { ...t, done: !t.done, done_by: !t.done ? userId : null, done_at: !t.done ? new Date().toISOString() : null }
            : t,
        ),
      );
      return { prev };
    },
    onError: (_e, _t, ctx) => client.setQueryData(key, ctx?.prev),
    onSettled: () => client.invalidateQueries({ queryKey: key }),
  });
}

export function useDeleteTodo() {
  const household = useHousehold();
  const client = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await db().from("todos").delete().eq("id", id);
      if (error) throw error;
    },
    onSettled: () => client.invalidateQueries({ queryKey: qk.todos(household.id) }),
  });
}

export function useClearDoneTodos() {
  const household = useHousehold();
  const client = useQueryClient();
  return useMutation({
    mutationFn: async () => {
      const { error } = await db().from("todos").delete().eq("household_id", household.id).eq("done", true);
      if (error) throw error;
    },
    onSettled: () => client.invalidateQueries({ queryKey: qk.todos(household.id) }),
  });
}
