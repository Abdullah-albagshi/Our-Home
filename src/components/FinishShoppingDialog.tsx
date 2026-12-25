"use client";

import { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { Field } from "@/components/Field";
import { Switch } from "@/components/Switch";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { parseAmount } from "@/lib/amount";
import { categoryKey } from "@/lib/categories";
import { estimatedPrice } from "@/lib/grocery-catalog";
import { todayISO } from "@/lib/dates";
import { useFormat } from "@/lib/format";
import { useClearChecked, usePurchases, useSavePurchase } from "@/lib/queries";
import { toast } from "@/lib/toast";
import type { GroceryItem } from "@/lib/types";

/**
 * "Clear bought items" when some have prices: saves the trip as one Groceries purchase,
 * so it counts in Budgets and the monthly report, then clears the list.
 * If a Groceries purchase already exists today (a scanned receipt or Apple Pay), saving is
 * off by default so the trip isn't counted twice.
 */
export function FinishShoppingDialog({ items, onClose }: { items: GroceryItem[]; onClose: () => void }) {
  const { t } = useTranslation();
  const fmt = useFormat();
  const purchases = usePurchases();
  const save = useSavePurchase();
  const clear = useClearChecked();

  // Unpriced items count at their typical catalog price, the same one saved on them when cleared.
  const priced = items
    .map((i) => ({ ...i, price: i.price ?? estimatedPrice(i) ?? null }))
    .filter((i) => i.price != null);
  const estimated = items.filter((i) => i.price == null && estimatedPrice(i) != null).length;
  const total = Math.round(priced.reduce((s, i) => s + Number(i.price), 0) * 100) / 100;
  const today = todayISO();
  const existing = useMemo(
    () => (purchases.data ?? []).filter((p) => p.purchased_on === today && categoryKey(p.category) === "Groceries"),
    [purchases.data, today],
  );

  const [amount, setAmount] = useState(String(total));
  const [store, setStore] = useState("");
  // Only decided once purchases have loaded, so a slow load can't flip it later.
  const [saveChoice, setSaveChoice] = useState<boolean | null>(null);
  const addToPurchases = saveChoice ?? existing.length === 0;
  const value = parseAmount(amount);
  const busy = save.isPending || clear.isPending;

  async function finish(e: React.FormEvent) {
    e.preventDefault();
    try {
      if (addToPurchases) {
        if (value == null || value <= 0) return;
        await save.mutateAsync({
          values: {
            title: t("finish.title"),
            store: store.trim() || null,
            purchased_on: today,
            amount: value,
            category: "Groceries",
            notes: priced.map((i) => i.name).join("، ").slice(0, 1000) || null,
            location_name: null,
            latitude: null,
            longitude: null,
          },
          files: [],
        });
      }
      await clear.mutateAsync();
      if (addToPurchases) toast.success(t("finish.saved"));
      onClose();
    } catch (err) {
      toast.error(err);
    }
  }

  return (
    <Dialog open onOpenChange={(o) => !o && !busy && onClose()}>
      <DialogContent>
        <form onSubmit={finish} className="grid gap-4">
          <DialogHeader>
            <DialogTitle>{t("finish.heading")}</DialogTitle>
            <DialogDescription>
              {t("finish.intro", { count: priced.length })}
              {estimated > 0 && <> {t("finish.estimated", { count: estimated })}</>}
            </DialogDescription>
          </DialogHeader>

          <label className="flex items-center justify-between gap-3">
            <span className="text-sm font-medium">{t("finish.addToPurchases")}</span>
            <Switch checked={addToPurchases} onChange={setSaveChoice} label={t("finish.addToPurchases")} />
          </label>

          {existing.length > 0 && (
            <p className="rounded-md bg-warning/15 px-3 py-2 text-sm">
              {t("finish.alreadyLogged", {
                what: existing.map((p) => `${p.store || p.title} ${fmt.money(Number(p.amount), p.currency)}`).join("، "),
              })}
            </p>
          )}

          {addToPurchases && (
            <div className="grid grid-cols-2 gap-3">
              <Field label={t("purchase.amount")} htmlFor="f-amount">
                <Input
                  id="f-amount"
                  inputMode="decimal"
                  dir="ltr"
                  required
                  placeholder="0.00"
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                />
              </Field>
              <Field label={t("purchase.store")} htmlFor="f-store">
                <Input
                  id="f-store"
                  dir="auto"
                  placeholder={t("finish.storePlaceholder")}
                  value={store}
                  onChange={(e) => setStore(e.target.value)}
                />
              </Field>
            </div>
          )}

          <DialogFooter>
            <Button type="button" variant="ghost" onClick={onClose} disabled={busy}>
              {t("common.cancel")}
            </Button>
            <Button type="submit" disabled={addToPurchases && (value == null || value <= 0)} loading={busy}>
              {addToPurchases ? t("finish.saveAndClear") : t("grocery.clearChecked")}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
