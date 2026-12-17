"use client";

import { Check, Plus, Scale, ShoppingBasket, ShoppingCart, SlidersHorizontal } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { PageHeader } from "@/components/AppShell";
import { BarcodeScanner } from "@/components/BarcodeScanner";
import { CommonItemsSheet } from "@/components/CommonItemsSheet";
import { FinishShoppingDialog } from "@/components/FinishShoppingDialog";
import { GroceryRow } from "@/components/GroceryRow";
import { GrocerySuggestions } from "@/components/GrocerySuggestions";
import { PriorityPicker } from "@/components/Priority";
import { ShoppingBanner } from "@/components/ShoppingBanner";
import { EmptyState, ErrorState, LoadingState } from "@/components/States";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  useAddGrocery,
  useClearChecked,
  useGroceries,
  useHousehold,
  useMemberNames,
} from "@/lib/queries";
import { useFormat } from "@/lib/format";
import { sortByPriority, type Priority } from "@/lib/priority";
import { cn } from "@/lib/utils";

export default function GroceriesPage() {
  const { t } = useTranslation();
  const { data, isPending, error, refetch } = useGroceries();
  const names = useMemberNames();
  const add = useAddGrocery();
  const clear = useClearChecked();
  const household = useHousehold();
  const fmt = useFormat();
  const [name, setName] = useState("");
  const [qty, setQty] = useState("");
  const [note, setNote] = useState("");
  const [priority, setPriority] = useState<Priority>(1);
  const [details, setDetails] = useState(false);
  const [finishing, setFinishing] = useState(false);
  const hasDetails = Boolean(qty || note || priority !== 1);

  function submit(e: React.FormEvent) {
    e.preventDefault();
    const n = name.trim();
    if (!n) return;
    add.mutate({ name: n, quantity: qty ? Number(qty) : null, note: note.trim() || null, priority });
    setName("");
    setQty("");
    setNote("");
    setPriority(1);
    setDetails(false);
  }

  const open = sortByPriority(data?.filter((i) => !i.checked) ?? []);
  const done = data?.filter((i) => i.checked) ?? [];
  const priced = done.filter((i) => i.price != null);
  const total = priced.reduce((sum, i) => sum + Number(i.price), 0);

  return (
    <>
      <PageHeader
        title={t("tabs.groceries")}
        action={
          open.length > 0 && (
            <div className="flex gap-2">
              <Button variant="secondary" size="sm" asChild>
                <Link href="/compare" aria-label={t("compare.open")}>
                  <Scale /> <span className="max-[420px]:hidden">{t("compare.open")}</span>
                </Link>
              </Button>
              <Button size="sm" asChild>
                <Link href="/shopping">
                  <ShoppingBasket /> {t("shopping.start")}
                </Link>
              </Button>
            </div>
          )
        }
      />
      <ShoppingBanner className="mb-3" />
      <form onSubmit={submit} className="sticky top-0 z-10 -mx-4 mb-4 grid gap-2 bg-background/95 px-4 py-2 backdrop-blur">
        <div className="flex gap-2">
          <Input placeholder={t("grocery.placeholder")} value={name} onChange={(e) => setName(e.target.value)} />
          <Button type="submit" size="icon-lg" className="shrink-0" aria-label={t("common.add")} disabled={!name.trim()}>
            <Plus />
          </Button>
        </div>
        <GrocerySuggestions text={name} onPick={(n) => setName(n)} />
        <div className="flex gap-2">
          <Button
            type="button"
            variant="secondary"
            size="sm"
            className={cn("shrink-0", details && "ring-2 ring-primary/40", hasDetails && "text-primary")}
            aria-label={t("grocery.details")}
            aria-expanded={details}
            onClick={() => setDetails((d) => !d)}
          >
            <SlidersHorizontal /> <span className="truncate">{t("grocery.detailsShort")}</span>
          </Button>
          <BarcodeScanner className="shrink-0" />
          <CommonItemsSheet existing={open.map((i) => i.name)} className="min-w-0 flex-1" />
        </div>
        {details && (
          <div className="grid gap-2">
            <div className="flex gap-2">
              <Input
                type="number"
                inputMode="decimal"
                min={0}
                step="any"
                aria-label={t("grocery.qty")}
                placeholder={t("grocery.qty")}
                className="w-24 shrink-0 text-center"
                value={qty}
                onChange={(e) => setQty(e.target.value)}
              />
              <Input
                aria-label={t("grocery.note")}
                placeholder={t("grocery.notePlaceholder")}
                value={note}
                onChange={(e) => setNote(e.target.value)}
              />
            </div>
            <PriorityPicker value={priority} onChange={setPriority} />
          </div>
        )}
      </form>

      {isPending ? (
        <LoadingState />
      ) : error ? (
        <ErrorState error={error} onRetry={refetch} />
      ) : !data.length ? (
        <EmptyState icon={ShoppingCart} title={t("grocery.emptyTitle")} subtitle={t("grocery.emptySubtitle")} />
      ) : (
        <div className="grid gap-6">
          <ul className="grid gap-2">
            {open.map((i) => (
              <GroceryRow key={i.id} item={i} names={names} />
            ))}
          </ul>
          {done.length > 0 && (
            <section className="grid gap-2">
              <div className="flex items-center justify-between">
                <h2 className="flex items-center gap-1.5 text-sm font-medium text-muted-foreground">
                  <Check className="size-4" /> {t("grocery.bought", { count: done.length })}
                  {priced.length > 0 && (
                    <span className="text-foreground">
                      · {t("grocery.total", { amount: fmt.money(total, household.currency) })}
                    </span>
                  )}
                </h2>
                <Button variant="ghost" size="sm" onClick={() => (priced.length ? setFinishing(true) : clear.mutate())}
                  disabled={clear.isPending}
                >
                  {t("grocery.clearChecked")}
                </Button>
              </div>
              <ul className="grid gap-2">
                {done.map((i) => (
                  <GroceryRow key={i.id} item={i} names={names} />
                ))}
              </ul>
            </section>
          )}
        </div>
      )}
      {finishing && <FinishShoppingDialog items={done} onClose={() => setFinishing(false)} />}
    </>
  );
}
