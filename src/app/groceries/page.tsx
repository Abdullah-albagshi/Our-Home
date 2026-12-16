"use client";

import { Check, Plus, Scale, ShoppingCart, Trash2 } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { PageHeader } from "@/components/AppShell";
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
  useMemberNames,
  useToggleGrocery,
} from "@/lib/queries";
import type { GroceryItem } from "@/lib/types";
import { cn } from "@/lib/utils";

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
            className="w-20"
            value={qty}
            onChange={(e) => setQty(e.target.value)}
          />
          <Button type="submit" size="icon" aria-label={t("common.add")} disabled={!name.trim()}>
            <Plus />
          </Button>
        </div>
        <GrocerySuggestions text={name} onPick={(n) => setName(n)} />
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
