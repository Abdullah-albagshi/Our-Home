import type { Priority } from "./priority";

export interface Household { id: string; name: string; join_code: string; currency: string; month_start_day?: number }
export type MemberRole = "admin" | "member";
export interface Member { household_id: string; user_id: string; display_name: string; avatar_path?: string | null; role: MemberRole }

export interface GroceryItem {
  id: string; household_id: string; name: string; quantity: number | null; unit: string | null
  category: string | null; note: string | null; checked: boolean; price: number | null
  added_by: string | null; checked_by: string | null; created_at: string; checked_at: string | null
  archived_at: string | null; priority: Priority
  brand: string | null; photo_path: string | null
}

export interface Purchase {
  id: string; household_id: string; title: string; store: string | null; purchased_on: string
  amount: number; currency: string; category: string | null; notes: string | null
  created_by: string | null; created_at: string
  source: "manual" | "apple_pay" | string; external_ref: string | null
  location_name: string | null; latitude: number | null; longitude: number | null
}

export interface ApiToken {
  id: string; name: string; created_at: string; last_used_at: string | null; revoked_at: string | null
}

export interface Attachment {
  id: string; household_id: string; purchase_id: string | null; warranty_id: string | null; document_id?: string | null
  storage_path: string; file_name: string | null; mime_type: string | null
}

export interface Warranty {
  id: string; household_id: string; purchase_id: string | null; product: string; brand: string | null
  serial_number: string | null; start_date: string; duration_months: number | null; end_date: string
  provider: string | null; notes: string | null; remind_offsets: number[]; created_by: string | null; created_at: string
}
