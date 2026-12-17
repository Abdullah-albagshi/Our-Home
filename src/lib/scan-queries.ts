"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useUserId } from "./auth";
import { useHousehold } from "./queries";
import { db } from "./supabase";

// ---------------------------------------------------------------- purchase line items

export interface PurchaseItem {
  id?: string;
  name: string;
  quantity: number | null;
  unit_price: number | null;
  total: number | null;
}

const itemsKey = (purchaseId: string) => ["purchase-items", purchaseId] as const;

const num = (v: unknown) => (v == null ? null : Number(v));

export function usePurchaseItems(purchaseId: string | null) {
  return useQuery({
    queryKey: purchaseId ? itemsKey(purchaseId) : ["purchase-items", "none"],
    enabled: !!purchaseId,
    queryFn: async () => {
      const { data, error } = await db()
        .from("purchase_items")
        .select("id, name, quantity, unit_price, total")
        .eq("purchase_id", purchaseId!)
        .order("position");
      if (error) throw error;
      return (data as PurchaseItem[]).map((i) => ({
        ...i,
        quantity: num(i.quantity),
        unit_price: num(i.unit_price),
        total: num(i.total),
      }));
    },
  });
}

/** Replaces a purchase's line items with the given list. */
export function useSavePurchaseItems() {
  const household = useHousehold();
  const client = useQueryClient();
  return useMutation({
    mutationFn: async (v: { purchaseId: string; items: PurchaseItem[] }) => {
      const del = await db().from("purchase_items").delete().eq("purchase_id", v.purchaseId);
      if (del.error) throw del.error;
      const rows = v.items
        .filter((i) => i.name.trim())
        .map((i, position) => ({
          household_id: household.id,
          purchase_id: v.purchaseId,
          position,
          name: i.name.trim().slice(0, 200),
          quantity: i.quantity,
          unit_price: i.unit_price,
          total: i.total,
        }));
      if (!rows.length) return;
      const { error } = await db().from("purchase_items").insert(rows);
      if (error) throw error;
    },
    onSettled: (_d, _e, v) => client.invalidateQueries({ queryKey: itemsKey(v.purchaseId) }),
  });
}

// ---------------------------------------------------------------- barcodes

export interface BarcodeProduct {
  barcode: string;
  name: string | null;
  brand: string | null;
  /** Where the name came from: the household's own earlier scan, Open Food Facts, or nowhere. */
  source: "saved" | "openfoodfacts" | "none";
}

/** Looks a barcode up: first what this household saved before, then Open Food Facts. */
export async function lookupBarcode(householdId: string, barcode: string, lang: "ar" | "en"): Promise<BarcodeProduct> {
  const { data } = await db()
    .from("product_barcodes")
    .select("name, brand")
    .eq("household_id", householdId)
    .eq("barcode", barcode)
    .maybeSingle();
  if (data) return { barcode, name: data.name as string, brand: (data.brand as string | null) ?? null, source: "saved" };

  try {
    const res = await fetch(
      `https://world.openfoodfacts.org/api/v2/product/${encodeURIComponent(barcode)}.json?fields=product_name,product_name_ar,product_name_en,brands`,
    );
    if (res.ok) {
      const json = (await res.json()) as {
        status?: number;
        product?: { product_name?: string; product_name_ar?: string; product_name_en?: string; brands?: string };
      };
      const p = json.status === 1 ? json.product : undefined;
      const name =
        (lang === "ar" ? p?.product_name_ar : p?.product_name_en)?.trim() ||
        p?.product_name?.trim() ||
        p?.product_name_en?.trim() ||
        p?.product_name_ar?.trim();
      if (name) {
        const brand = p?.brands?.split(",")[0]?.trim() || null;
        return { barcode, name, brand, source: "openfoodfacts" };
      }
    }
  } catch {
    // Offline or blocked: fall through and let the user type the name.
  }
  return { barcode, name: null, brand: null, source: "none" };
}

/** Remembers the name the household uses for a barcode. */
export function useSaveBarcode() {
  const household = useHousehold();
  const userId = useUserId();
  return useMutation({
    mutationFn: async (v: { barcode: string; name: string; brand: string | null }) => {
      const { error } = await db()
        .from("product_barcodes")
        .upsert(
          {
            household_id: household.id,
            barcode: v.barcode,
            name: v.name,
            brand: v.brand,
            created_by: userId,
            updated_at: new Date().toISOString(),
          },
          { onConflict: "household_id,barcode" },
        );
      if (error) throw error;
    },
  });
}
