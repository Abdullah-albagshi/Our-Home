"use client";

import { Plus, X } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useFormat } from "@/lib/format";
import type { PurchaseItem } from "@/lib/scan-queries";

const toNum = (s: string) => {
  const n = Number(s.replace(",", "."));
  return s.trim() === "" || !Number.isFinite(n) ? null : n;
};

/** Editable line items of a purchase: name, quantity and line total. */
export function ReceiptItems({ items, onChange }: { items: PurchaseItem[]; onChange: (items: PurchaseItem[]) => void }) {
  const { t } = useTranslation();
  const fmt = useFormat();
  const set = (i: number, patch: Partial<PurchaseItem>) => onChange(items.map((it, j) => (j === i ? { ...it, ...patch } : it)));
  const sum = items.reduce((s, i) => s + (i.total ?? 0), 0);

  return (
    <div className="grid gap-2">
      {items.map((item, i) => (
        <div key={i} className="flex items-center gap-1.5">
          <Input
            dir="auto"
            className="min-w-0 flex-1"
            aria-label={t("scan.itemName")}
            placeholder={t("scan.itemName")}
            value={item.name}
            onChange={(e) => set(i, { name: e.target.value })}
          />
          <Input
            type="number"
            inputMode="decimal"
            step="any"
            min={0}
            className="w-16 shrink-0 px-1 text-center"
            aria-label={t("grocery.qty")}
            placeholder={t("grocery.qty")}
            value={item.quantity ?? ""}
            onChange={(e) => set(i, { quantity: toNum(e.target.value) })}
          />
          <Input
            type="number"
            inputMode="decimal"
            step="0.01"
            className="w-24 shrink-0 px-1 text-center"
            aria-label={t("grocery.price")}
            placeholder={t("grocery.price")}
            value={item.total ?? ""}
            onChange={(e) => set(i, { total: toNum(e.target.value) })}
          />
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="shrink-0"
            aria-label={t("common.delete")}
            onClick={() => onChange(items.filter((_, j) => j !== i))}
          >
            <X />
          </Button>
        </div>
      ))}
      <div className="flex items-center justify-between gap-2">
        <Button
          type="button"
          variant="ghost"
          size="sm"
          onClick={() => onChange([...items, { name: "", quantity: null, unit_price: null, total: null }])}
        >
          <Plus /> {t("scan.addItem")}
        </Button>
        {items.length > 0 && (
          <span className="text-sm text-muted-foreground">
            {t("scan.itemsTotal", { count: items.length, amount: fmt.money(sum) })}
          </span>
        )}
      </div>
    </div>
  );
}
