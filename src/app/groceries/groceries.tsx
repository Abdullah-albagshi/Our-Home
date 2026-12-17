"use client";

import { Check, Plus, Scale, ShoppingBasket, ShoppingCart } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { PageHeader } from "@/components/AppShell";
import { BarcodeScanner } from "@/components/BarcodeScanner";
import { CommonItemsSheet } from "@/components/CommonItemsSheet";
import { GroceryRow } from "@/components/GroceryRow";
import { GrocerySuggestions } from "@/components/GrocerySuggestions";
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

  function submit(e: React.FormEvent) {
    e.preventDefault();
    const n = name.trim();
    if (!n) return;
    add.mutate({ name: n, quantity: qty ? Number(qty) : null });
    setName("");
    setQty("");
  }

  const open = data?.filter((i) => !i.checked) ?? [];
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
                <Link href="/compare">
                  <Scale /> {t("compare.open")}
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
          <Input dir="auto" placeholder={t("grocery.placeholder")} value={name} onChange={(e) => setName(e.target.value)} />
          <Input
            type="number"
            inputMode="decimal"
            min={0}
            step="any"
            placeholder={t("grocery.qty")}
            className="w-24 shrink-0 text-center"
            value={qty}
            onChange={(e) => setQty(e.target.value)}
          />
          <Button type="submit" size="icon-lg" className="shrink-0" aria-label={t("common.add")} disabled={!name.trim()}>
            <Plus />
          </Button>
          <BarcodeScanner />
        </div>
        <GrocerySuggestions text={name} onPick={(n) => setName(n)} />
        {!name.trim() && <CommonItemsSheet existing={open.map((i) => i.name)} />}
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
                <Button variant="ghost" size="sm" onClick={() => clear.mutate()} disabled={clear.isPending}>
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
    </>
  );
}
