"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect } from "react";
import { useUserId } from "./auth";
import { todayISO } from "./dates";
import type { Bill, Budget, HomeDocument, MaintenanceTask, RecurringGrocery, RecurringTodo } from "./home-types";
import { qk, uploadFiles, useHousehold } from "./queries";
import { nextBillDue, nextMaintenanceDue } from "./schedule";
import { db, RECEIPTS_BUCKET, supabase } from "./supabase";
import type { MemberRole } from "./types";

type Table = "budgets" | "bills" | "maintenance_tasks" | "recurring_groceries" | "recurring_todos" | "documents";
interface Row {
  id: string;
}

const homeKey = (table: Table, householdId: string) => [table, householdId] as const;

function useTable<T extends Row>(table: Table, order: string, ascending = true) {
  const household = useHousehold();
  return useQuery({
    queryKey: homeKey(table, household.id),
    queryFn: async () => {
      const { data, error } = await db()
        .from(table)
        .select("*")
        .eq("household_id", household.id)
        .order(order, { ascending });
      if (error) throw error;
      return data as T[];
    },
  });
}

/** Insert (no id) or update (with id) a row of a household table. */
function useSaveRow<T extends Row>(table: Table) {
  const household = useHousehold();
  const userId = useUserId();
  const client = useQueryClient();
  const withCreator = table !== "budgets";
  return useMutation({
    mutationFn: async ({ id, ...values }: Partial<T> & { id?: string }) => {
      if (id) {
        const { error } = await db().from(table).update(values as Record<string, unknown>).eq("id", id);
        if (error) throw error;
      } else {
        const row = { ...values, household_id: household.id, ...(withCreator ? { created_by: userId } : {}) };
        const { error } = await db().from(table).insert(row);
        if (error) throw error;
      }
    },
    onSettled: () => client.invalidateQueries({ queryKey: homeKey(table, household.id) }),
  });
}

/** Deletes optimistically, so the row disappears at once and comes back if it fails. */
function useDeleteRow<T extends Row>(table: Table) {
  const household = useHousehold();
  const client = useQueryClient();
  const key = homeKey(table, household.id);
  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await db().from(table).delete().eq("id", id);
      if (error) throw error;
    },
    onMutate: async (id) => {
      await client.cancelQueries({ queryKey: key });
      const previous = client.getQueryData<T[]>(key);
      client.setQueryData<T[]>(key, (rows) => rows?.filter((r) => r.id !== id));
      return { previous };
    },
    onError: (_e, _id, ctx) => client.setQueryData(key, ctx?.previous),
    onSettled: () => client.invalidateQueries({ queryKey: key }),
  });
}

/** Restores a deleted row (for "Undo"). */
export function useRestoreRow(table: Table) {
  const household = useHousehold();
  const client = useQueryClient();
  return useMutation({
    mutationFn: async (row: Row) => {
      const { error } = await db().from(table).insert(row);
      if (error) throw error;
    },
    onSettled: () => client.invalidateQueries({ queryKey: homeKey(table, household.id) }),
  });
}

// ---------------------------------------------------------------- budgets
export const useBudgets = () => useTable<Budget>("budgets", "created_at");
export const useSaveBudget = () => useSaveRow<Budget>("budgets");
export const useDeleteBudget = () => useDeleteRow<Budget>("budgets");

// ---------------------------------------------------------------- bills
export const useBills = () => useTable<Bill>("bills", "next_due");
export const useSaveBill = () => useSaveRow<Bill>("bills");
export const useDeleteBill = () => useDeleteRow<Bill>("bills");

/** Marks a bill paid: logs it as a purchase (when it has an amount) and moves the due date on. */
export function usePayBill() {
  const household = useHousehold();
  const userId = useUserId();
  const client = useQueryClient();
  return useMutation({
    mutationFn: async ({ bill, amount }: { bill: Bill; amount: number | null }) => {
      const today = todayISO();
      if (amount && amount > 0) {
        const { error } = await db().from("purchases").insert({
          household_id: household.id,
          title: bill.name,
          store: bill.provider,
          category: bill.category ?? "Bills",
          amount,
          currency: household.currency,
          purchased_on: today,
          created_by: userId,
          source: "bill",
        });
        if (error) throw error;
      }
      const next = nextBillDue(bill.next_due, bill.cycle);
      const { error } = await db()
        .from("bills")
        .update(next ? { last_paid: today, next_due: next } : { last_paid: today, active: false })
        .eq("id", bill.id);
      if (error) throw error;
    },
    onSettled: () => {
      client.invalidateQueries({ queryKey: homeKey("bills", household.id) });
      client.invalidateQueries({ queryKey: qk.purchases(household.id) });
    },
  });
}

// ---------------------------------------------------------------- maintenance
export const useMaintenance = () => useTable<MaintenanceTask>("maintenance_tasks", "next_due");
export const useSaveMaintenance = () => useSaveRow<MaintenanceTask>("maintenance_tasks");
export const useDeleteMaintenance = () => useDeleteRow<MaintenanceTask>("maintenance_tasks");

export function useMarkMaintenanceDone() {
  const household = useHousehold();
  const client = useQueryClient();
  return useMutation({
    mutationFn: async (task: MaintenanceTask) => {
      const today = todayISO();
      const { error } = await db()
        .from("maintenance_tasks")
        .update({ last_done: today, next_due: nextMaintenanceDue(today, task.every_count, task.every_unit) })
        .eq("id", task.id);
      if (error) throw error;
    },
    onSettled: () => client.invalidateQueries({ queryKey: homeKey("maintenance_tasks", household.id) }),
  });
}

// ---------------------------------------------------------------- recurring groceries
export const useRecurringGroceries = () => useTable<RecurringGrocery>("recurring_groceries", "name");
export const useSaveRecurring = () => useSaveRow<RecurringGrocery>("recurring_groceries");
export const useDeleteRecurring = () => useDeleteRow<RecurringGrocery>("recurring_groceries");

/** On app open: put due recurring items back on the grocery list. Ignores errors (e.g. before the migration runs). */
export function useRestockRecurring() {
  const household = useHousehold();
  const client = useQueryClient();
  useEffect(() => {
    void db()
      .rpc("restock_recurring_groceries")
      .then(({ data, error }) => {
        if (!error && data) {
          client.invalidateQueries({ queryKey: qk.groceries(household.id) });
          client.invalidateQueries({ queryKey: homeKey("recurring_groceries", household.id) });
        }
      });
  }, [client, household.id]);
}

/** Puts due recurring items on the list right away (after adding or editing one due today). */
export function useRestockNow() {
  const household = useHousehold();
  const client = useQueryClient();
  return useMutation({
    mutationFn: async () => {
      const { data, error } = await db().rpc("restock_recurring_groceries");
      if (error) throw error;
      return data as number;
    },
    onSettled: () => {
      client.invalidateQueries({ queryKey: qk.groceries(household.id) });
      client.invalidateQueries({ queryKey: homeKey("recurring_groceries", household.id) });
    },
  });
}

/** The repeat rule for a grocery name, if there is one (names compared trimmed, any case). */
export function useRepeatFor(name: string) {
  const rules = useRecurringGroceries();
  const key = name.trim().toLowerCase();
  return rules.data?.find((r) => r.name.trim().toLowerCase() === key);
}

// ---------------------------------------------------------------- repeating to-dos
export const useRecurringTodos = () => useTable<RecurringTodo>("recurring_todos", "next_on");
export const useSaveRecurringTodo = () => useSaveRow<RecurringTodo>("recurring_todos");
export const useDeleteRecurringTodo = () => useDeleteRow<RecurringTodo>("recurring_todos");

/** On app open: add repeating to-dos that are due. Ignores errors (e.g. before the migration runs). */
export function useRestockTodos() {
  const household = useHousehold();
  const client = useQueryClient();
  useEffect(() => {
    void db()
      .rpc("restock_recurring_todos")
      .then(({ data, error }) => {
        if (!error && data) {
          client.invalidateQueries({ queryKey: qk.todos(household.id) });
          client.invalidateQueries({ queryKey: homeKey("recurring_todos", household.id) });
        }
      });
  }, [client, household.id]);
}

/** Adds due repeating to-dos right away (after adding or editing one due today). */
export function useRestockTodosNow() {
  const household = useHousehold();
  const client = useQueryClient();
  return useMutation({
    mutationFn: async () => {
      const { data, error } = await db().rpc("restock_recurring_todos");
      if (error) throw error;
      return data as number;
    },
    onSettled: () => {
      client.invalidateQueries({ queryKey: qk.todos(household.id) });
      client.invalidateQueries({ queryKey: homeKey("recurring_todos", household.id) });
    },
  });
}

/** The repeat rule for a to-do title, if there is one (titles compared trimmed, any case). */
export function useTodoRepeatFor(title: string, isPrivate = false) {
  const rules = useRecurringTodos();
  const key = title.trim().toLowerCase();
  return key ? rules.data?.find((r) => r.title.trim().toLowerCase() === key && r.is_private === isPrivate) : undefined;
}

// ---------------------------------------------------------------- documents and renewals
// Ordered by expiry, so the next one to renew comes first; ones that never expire go last.
export const useDocuments = () => useTable<HomeDocument>("documents", "expiry_date");

export type DocumentInput = Omit<HomeDocument, "id" | "household_id" | "created_by" | "created_at">;

export function useSaveDocument() {
  const household = useHousehold();
  const userId = useUserId();
  const client = useQueryClient();
  return useMutation({
    mutationFn: async (v: { id?: string; values: DocumentInput; files: File[] }) => {
      let id = v.id;
      if (id) {
        const { error } = await db().from("documents").update(v.values).eq("id", id);
        if (error) throw error;
      } else {
        const { data, error } = await db()
          .from("documents")
          .insert({ ...v.values, household_id: household.id, created_by: userId })
          .select("id")
          .single();
        if (error) throw error;
        id = data.id as string;
      }
      if (v.files.length) await uploadFiles(household.id, userId, { kind: "document", id }, v.files);
      return id;
    },
    onSettled: () => {
      client.invalidateQueries({ queryKey: homeKey("documents", household.id) });
      client.invalidateQueries({ queryKey: ["attachments"] });
    },
  });
}

export function useDeleteDocument() {
  const household = useHousehold();
  const client = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      const { data } = await db().from("attachments").select("storage_path").eq("document_id", id);
      if (data?.length) await db().storage.from(RECEIPTS_BUCKET).remove(data.map((a) => a.storage_path));
      const { error } = await db().from("documents").delete().eq("id", id);
      if (error) throw error;
    },
    onSettled: () => client.invalidateQueries({ queryKey: homeKey("documents", household.id) }),
  });
}

// ---------------------------------------------------------------- live sync for the tables above
export function useHomeRealtimeSync() {
  const household = useHousehold();
  const client = useQueryClient();
  useEffect(() => {
    if (!supabase) return;
    const filter = `household_id=eq.${household.id}`;
    const tables: (Table | "members")[] = ["budgets", "bills", "maintenance_tasks", "recurring_groceries", "recurring_todos", "documents", "members"];
    let channel = supabase.channel(`household-home:${household.id}`);
    for (const table of tables) {
      channel = channel.on("postgres_changes", { event: "*", schema: "public", table, filter }, () => {
        client.invalidateQueries({ queryKey: table === "members" ? qk.members(household.id) : homeKey(table, household.id) });
        // A role change changes what this person can do in the app.
        if (table === "members") client.invalidateQueries({ queryKey: ["membership"] });
      });
    }
    channel.subscribe();
    return () => {
      void supabase?.removeChannel(channel);
    };
  }, [client, household.id]);
}

// ---------------------------------------------------------------- profile and home

export function useUpdateProfile() {
  const household = useHousehold();
  const userId = useUserId();
  const client = useQueryClient();
  return useMutation({
    mutationFn: async (v: { displayName?: string; avatar?: Blob | null }) => {
      const patch: Record<string, unknown> = {};
      if (v.displayName != null) patch.display_name = v.displayName;
      if (v.avatar !== undefined) {
        const old = await db().from("members").select("avatar_path").eq("user_id", userId!).maybeSingle();
        const oldPath = (old.data as { avatar_path?: string | null } | null)?.avatar_path;
        if (v.avatar) {
          const path = `${household.id}/avatars/${userId}-${Date.now()}.jpg`;
          const up = await db().storage.from(RECEIPTS_BUCKET).upload(path, v.avatar, { contentType: "image/jpeg" });
          if (up.error) throw up.error;
          patch.avatar_path = path;
        } else patch.avatar_path = null;
        if (oldPath) void db().storage.from(RECEIPTS_BUCKET).remove([oldPath]);
      }
      const { error } = await db().from("members").update(patch).eq("user_id", userId!).eq("household_id", household.id);
      if (error) throw error;
    },
    onSettled: () => {
      client.invalidateQueries({ queryKey: qk.members(household.id) });
      client.invalidateQueries({ queryKey: ["membership"] });
    },
  });
}

export function useRenameHousehold() {
  const household = useHousehold();
  const client = useQueryClient();
  return useMutation({
    mutationFn: async (name: string) => {
      const { error } = await db().from("households").update({ name }).eq("id", household.id);
      if (error) throw error;
    },
    onSettled: () => client.invalidateQueries({ queryKey: ["membership"] }),
  });
}

export function useSetMonthStart() {
  const household = useHousehold();
  const client = useQueryClient();
  return useMutation({
    mutationFn: async (day: number) => {
      const { error } = await db().from("households").update({ month_start_day: day }).eq("id", household.id);
      if (error) throw error;
    },
    // Awaited, so the picker closes on the new totals instead of flashing the old ones.
    onSettled: () => client.invalidateQueries({ queryKey: ["membership"] }),
  });
}

export function useRegenerateJoinCode() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: async () => {
      const { data, error } = await db().rpc("regenerate_join_code");
      if (error) throw error;
      return data as string;
    },
    onSettled: () => client.invalidateQueries({ queryKey: ["membership"] }),
  });
}

/** Admins only: make a member an admin, or an admin a member (the home keeps one admin). */
export function useSetMemberRole() {
  const household = useHousehold();
  const client = useQueryClient();
  return useMutation({
    mutationFn: async (v: { userId: string; role: MemberRole }) => {
      const { error } = await db().rpc("set_member_role", { p_user: v.userId, p_role: v.role });
      if (error) throw error;
    },
    onSettled: () => {
      client.invalidateQueries({ queryKey: qk.members(household.id) });
      client.invalidateQueries({ queryKey: ["membership"] });
    },
  });
}

/** Admins only: take someone out of the home. Their account stays; they can join again with an invite. */
export function useRemoveMember() {
  const household = useHousehold();
  const client = useQueryClient();
  return useMutation({
    mutationFn: async (userId: string) => {
      const { error } = await db().rpc("remove_member", { p_user: userId });
      if (error) throw error;
    },
    onSettled: () => {
      client.invalidateQueries({ queryKey: qk.members(household.id) });
      // Their shared to-dos went back to "anyone".
      client.invalidateQueries({ queryKey: qk.todos(household.id) });
      client.invalidateQueries({ queryKey: homeKey("recurring_todos", household.id) });
    },
  });
}

/** Shrinks a photo to a 256px square JPEG before upload. */
export async function squareAvatar(file: File, size = 256): Promise<Blob> {
  const bitmap = await createImageBitmap(file);
  const side = Math.min(bitmap.width, bitmap.height);
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = size;
  canvas.getContext("2d")!.drawImage(bitmap, (bitmap.width - side) / 2, (bitmap.height - side) / 2, side, side, 0, 0, size, size);
  return new Promise((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("image"))), "image/jpeg", 0.85),
  );
}
