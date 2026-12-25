"use client";

import { QueryClient, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect } from "react";
import { useUserId } from "./auth";
import i18n from "./i18n";
import { pantryRowForBought } from "./kitchen";
import { todayISO } from "./dates";
import { estimatedPrice } from "./grocery-catalog";
import { notifyHousehold } from "./push/client";
import { db, RECEIPTS_BUCKET, supabase } from "./supabase";
import { toast } from "./toast";
import type { Priority } from "./priority";
import type { ApiToken, Attachment, GroceryItem, Household, Member, Purchase, Warranty } from "./types";

export const queryClient = new QueryClient({
  // gcTime matches the saved copy's 7-day maxAge (see Providers): a shorter one drops lists from the
  // saved copy after a day unopened, so a launch after that showed placeholders instead of data.
  defaultOptions: { queries: { staleTime: 30_000, gcTime: 7 * 24 * 60 * 60_000, retry: 1 } },
});

/** Central registry of query keys so invalidation stays consistent. */
export const qk = {
  membership: (userId: string | null) => ["membership", userId] as const,
  members: (householdId: string) => ["members", householdId] as const,
  groceries: (householdId: string) => ["groceries", householdId] as const,
  // Under the groceries key, so realtime and mutations that refresh the list refresh history too.
  groceryHistory: (householdId: string) => ["groceries", householdId, "history"] as const,
  purchases: (householdId: string) => ["purchases", householdId] as const,
  warranties: (householdId: string) => ["warranties", householdId] as const,
  attachments: (owner: AttachmentOwner) => ["attachments", owner.kind, owner.id] as const,
  fileUrl: (path: string) => ["file-url", path] as const,
  apiTokens: (userId: string | null) => ["api-tokens", userId] as const,
  todos: (householdId: string) => ["todos", householdId] as const,
};

export type AttachmentOwner = { kind: "purchase" | "warranty" | "document"; id: string };

const OWNER_COLUMN = { purchase: "purchase_id", warranty: "warranty_id", document: "document_id" } as const;

// ---------------------------------------------------------------- household

export function useMembership() {
  const userId = useUserId();
  return useQuery({
    queryKey: qk.membership(userId),
    enabled: !!userId && !!supabase,
    queryFn: async () => {
      const { data, error } = await db()
        .from("members")
        .select("household_id, user_id, display_name, avatar_path, role, households(*)")
        .eq("user_id", userId!)
        .maybeSingle();
      if (error) throw error;
      if (!data) return null;
      const { households, ...member } = data as unknown as Member & { households: Household };
      return { member, household: households };
    },
  });
}

/** The signed-in user's household. Only call below the HouseholdGate. */
export function useHousehold(): Household {
  const { data } = useMembership();
  if (!data) throw new Error("useHousehold used outside a household");
  return data.household;
}

/** The day this home's spending month starts (its salary day), 1 unless they set one. */
export function useMonthStart(): number {
  return useHousehold().month_start_day ?? 1;
}

export function useMembers() {
  const household = useHousehold();
  return useQuery({
    queryKey: qk.members(household.id),
    queryFn: async () => {
      const { data, error } = await db().from("members").select("*").eq("household_id", household.id);
      if (error) throw error;
      return data as Member[];
    },
  });
}

/** Whether the signed-in user is an admin of their home (can manage its members). */
export function useIsAdmin(): boolean {
  return useMembership().data?.member.role === "admin";
}

/** user id → display name, for "added by" labels. */
export function useMemberNames() {
  const { data } = useMembers();
  return new Map((data ?? []).map((m) => [m.user_id, m.display_name]));
}

export function useCreateHousehold() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: async (v: { name: string; displayName: string }) => {
      const { error } = await db().rpc("create_household", { p_name: v.name, p_display_name: v.displayName });
      if (error) throw error;
    },
    onSuccess: () => client.invalidateQueries({ queryKey: ["membership"] }),
  });
}

export function useJoinHousehold() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: async (v: { code: string; displayName: string }) => {
      const { error } = await db().rpc("join_household", { p_code: v.code, p_display_name: v.displayName });
      if (error) throw error;
    },
    onSuccess: () => client.invalidateQueries({ queryKey: ["membership"] }),
  });
}

/** Live sync: any change by another member refreshes the affected list. */
export function useRealtimeSync(householdId: string) {
  const client = useQueryClient();
  useEffect(() => {
    if (!supabase) return;
    const filter = `household_id=eq.${householdId}`;
    const map: Record<string, readonly unknown[]> = {
      grocery_items: qk.groceries(householdId),
      purchases: qk.purchases(householdId),
      warranties: qk.warranties(householdId),
      todos: qk.todos(householdId),
    };
    let channel = supabase.channel(`household:${householdId}`);
    for (const [table, key] of Object.entries(map)) {
      channel = channel.on("postgres_changes", { event: "*", schema: "public", table, filter }, () =>
        client.invalidateQueries({ queryKey: key }),
      );
    }
    channel.subscribe();
    return () => {
      void supabase?.removeChannel(channel);
    };
  }, [client, householdId]);
}

// ---------------------------------------------------------------- groceries

export function useGroceries() {
  const household = useHousehold();
  return useQuery({
    queryKey: qk.groceries(household.id),
    queryFn: async () => {
      const { data, error } = await db()
        .from("grocery_items")
        .select("*")
        .eq("household_id", household.id)
        .is("archived_at", null)
        .order("created_at", { ascending: false });
      if (error) throw error;
      return data as GroceryItem[];
    },
  });
}

/** Every bought grocery item, cleared (archived) ones included, newest first. */
export function useGroceryHistory() {
  const household = useHousehold();
  return useQuery({
    queryKey: qk.groceryHistory(household.id),
    queryFn: async () => {
      const { data, error } = await db()
        .from("grocery_items")
        .select("*")
        .eq("household_id", household.id)
        .eq("checked", true)
        .order("checked_at", { ascending: false, nullsFirst: false });
      if (error) throw error;
      return (data as GroceryItem[]).map((i) => ({ ...i, price: i.price == null ? null : Number(i.price) }));
    },
  });
}

// Items added in quick succession go out as one notification ("Milk, Eggs, Bread").
// The wait is short, and anything still waiting is sent the moment the app is closed or
// switched away from: an iPhone freezes a backgrounded web app, so a timer alone was lost
// whenever someone added an item and left the app within the wait.
let pendingGroceries: string[] = [];
let groceryTimer: ReturnType<typeof setTimeout> | undefined;
let flushHooked = false;
function flushGroceryAdded() {
  clearTimeout(groceryTimer);
  groceryTimer = undefined;
  if (!pendingGroceries.length) return;
  const names = pendingGroceries;
  pendingGroceries = [];
  void notifyHousehold({ event: "grocery_added", names });
}
function notifyGroceryAdded(name: string) {
  if (!flushHooked && typeof window !== "undefined") {
    flushHooked = true;
    document.addEventListener("visibilitychange", () => {
      if (document.visibilityState === "hidden") flushGroceryAdded();
    });
    window.addEventListener("pagehide", flushGroceryAdded);
  }
  pendingGroceries.push(name);
  clearTimeout(groceryTimer);
  groceryTimer = setTimeout(flushGroceryAdded, 3_000);
}

/** Uploads a grocery item photo (already shrunk) and returns its storage path. */
export async function uploadGroceryPhoto(householdId: string, photo: Blob): Promise<string> {
  const path = `${householdId}/groceries/${crypto.randomUUID()}.jpg`;
  const { error } = await db().storage.from(RECEIPTS_BUCKET).upload(path, photo, { contentType: "image/jpeg" });
  if (error) throw error;
  return path;
}

/** Brand and photo of the last item with this name, so "water" comes back as the usual water. */
async function rememberedLook(householdId: string, name: string) {
  const { data } = await db()
    .from("grocery_items")
    .select("brand, photo_path")
    .eq("household_id", householdId)
    .ilike("name", name.replace(/[\\%_]/g, (c) => "\\" + c))
    .or("brand.not.is.null,photo_path.not.is.null")
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  return (data as Pick<GroceryItem, "brand" | "photo_path"> | null) ?? undefined;
}

export interface NewGrocery {
  name: string;
  quantity: number | null;
  note?: string | null;
  priority?: Priority;
  brand?: string | null;
}

/** Key of grocery adds, so the list can show items still being saved. */
export const GROCERY_ADD_KEY = ["grocery-add"] as const;

export function useAddGrocery() {
  const household = useHousehold();
  const userId = useUserId();
  const client = useQueryClient();
  return useMutation({
    mutationKey: GROCERY_ADD_KEY,
    mutationFn: async (v: NewGrocery) => {
      const last = v.brand ? undefined : await rememberedLook(household.id, v.name);
      const { data, error } = await db()
        .from("grocery_items")
        .insert({
          household_id: household.id,
          name: v.name,
          quantity: v.quantity,
          note: v.note ?? null,
          priority: v.priority ?? 1,
          brand: v.brand ?? last?.brand ?? null,
          photo_path: last?.photo_path ?? null,
          added_by: userId,
        })
        .select("id")
        .single();
      if (error) throw error;
      notifyGroceryAdded(v.name);
      return data.id as string;
    },
    onSettled: () => client.invalidateQueries({ queryKey: qk.groceries(household.id) }),
  });
}

/** Takes an item off the list quietly, for "Undo" after the app added it by itself. */
export function useUnaddGrocery() {
  const household = useHousehold();
  const client = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await db().from("grocery_items").delete().eq("id", id);
      if (error) throw error;
    },
    onSettled: () => client.invalidateQueries({ queryKey: qk.groceries(household.id) }),
  });
}

export function useToggleGrocery() {
  const household = useHousehold();
  const userId = useUserId();
  const client = useQueryClient();
  const key = qk.groceries(household.id);
  return useMutation({
    mutationFn: async (item: GroceryItem) => {
      const checked = !item.checked;
      const { error } = await db()
        .from("grocery_items")
        .update({
          checked,
          checked_by: checked ? userId : null,
          checked_at: checked ? new Date().toISOString() : null,
        })
        .eq("id", item.id);
      if (error) throw error;
      await syncPantry(item, checked);
    },
    // Optimistic: tick instantly, roll back on failure.
    onMutate: async (item) => {
      await client.cancelQueries({ queryKey: key });
      const prev = client.getQueryData<GroceryItem[]>(key);
      client.setQueryData<GroceryItem[]>(key, (list) =>
        list?.map((i) => (i.id === item.id ? { ...i, checked: !i.checked, checked_by: userId } : i)),
      );
      return { prev };
    },
    onError: (_e, _item, ctx) => client.setQueryData(key, ctx?.prev),
    onSettled: () => {
      client.invalidateQueries({ queryKey: key });
      client.invalidateQueries({ queryKey: ["pantry_items", household.id] });
    },
  });

  /**
   * Bought common foods go in the pantry with a rough expiry date; unticking takes them out.
   * The tick itself has already saved, so a pantry failure only gets logged.
   */
  async function syncPantry(item: GroceryItem, checked: boolean) {
    try {
      if (!checked) {
        const { error } = await db().from("pantry_items").delete().eq("grocery_item_id", item.id);
        if (error) throw error;
        return;
      }
      const row = pantryRowForBought(item, todayISO());
      if (!row) return;
      const { error } = await db()
        .from("pantry_items")
        .upsert({ ...row, household_id: household.id, created_by: userId }, { onConflict: "grocery_item_id", ignoreDuplicates: true });
      if (error) throw error;
    } catch (e) {
      console.warn("pantry sync failed", e);
    }
  }
}

export function useSetGroceryPrice() {
  const household = useHousehold();
  const client = useQueryClient();
  const key = qk.groceries(household.id);
  return useMutation({
    mutationFn: async (v: { id: string; price: number | null }) => {
      const { error } = await db().from("grocery_items").update({ price: v.price }).eq("id", v.id);
      if (error) throw error;
    },
    onMutate: async (v) => {
      await client.cancelQueries({ queryKey: key });
      const prev = client.getQueryData<GroceryItem[]>(key);
      client.setQueryData<GroceryItem[]>(key, (list) => list?.map((i) => (i.id === v.id ? { ...i, price: v.price } : i)));
      return { prev };
    },
    onError: (_e, _v, ctx) => client.setQueryData(key, ctx?.prev),
    onSettled: () => client.invalidateQueries({ queryKey: key }),
  });
}

type GroceryEdit = Pick<GroceryItem, "id" | "name" | "quantity" | "price" | "note" | "priority" | "brand" | "photo_path">;

/** Edit a list entry's name, quantity, price, note or priority (the ⋯ menu on each row). */
export function useUpdateGrocery() {
  const household = useHousehold();
  const client = useQueryClient();
  const key = qk.groceries(household.id);
  return useMutation({
    mutationFn: async ({ id, ...values }: GroceryEdit) => {
      const { error } = await db().from("grocery_items").update(values).eq("id", id);
      if (error) throw error;
    },
    onMutate: async (v) => {
      await client.cancelQueries({ queryKey: key });
      const prev = client.getQueryData<GroceryItem[]>(key);
      client.setQueryData<GroceryItem[]>(key, (list) =>
        list?.map((i) => (i.id === v.id ? { ...i, ...v } : i)),
      );
      return { prev };
    },
    onError: (_e, _v, ctx) => client.setQueryData(key, ctx?.prev),
    onSettled: () => client.invalidateQueries({ queryKey: key }),
  });
}

/**
 * Deletes a row at once and offers Undo, which puts the same row back.
 * The photo file is kept: other rows with the same name can share it, and Undo needs it.
 */
export function useDeleteGrocery() {
  const household = useHousehold();
  const client = useQueryClient();
  const key = qk.groceries(household.id);
  return useMutation({
    mutationFn: async (item: GroceryItem) => {
      const { error } = await db().from("grocery_items").delete().eq("id", item.id);
      if (error) throw error;
    },
    // Remove the row at once so a tap or swipe feels instant; roll back if the delete fails.
    onMutate: async (item) => {
      await client.cancelQueries({ queryKey: key });
      const prev = client.getQueryData<GroceryItem[]>(key);
      client.setQueryData<GroceryItem[]>(key, (list) => list?.filter((i) => i.id !== item.id));
      return { prev };
    },
    onSuccess: (_d, item) =>
      toast.undo(i18n.t("grocery.deleted", { name: item.name }), async () => {
        const { error } = await db().from("grocery_items").insert(item);
        if (error) toast.error(error);
        client.invalidateQueries({ queryKey: key });
      }),
    onError: (_e, _item, ctx) => client.setQueryData(key, ctx?.prev),
    onSettled: () => client.invalidateQueries({ queryKey: key }),
  });
}

/**
 * Bought items the user left unpriced get the catalog's typical price when the list is cleared,
 * so History and the totals aren't missing them. Items not in the catalog stay unpriced.
 */
async function fillEstimatedPrices(items: GroceryItem[]) {
  const updates = items
    .filter((i) => i.checked && !i.archived_at && i.price == null)
    .map((i) => ({ id: i.id, price: estimatedPrice(i) }))
    .filter((u): u is { id: string; price: number } => u.price != null);
  const results = await Promise.all(updates.map((u) => db().from("grocery_items").update({ price: u.price }).eq("id", u.id)));
  const failed = results.find((r) => r.error);
  if (failed?.error) throw failed.error;
}

export function useClearChecked() {
  const household = useHousehold();
  const client = useQueryClient();
  return useMutation({
    mutationFn: async () => {
      await fillEstimatedPrices(client.getQueryData<GroceryItem[]>(qk.groceries(household.id)) ?? []);
      // Archive rather than delete, so the items stay in History.
      const { error } = await db()
        .from("grocery_items")
        .update({ archived_at: new Date().toISOString() })
        .eq("household_id", household.id)
        .eq("checked", true)
        .is("archived_at", null);
      if (error) throw error;
    },
    onSettled: () => client.invalidateQueries({ queryKey: qk.groceries(household.id) }),
  });
}

// ---------------------------------------------------------------- attachments

export function useAttachments(owner: AttachmentOwner | null) {
  return useQuery({
    queryKey: owner ? qk.attachments(owner) : ["attachments", "none"],
    enabled: !!owner,
    queryFn: async () => {
      const col = OWNER_COLUMN[owner!.kind];
      const { data, error } = await db().from("attachments").select("*").eq(col, owner!.id).order("created_at");
      if (error) throw error;
      return data as Attachment[];
    },
  });
}

/** Short-lived signed URL for a private receipt file. */
export function useFileUrl(path: string, enabled = true) {
  return useQuery({
    queryKey: qk.fileUrl(path),
    enabled: enabled && !!path,
    staleTime: 50 * 60_000,
    queryFn: async () => {
      const { data, error } = await db().storage.from(RECEIPTS_BUCKET).createSignedUrl(path, 60 * 60);
      if (error) throw error;
      return data.signedUrl;
    },
  });
}

export async function uploadFiles(householdId: string, userId: string | null, owner: AttachmentOwner, files: File[]) {
  for (const file of files) {
    const ext = file.name.split(".").pop() || "jpg";
    const path = `${householdId}/${owner.kind}s/${owner.id}/${crypto.randomUUID()}.${ext}`;
    const up = await db().storage.from(RECEIPTS_BUCKET).upload(path, file, { contentType: file.type });
    if (up.error) throw up.error;
    const { error } = await db()
      .from("attachments")
      .insert({
        household_id: householdId,
        [OWNER_COLUMN[owner.kind]]: owner.id,
        storage_path: path,
        file_name: file.name,
        mime_type: file.type,
        created_by: userId,
      });
    if (error) throw error;
  }
}

export function useDeleteAttachment() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: async (a: Attachment) => {
      await db().storage.from(RECEIPTS_BUCKET).remove([a.storage_path]);
      const { error } = await db().from("attachments").delete().eq("id", a.id);
      if (error) throw error;
    },
    onSettled: () => client.invalidateQueries({ queryKey: ["attachments"] }),
  });
}

// ---------------------------------------------------------------- purchases

export function usePurchases() {
  const household = useHousehold();
  return useQuery({
    queryKey: qk.purchases(household.id),
    queryFn: async () => {
      const { data, error } = await db()
        .from("purchases")
        .select("*")
        .eq("household_id", household.id)
        .order("purchased_on", { ascending: false })
        .order("created_at", { ascending: false });
      if (error) throw error;
      return (data as Purchase[]).map((p) => ({ ...p, amount: Number(p.amount) }));
    },
  });
}

export type PurchaseInput = Pick<
  Purchase,
  "title" | "store" | "purchased_on" | "amount" | "category" | "notes" | "location_name" | "latitude" | "longitude"
>;

export function useSavePurchase() {
  const household = useHousehold();
  const userId = useUserId();
  const client = useQueryClient();
  return useMutation({
    mutationFn: async (v: { id?: string; values: PurchaseInput; files: File[] }) => {
      let id = v.id;
      if (id) {
        const { error } = await db().from("purchases").update(v.values).eq("id", id);
        if (error) throw error;
      } else {
        const { data, error } = await db()
          .from("purchases")
          .insert({ ...v.values, household_id: household.id, currency: household.currency, created_by: userId })
          .select("id")
          .single();
        if (error) throw error;
        id = data.id as string;
      }
      if (v.files.length) await uploadFiles(household.id, userId, { kind: "purchase", id }, v.files);
      return id;
    },
    onSettled: () => {
      client.invalidateQueries({ queryKey: qk.purchases(household.id) });
      client.invalidateQueries({ queryKey: ["attachments"] });
    },
  });
}

export function useDeletePurchase() {
  const household = useHousehold();
  const client = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      const { data } = await db().from("attachments").select("storage_path").eq("purchase_id", id);
      if (data?.length) await db().storage.from(RECEIPTS_BUCKET).remove(data.map((a) => a.storage_path));
      const { error } = await db().from("purchases").delete().eq("id", id);
      if (error) throw error;
    },
    onSettled: () => client.invalidateQueries({ queryKey: qk.purchases(household.id) }),
  });
}

// ---------------------------------------------------------------- warranties

export function useWarranties() {
  const household = useHousehold();
  return useQuery({
    queryKey: qk.warranties(household.id),
    queryFn: async () => {
      const { data, error } = await db()
        .from("warranties")
        .select("*")
        .eq("household_id", household.id)
        .order("end_date", { ascending: true });
      if (error) throw error;
      return data as Warranty[];
    },
  });
}

export type WarrantyInput = Pick<
  Warranty,
  "product" | "brand" | "serial_number" | "start_date" | "duration_months" | "end_date" | "provider" | "notes" | "purchase_id" | "remind_offsets"
>;

export function useSaveWarranty() {
  const household = useHousehold();
  const userId = useUserId();
  const client = useQueryClient();
  return useMutation({
    mutationFn: async (v: { id?: string; values: WarrantyInput; files: File[] }) => {
      let id = v.id;
      if (id) {
        const { error } = await db().from("warranties").update(v.values).eq("id", id);
        if (error) throw error;
      } else {
        const { data, error } = await db()
          .from("warranties")
          .insert({ ...v.values, household_id: household.id, created_by: userId })
          .select("id")
          .single();
        if (error) throw error;
        id = data.id as string;
      }
      if (v.files.length) await uploadFiles(household.id, userId, { kind: "warranty", id }, v.files);
      return id;
    },
    onSettled: () => {
      client.invalidateQueries({ queryKey: qk.warranties(household.id) });
      client.invalidateQueries({ queryKey: ["attachments"] });
    },
  });
}

export function useDeleteWarranty() {
  const household = useHousehold();
  const client = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      const { data } = await db().from("attachments").select("storage_path").eq("warranty_id", id);
      if (data?.length) await db().storage.from(RECEIPTS_BUCKET).remove(data.map((a) => a.storage_path));
      const { error } = await db().from("warranties").delete().eq("id", id);
      if (error) throw error;
    },
    onSettled: () => client.invalidateQueries({ queryKey: qk.warranties(household.id) }),
  });
}

// ---------------------------------------------------------------- Apple Pay keys

async function sha256Hex(text: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

/** The signed-in user's Shortcut keys (hashes are never read back). */
export function useApiTokens() {
  const userId = useUserId();
  return useQuery({
    queryKey: qk.apiTokens(userId),
    enabled: !!userId,
    queryFn: async () => {
      const { data, error } = await db()
        .from("api_tokens")
        .select("id, name, created_at, last_used_at, revoked_at")
        .eq("user_id", userId!)
        .order("created_at", { ascending: false });
      if (error) throw error;
      return data as ApiToken[];
    },
  });
}

/** Creates a key and returns it once; only its SHA-256 hash is stored. */
export function useCreateApiToken() {
  const household = useHousehold();
  const userId = useUserId();
  const client = useQueryClient();
  return useMutation({
    mutationFn: async (name: string) => {
      const bytes = crypto.getRandomValues(new Uint8Array(32));
      const token = "hk_" + btoa(String.fromCharCode(...bytes)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
      const { error } = await db()
        .from("api_tokens")
        .insert({ household_id: household.id, user_id: userId, name, token_hash: await sha256Hex(token) });
      if (error) throw error;
      return token;
    },
    onSettled: () => client.invalidateQueries({ queryKey: qk.apiTokens(userId) }),
  });
}

export function useRevokeApiToken() {
  const userId = useUserId();
  const client = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await db().from("api_tokens").update({ revoked_at: new Date().toISOString() }).eq("id", id);
      if (error) throw error;
    },
    onSettled: () => client.invalidateQueries({ queryKey: qk.apiTokens(userId) }),
  });
}
