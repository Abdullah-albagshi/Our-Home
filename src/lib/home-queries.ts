"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect } from "react";
import { useUserId } from "./auth";
import { todayISO } from "./dates";
import type { Bill, Budget, MaintenanceTask, RecurringGrocery } from "./home-types";
import { qk, useHousehold } from "./queries";
import { nextBillDue, nextMaintenanceDue } from "./schedule";
import { db, RECEIPTS_BUCKET, supabase } from "./supabase";

type Table = "budgets" | "bills" | "maintenance_tasks" | "recurring_groceries";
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

// ---------------------------------------------------------------- live sync for the tables above
export function useHomeRealtimeSync() {
  const household = useHousehold();
  const client = useQueryClient();
  useEffect(() => {
    if (!supabase) return;
    const filter = `household_id=eq.${household.id}`;
    const tables: (Table | "members")[] = ["budgets", "bills", "maintenance_tasks", "recurring_groceries", "members"];
    let channel = supabase.channel(`household-home:${household.id}`);
    for (const table of tables) {
      channel = channel.on("postgres_changes", { event: "*", schema: "public", table, filter }, () =>
        client.invalidateQueries({ queryKey: table === "members" ? qk.members(household.id) : homeKey(table, household.id) }),
      );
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
