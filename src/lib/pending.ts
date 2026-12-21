"use client";

import { useIsMutating, useMutationState, type Mutation } from "@tanstack/react-query";
import { useEffect, useState } from "react";

/** Mutations the app runs by itself (marking things read, sending chat), which have their own feedback. */
export const SILENT = { silent: true } as const;

const visible = (m: Mutation) => !m.meta?.silent;

/** Row ids a mutation's input points at: an id string, `{ id }`, or `{ item: { id } }`-style wrappers. */
export function idsOf(variables: unknown): string[] {
  if (typeof variables === "string") return [variables];
  if (!variables || typeof variables !== "object") return [];
  const v = variables as Record<string, unknown>;
  const ids: string[] = [];
  if (typeof v.id === "string") ids.push(v.id);
  for (const value of Object.values(v)) {
    if (value && typeof value === "object" && typeof (value as { id?: unknown }).id === "string") {
      ids.push((value as { id: string }).id);
    }
  }
  return ids;
}

/** Ids of rows that are being saved, deleted or ticked right now, so their row can show a spinner. */
export function usePendingIds(): Set<string> {
  const vars = useMutationState({ filters: { status: "pending", predicate: visible }, select: (m) => m.state.variables });
  return new Set(vars.flatMap(idsOf));
}

/** Inputs of pending mutations with this key, e.g. grocery items still on their way to the server. */
export function usePendingInputs<T>(mutationKey: readonly unknown[]): T[] {
  return useMutationState({
    filters: { mutationKey: [...mutationKey], status: "pending" },
    select: (m) => m.state.variables as T,
  });
}

/** True while anything is being saved, after a short delay so instant saves don't flash. */
export function useSaving(delay = 250): boolean {
  const busy = useIsMutating({ predicate: visible }) > 0;
  const [shown, setShown] = useState(false);
  useEffect(() => {
    if (!busy) return;
    const timer = setTimeout(() => setShown(true), delay);
    return () => {
      clearTimeout(timer);
      setShown(false);
    };
  }, [busy, delay]);
  return busy && shown;
}
