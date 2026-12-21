export type BillCycle = "weekly" | "monthly" | "quarterly" | "yearly" | "once";
export type EveryUnit = "day" | "week" | "month" | "year";

export interface Budget {
  id: string; household_id: string; category: string | null; monthly_amount: number; created_at: string
}

export interface Bill {
  id: string; household_id: string; name: string; provider: string | null; category: string | null
  amount: number | null; cycle: BillCycle; next_due: string; last_paid: string | null; notes: string | null
  active: boolean; remind_offsets: number[]; created_by: string | null; created_at: string
}

export interface MaintenanceTask {
  id: string; household_id: string; title: string; area: string | null; every_count: number
  every_unit: EveryUnit; last_done: string | null; next_due: string; notes: string | null; remind_offsets: number[]
  created_by: string | null; created_at: string
}

export interface RecurringGrocery {
  id: string; household_id: string; name: string; quantity: number | null; every_days: number
  next_on: string; active: boolean; created_by: string | null; created_at: string
}

export interface RecurringTodo {
  id: string; household_id: string; title: string; notes: string | null; assignee: string | null
  priority: import("./priority").Priority; every_days: number; next_on: string; active: boolean
  created_by: string | null; created_at: string; is_private: boolean
}

export interface HomeDocument {
  id: string; household_id: string; title: string; kind: import("./documents").DocumentKind
  holder: string | null; number: string | null; issue_date: string | null; expiry_date: string | null
  remind_days: number; remind_offsets: number[]; notes: string | null; created_by: string | null; created_at: string
}
