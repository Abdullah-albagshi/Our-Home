"use client";

import { Plus, Repeat, Trash2 } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { PageHeader } from "@/components/AppShell";
import { Field } from "@/components/Field";
import { GrocerySuggestions } from "@/components/GrocerySuggestions";
import { QtyStepper } from "@/components/QtyStepper";
import { RepeatPicker } from "@/components/RepeatPicker";
import { EmptyState, ErrorState, LoadingState } from "@/components/States";
import { Switch } from "@/components/Switch";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { parseAmount } from "@/lib/amount";
import { itemEmoji } from "@/lib/catalog-emoji";
import { todayISO } from "@/lib/dates";
import { useFormat } from "@/lib/format";
import { matchCatalog } from "@/lib/grocery-catalog";
import type { RecurringGrocery } from "@/lib/home-types";
import { useDeleteRecurring, useRecurringGroceries, useRestockNow, useSaveRecurring } from "@/lib/home-queries";
import { toast } from "@/lib/toast";

function RecurringDialog({ item, onClose }: { item: RecurringGrocery | null; onClose: () => void }) {
  const { t } = useTranslation();
  const save = useSaveRecurring();
  const restock = useRestockNow();
  const [name, setName] = useState(item?.name ?? "");
  const [qty, setQty] = useState(item?.quantity != null ? String(item.quantity) : "");
  const [every, setEvery] = useState<number | null>(item?.every_days ?? 7);
  const [next, setNext] = useState(item?.next_on ?? todayISO());

  function submit(e: React.FormEvent) {
    e.preventDefault();
    const quantity = qty.trim() ? parseAmount(qty) : null;
    if (!name.trim() || !every || !next || (qty.trim() && quantity === null)) return;
    save.mutate(
      { id: item?.id, name: name.trim(), quantity, every_days: every, next_on: next, active: item?.active ?? true },
      {
        onSuccess: () => {
          toast.success(t("common.saved"));
          // Due today: put it on the list now rather than at the next app open.
          if (next <= todayISO()) restock.mutate();
          onClose();
        },
        onError: toast.error,
      },
    );
  }

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-h-[90dvh] overflow-y-auto">
        <form onSubmit={submit} className="grid gap-4">
          <DialogHeader>
            <DialogTitle>{item ? t("recurring.edit") : t("recurring.new")}</DialogTitle>
            <DialogDescription>{t("recurring.dialogHint")}</DialogDescription>
          </DialogHeader>
          <Field label={t("grocery.name")} htmlFor="r-name">
            <Input
              id="r-name"
              required
              autoComplete="off"
              placeholder={t("recurring.placeholder")}
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
          </Field>
          {!item && <GrocerySuggestions text={name} onPick={(n) => setName(n)} />}
          <Field label={t("grocery.qty")}>
            <QtyStepper value={qty} onChange={setQty} className="w-fit" />
          </Field>
          <Field label={t("recurring.repeat")}>
            <RepeatPicker value={every} onChange={setEvery} />
          </Field>
          <Field label={t("recurring.nextLabel")} htmlFor="r-next">
            <Input id="r-next" type="date" value={next} onChange={(e) => setNext(e.target.value)} />
          </Field>
          <DialogFooter>
            <Button type="button" variant="ghost" onClick={onClose}>
              {t("common.cancel")}
            </Button>
            <Button type="submit" disabled={!name.trim() || !every || !next} loading={save.isPending}>
              {t("common.save")}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export default function RecurringPage() {
  const { t } = useTranslation();
  const fmt = useFormat();
  const items = useRecurringGroceries();
  const save = useSaveRecurring();
  const del = useDeleteRecurring();
  const [editing, setEditing] = useState<RecurringGrocery | "new" | null>(null);

  return (
    <>
      <PageHeader
        back="/more"
        title={t("recurring.title")}
        subtitle={t("recurring.subtitle")}
        action={
          <Button size="icon" onClick={() => setEditing("new")} aria-label={t("recurring.new")}>
            <Plus />
          </Button>
        }
      />
      {items.isPending ? (
        <LoadingState rows={3} />
      ) : items.isError ? (
        <ErrorState error={items.error} onRetry={() => items.refetch()} />
      ) : !items.data.length ? (
        <EmptyState
          icon={Repeat}
          title={t("recurring.emptyTitle")}
          subtitle={t("recurring.emptySubtitle")}
          action={
            <Button onClick={() => setEditing("new")}>
              <Plus /> {t("recurring.new")}
            </Button>
          }
        />
      ) : (
        <div className="grid gap-2">
          {items.data.map((r) => {
            const c = matchCatalog(r.name);
            return (
              <Card key={r.id} className="py-3">
                <CardContent className="flex items-center gap-3 px-4">
                  <span className="text-2xl" aria-hidden>
                    {c ? itemEmoji(c) : "🛒"}
                  </span>
                  <button type="button" className="min-w-0 flex-1 text-start" onClick={() => setEditing(r)}>
                    <p className="truncate font-medium">
                      <bdi>{r.name}</bdi>
                      {r.quantity != null && <span className="text-muted-foreground"> ×{Number(r.quantity)}</span>}
                    </p>
                    <p className="text-sm text-muted-foreground">
                      {t(`recurring.every.${r.every_days}`, { defaultValue: t("recurring.everyDays", { count: r.every_days }) })}
                      {" · "}
                      {r.active ? t("recurring.nextOn", { date: fmt.date(r.next_on) }) : t("recurring.paused")}
                    </p>
                  </button>
                  <Switch checked={r.active} label={t("recurring.active")} onChange={(active) => save.mutate({ id: r.id, active })} />
                  <Button size="icon-sm" variant="ghost" aria-label={t("common.delete")} onClick={() => del.mutate(r.id)}>
                    <Trash2 />
                  </Button>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}
      {editing && <RecurringDialog item={editing === "new" ? null : editing} onClose={() => setEditing(null)} />}
    </>
  );
}
