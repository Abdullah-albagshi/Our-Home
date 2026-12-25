"use client";

import { Check, Loader2, Plus, Scale, ShoppingBasket, ShoppingCart, StickyNote } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { PageHeader } from "@/components/AppShell";
import { BarcodeScanner } from "@/components/BarcodeScanner";
import { CommonItemsSheet } from "@/components/CommonItemsSheet";
import { FinishShoppingDialog } from "@/components/FinishShoppingDialog";
import { GroceryRow } from "@/components/GroceryRow";
import { GrocerySuggestions } from "@/components/GrocerySuggestions";
import { PriorityMenu } from "@/components/Priority";
import { QtyStepper } from "@/components/QtyStepper";
import { ShoppingBanner } from "@/components/ShoppingBanner";
import { EmptyState, ErrorState, LoadingState } from "@/components/States";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  GROCERY_ADD_KEY,
  useAddGrocery,
  useClearChecked,
  useGroceries,
  useHousehold,
  useMemberNames,
  type NewGrocery,
} from "@/lib/queries";
import { parseAmount } from "@/lib/amount";
import { useFormat } from "@/lib/format";
import { estimatedPrice } from "@/lib/grocery-catalog";
import { sortByPriority, type Priority } from "@/lib/priority";
import { cn } from "@/lib/utils";
import { usePendingInputs } from "@/lib/pending";

export default function GroceriesPage() {
  const { t } = useTranslation();
  const { data, isPending, error, refetch } = useGroceries();
  const names = useMemberNames();
  const add = useAddGrocery();
  const adding = usePendingInputs<NewGrocery>(GROCERY_ADD_KEY);
  const clear = useClearChecked();
  const household = useHousehold();
  const fmt = useFormat();
  const [name, setName] = useState("");
  const [qty, setQty] = useState("1");
  const [note, setNote] = useState("");
  const [brand, setBrand] = useState("");
  const [priority, setPriority] = useState<Priority>(1);
  const [extras, setExtras] = useState(false);
  const hasExtras = Boolean(note.trim() || brand.trim());
  const [finishing, setFinishing] = useState(false);

  function submit(e: React.FormEvent) {
    e.preventDefault();
    const n = name.trim();
    if (!n) return;
    add.mutate({
      name: n,
      quantity: parseAmount(qty) ?? 1,
      note: note.trim() || null,
      brand: brand.trim() || null,
      priority,
    });
    setName("");
    setQty("1");
    setNote("");
    setBrand("");
    setPriority(1);
    setExtras(false);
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
            <div data-guide="grocery-shop" className="flex gap-2">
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
      <form data-guide="grocery-add" onSubmit={submit} className="sticky top-0 z-10 -mx-4 mb-2 grid grid-cols-1 gap-2 bg-background/95 px-4 py-2 backdrop-blur">
        <div className="flex gap-2">
          <Input placeholder={t("grocery.placeholder")} value={name} onChange={(e) => setName(e.target.value)} />
          <Button type="submit" size="icon-lg" className="shrink-0" aria-label={t("common.add")} disabled={!name.trim()}>
            <Plus />
          </Button>
        </div>
        <GrocerySuggestions text={name} onPick={(n) => setName(n)} />
        <div className="flex gap-2">
          <QtyStepper value={qty} onChange={setQty} />
          <PriorityMenu value={priority} onChange={setPriority} />
          <Button
            type="button"
            variant="secondary"
            className={cn("min-w-0 flex-1 shrink", extras && "ring-2 ring-primary/40", hasExtras && "text-primary")}
            aria-expanded={extras}
            onClick={() => setExtras((d) => !d)}
          >
            <StickyNote /> <span className="truncate">{t("grocery.noteAndBrand")}</span>
          </Button>
        </div>
        {extras && (
          <div className="grid gap-2">
            <Input
              aria-label={t("grocery.note")}
              placeholder={t("grocery.notePlaceholder")}
              value={note}
              onChange={(e) => setNote(e.target.value)}
            />
            <Input
              aria-label={t("grocery.brand")}
              placeholder={t("grocery.brandPlaceholder")}
              value={brand}
              onChange={(e) => setBrand(e.target.value)}
            />
          </div>
        )}
      </form>
      <div data-guide="grocery-common" className="mb-4 flex gap-2">
        <BarcodeScanner className="shrink-0" />
        <CommonItemsSheet existing={open.map((i) => i.name)} className="min-w-0 flex-1" />
      </div>

      {isPending ? (
        <LoadingState />
      ) : error ? (
        <ErrorState error={error} onRetry={refetch} />
      ) : !data.length && !adding.length ? (
        <EmptyState icon={ShoppingCart} title={t("grocery.emptyTitle")} subtitle={t("grocery.emptySubtitle")} />
      ) : (
        <div className="grid gap-6">
          <ul className="grid gap-2">
            {adding.map((g, n) => (
              <AddingRow key={`adding-${n}`} item={g} />
            ))}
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
                <Button variant="ghost" size="sm" onClick={() => (done.some((i) => i.price != null || estimatedPrice(i) != null) ? setFinishing(true) : clear.mutate())}
                  loading={clear.isPending}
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

/** An item that was just added and is still on its way to the server. */
function AddingRow({ item }: { item: NewGrocery }) {
  const { t } = useTranslation();
  return (
    <li className="flex items-center gap-3 rounded-xl border border-dashed bg-card/70 p-3" aria-busy>
      <span className="flex size-14 shrink-0 items-center justify-center rounded-lg bg-muted">
        <Loader2 className="size-5 animate-spin text-primary" aria-hidden />
      </span>
      <div className="grid min-w-0 flex-1 gap-0.5">
        <p dir="auto" className="truncate font-medium">
          {item.name}
        </p>
        <p className="text-xs text-muted-foreground">{t("common.adding")}</p>
      </div>
    </li>
  );
}
