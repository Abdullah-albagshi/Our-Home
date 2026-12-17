"use client";

import { useEffect } from "react";
import { setBadgeSource } from "./app-badge";
import { useUserId } from "./auth";
import { reminderBadgeCount } from "./badge-count";
import { todayISO } from "./dates";
import { useBills, useDocuments, useMaintenance } from "./home-queries";
import { usePantry } from "./kitchen-queries";
import { useGroceries, useWarranties } from "./queries";
import { useTodos } from "./todos";

/** Keeps the "reminders" part of the app icon badge in step with the data while the app is open. */
export function useReminderBadge() {
  const userId = useUserId();
  const todos = useTodos();
  const bills = useBills();
  const maintenance = useMaintenance();
  const warranties = useWarranties();
  const documents = useDocuments();
  const pantry = usePantry();
  const groceries = useGroceries();
  const ready = todos.data && bills.data && maintenance.data;
  const count = ready
    ? reminderBadgeCount(
        {
          todos: todos.data!,
          bills: bills.data!,
          maintenance: maintenance.data!,
          warranties: warranties.data,
          documents: documents.data,
          pantry: pantry.data,
          groceries: groceries.data,
        },
        userId,
        todayISO(),
      )
    : null;
  useEffect(() => {
    if (count !== null) setBadgeSource("reminders", count);
  }, [count]);
}
