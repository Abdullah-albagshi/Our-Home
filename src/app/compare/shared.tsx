"use client";

import { useTranslation } from "react-i18next";
import type { ResolvedPrice } from "@/lib/prices/client";
import { storeInfo, type StoreId, type StoreResult } from "@/lib/prices/types";
import type { GroceryItem } from "@/lib/types";
import { cn } from "@/lib/utils";

export interface Row {
  item: GroceryItem;
  qty: number;
  prices: Record<StoreId, ResolvedPrice>;
  results?: StoreResult[];
  loading: boolean;
}

export function StoreBadge({ store, className }: { store: StoreId; className?: string }) {
  const { i18n } = useTranslation();
  const s = storeInfo(store);
  return (
    <span className={cn("inline-flex items-center gap-1.5 font-medium", className)}>
      <span className="size-2.5 shrink-0 rounded-full" style={{ background: s.color }} />
      {i18n.language === "ar" ? s.name.ar : s.name.en}
    </span>
  );
}

