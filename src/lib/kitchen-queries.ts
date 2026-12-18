"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect } from "react";
import { useUserId } from "./auth";
import { addDays } from "./dates";
import type { Meal, MealPlanEntry, PantryItem } from "./kitchen";
import { useHousehold } from "./queries";
import { db, supabase } from "./supabase";

type Table = "pantry_items" | "meals" | "meal_plan";
const key = (table: Table, householdId: string) => [table, householdId] as const;

function useRows<T>(table: Table, order: string) {
  const household = useHousehold();
  return useQuery({
    queryKey: key(table, household.id),
    queryFn: async () => {
      const { data, error } = await db().from(table).select("*").eq("household_id", household.id).order(order);
      if (error) throw error;
      return data as T[];
    },
  });
}

function useSave<T extends { id: string }>(table: Table) {
  const household = useHousehold();
  const userId = useUserId();
  const client = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, ...values }: Partial<T> & { id?: string }) => {
      if (id) {
        const { error } = await db().from(table).update(values as Record<string, unknown>).eq("id", id);
        if (error) throw error;
      } else {
        const { error } = await db().from(table).insert({ ...values, household_id: household.id, created_by: userId });
        if (error) throw error;
      }
    },
    onSettled: () => client.invalidateQueries({ queryKey: key(table, household.id) }),
  });
}

/** Deletes at once on screen and puts the row back if the delete fails. */
function useRemove<T extends { id: string }>(table: Table) {
  const household = useHousehold();
  const client = useQueryClient();
  const k = key(table, household.id);
  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await db().from(table).delete().eq("id", id);
      if (error) throw error;
    },
    // setQueriesData also covers keys under this one (the meal plan is cached per week).
    onMutate: async (id) => {
      await client.cancelQueries({ queryKey: k });
      const previous = client.getQueriesData<T[]>({ queryKey: k });
      client.setQueriesData<T[]>({ queryKey: k }, (rows) => rows?.filter((r) => r.id !== id));
      return { previous };
    },
    onError: (_e, _id, ctx) => ctx?.previous.forEach(([qk, rows]) => client.setQueryData(qk, rows)),
    onSettled: () => client.invalidateQueries({ queryKey: k }),
  });
}

/** Puts a deleted row back (for "Undo"). */
export function useRestoreKitchenRow(table: Table) {
  const household = useHousehold();
  const client = useQueryClient();
  return useMutation({
    mutationFn: async (row: { id: string }) => {
      const { error } = await db().from(table).insert(row);
      if (error) throw error;
    },
    onSettled: () => client.invalidateQueries({ queryKey: key(table, household.id) }),
  });
}

// ---------------------------------------------------------------- pantry
export const usePantry = () => useRows<PantryItem>("pantry_items", "name");
export const useSavePantryItem = () => useSave<PantryItem>("pantry_items");
export const useDeletePantryItem = () => useRemove<PantryItem>("pantry_items");

/** Adds several pantry items at once (moving bought groceries in). */
export function useAddPantryItems() {
  const household = useHousehold();
  const userId = useUserId();
  const client = useQueryClient();
  return useMutation({
    mutationFn: async (
      items: Omit<PantryItem, "id" | "household_id" | "created_by" | "created_at" | "remind_offsets" | "auto_list" | "low_at">[],
    ) => {
      if (!items.length) return;
      const { error } = await db()
        .from("pantry_items")
        .insert(items.map((i) => ({ ...i, household_id: household.id, created_by: userId })));
      if (error) throw error;
    },
    onSettled: () => client.invalidateQueries({ queryKey: key("pantry_items", household.id) }),
  });
}

/** Changes the quantity by a step, optimistically. */
export function useSetPantryQuantity() {
  const household = useHousehold();
  const client = useQueryClient();
  const k = key("pantry_items", household.id);
  return useMutation({
    mutationFn: async ({ id, quantity }: { id: string; quantity: number | null }) => {
      const { error } = await db().from("pantry_items").update({ quantity }).eq("id", id);
      if (error) throw error;
    },
    onMutate: async ({ id, quantity }) => {
      await client.cancelQueries({ queryKey: k });
      const previous = client.getQueryData<PantryItem[]>(k);
      client.setQueryData<PantryItem[]>(k, (rows) => rows?.map((r) => (r.id === id ? { ...r, quantity } : r)));
      return { previous };
    },
    onError: (_e, _v, ctx) => client.setQueryData(k, ctx?.previous),
    onSettled: () => client.invalidateQueries({ queryKey: k }),
  });
}

// ---------------------------------------------------------------- own dishes
export const useMeals = () => useRows<Meal>("meals", "name");
export const useSaveMeal = () => useSave<Meal>("meals");
export const useDeleteMeal = () => useRemove<Meal>("meals");

// ---------------------------------------------------------------- meal plan
/** Plan entries for the 7 days from `start`. */
export function useMealPlan(start: string) {
  const household = useHousehold();
  return useQuery({
    queryKey: [...key("meal_plan", household.id), start],
    queryFn: async () => {
      const { data, error } = await db()
        .from("meal_plan")
        .select("*")
        .eq("household_id", household.id)
        .gte("day", start)
        .lte("day", addDays(start, 6))
        .order("created_at");
      if (error) throw error;
      return data as MealPlanEntry[];
    },
  });
}
export const useSavePlanEntry = () => useSave<MealPlanEntry>("meal_plan");
export const useDeletePlanEntry = () => useRemove<MealPlanEntry>("meal_plan");

// ---------------------------------------------------------------- live sync between the two phones
export function useKitchenRealtimeSync() {
  const household = useHousehold();
  const client = useQueryClient();
  useEffect(() => {
    if (!supabase) return;
    const filter = `household_id=eq.${household.id}`;
    let channel = supabase.channel(`household-kitchen:${household.id}`);
    for (const table of ["pantry_items", "meals", "meal_plan"] as Table[]) {
      channel = channel.on("postgres_changes", { event: "*", schema: "public", table, filter }, () =>
        client.invalidateQueries({ queryKey: key(table, household.id) }),
      );
    }
    channel.subscribe();
    return () => {
      void supabase?.removeChannel(channel);
    };
  }, [client, household.id]);
}
