"use client";

import { Check, Plus, Scale, ShoppingCart, Trash2 } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { PageHeader } from "@/components/AppShell";
import { CommonItemsSheet } from "@/components/CommonItemsSheet";
import { GrocerySuggestions } from "@/components/GrocerySuggestions";
import { EmptyState, ErrorState, LoadingState } from "@/components/States";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import {
  useAddGrocery,
  useClearChecked,
  useDeleteGrocery,
  useGroceries,
  useHousehold,
  useMemberNames,
  useSetGroceryPrice,
  useToggleGrocery,
} from "@/lib/queries";
import { useFormat } from "@/lib/format";
import type { GroceryItem } from "@/lib/types";
import { cn } from "@/lib/utils";

/** Price paid for a bought item; saves when the field loses focus or on Enter.
 *  Keyed on the saved price, so a change from another phone resets the field. */
function PriceInput({ item }: { item: GroceryItem }) {
  const { t } = useTranslation();
  const setPrice = useSetGroceryPrice();
  const [value, setValue] = useState(item.price != null ? String(item.price) : "");

  function save() {
    // Accept Arabic-Indic digits and the Arabic decimal mark from Arabic keyboards.
    const cleaned = value
      .replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x0660))
      .replace(/[۰-۹]/g, (d) => String(d.charCodeAt(0) - 0x06f0))
      .replace(/[٫,]/g, ".")
      .trim();
    const price = cleaned === "" ? null : Number(cleaned);
    if (price !== null && (!Number.isFinite(price) || price < 0)) return setValue(item.price != null ? String(item.price) : "");
    if (price !== item.price) setPrice.mutate({ id: item.id, price });
  }

  return (
    <Input
      type="text"
      inputMode="decimal"
      dir="ltr"
      aria-label={t("grocery.price")}
      placeholder={t("grocery.price")}
      className="h-9 w-24 shrink-0 text-center"
      value={value}
      onChange={(e) => setValue(e.target.value)}
      onBlur={save}
      onKeyDown={(e) => e.key === "Enter" && e.currentTarget.blur()}
    />
  );
}

function Row({ item, names }: { item: GroceryItem; names: Map<string, string> }) {
  const { t } = useTranslation();
  const toggle = useToggleGrocery();
  const del = useDeleteGrocery();
  const who = item.added_by ? names.get(item.added_by) : undefined;
  return (
    <li className="flex items-center gap-3 rounded-lg border bg-card px-3 py-2.5">
      <Checkbox className="size-5" checked={item.checked} onCheckedChange={() => toggle.mutate(item)} />
      {/* dir="auto" lets each item render in its own language's direction */}
      <div className="min-w-0 flex-1" onClick={() => toggle.mutate(item)}>
        <p dir="auto" className={cn("truncate text-start", item.checked && "text-muted-foreground line-through")}>
          {item.name}
          {item.quantity != null && <span className="text-muted-foreground"> ×{item.quantity}</span>}
        </p>
        {who && <p className="text-xs text-muted-foreground">{t("grocery.addedBy", { name: who })}</p>}
      </div>
      {item.checked && <PriceInput key={`${item.id}:${item.price}`} item={item} />}
      <Button variant="ghost" size="icon" className="text-muted-foreground" onClick={() => del.mutate(item.id)}>
        <Trash2 />
      </Button>
    </li>
  );
}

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
            <Button variant="secondary" size="sm" asChild>
              <Link href="/compare">
                <Scale /> {t("compare.open")}
              </Link>
            </Button>
          )
        }
      />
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
              <Row key={i.id} item={i} names={names} />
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
                  <Row key={i.id} item={i} names={names} />
                ))}
              </ul>
            </section>
          )}
        </div>
      )}
    </>
  );
}
