"use client";

import { CalendarClock, CheckCircle2, Plus, Trash2 } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { PageHeader } from "@/components/AppShell";
import { DueBadge } from "@/components/DueBadge";
import { Field } from "@/components/Field";
import { RemindPicker } from "@/components/RemindPicker";
import { EmptyState, ErrorState, LoadingState } from "@/components/States";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { CATEGORIES, categoryLabel } from "@/lib/categories";
import { todayISO } from "@/lib/dates";
import { useFormat } from "@/lib/format";
import { useBills, useDeleteBill, usePayBill, useRestoreRow, useSaveBill } from "@/lib/home-queries";
import type { Bill, BillCycle } from "@/lib/home-types";
import { DEFAULT_REMINDERS } from "@/lib/reminders";
import { monthlyCost } from "@/lib/schedule";
import { useAppStore } from "@/lib/store";
import { toast } from "@/lib/toast";
import { cn } from "@/lib/utils";

const CYCLES: BillCycle[] = ["monthly", "quarterly", "yearly", "weekly", "once"];

/** Common Saudi household bills, offered as one-tap presets. */
const PRESETS: { key: string; category: string; cycle: BillCycle }[] = [
  { key: "electricity", category: "Bills", cycle: "monthly" },
  { key: "water", category: "Bills", cycle: "monthly" },
  { key: "internet", category: "Bills", cycle: "monthly" },
  { key: "mobile", category: "Bills", cycle: "monthly" },
  { key: "rent", category: "Home", cycle: "yearly" },
  { key: "streaming", category: "Entertainment", cycle: "monthly" },
  { key: "insurance", category: "Car", cycle: "yearly" },
];

function BillDialog({ bill, onClose }: { bill: Bill | null; onClose: () => void }) {
  const { t } = useTranslation();
  const locale = useAppStore((s) => s.locale);
  const save = useSaveBill();
  const [name, setName] = useState(bill?.name ?? "");
  const [provider, setProvider] = useState(bill?.provider ?? "");
  const [category, setCategory] = useState(bill?.category ?? "Bills");
  const [amount, setAmount] = useState(bill?.amount != null ? String(bill.amount) : "");
  const [cycle, setCycle] = useState<BillCycle>(bill?.cycle ?? "monthly");
  const [nextDue, setNextDue] = useState(bill?.next_due ?? todayISO());
  const [notes, setNotes] = useState(bill?.notes ?? "");
  const [remind, setRemind] = useState<number[]>(bill?.remind_offsets ?? [...DEFAULT_REMINDERS.bills]);

  function submit(e: React.FormEvent) {
    e.preventDefault();
    const n = parseFloat(amount.replace(",", "."));
    save.mutate(
      {
        id: bill?.id,
        name: name.trim(),
        provider: provider.trim() || null,
        category: category.trim() || null,
        amount: Number.isFinite(n) ? n : null,
        cycle,
        next_due: nextDue,
        notes: notes.trim() || null,
        active: true,
        remind_offsets: remind,
      },
      {
        onSuccess: () => {
          toast.success(t("common.saved"));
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
            <DialogTitle>{bill ? t("bills.edit") : t("bills.new")}</DialogTitle>
          </DialogHeader>
          {!bill && (
            <div className="flex flex-wrap gap-1.5">
              {PRESETS.map((p) => (
                <Button
                  key={p.key}
                  type="button"
                  size="xs"
                  variant="secondary"
                  onClick={() => {
                    setName(t(`bills.presets.${p.key}`));
                    setCategory(p.category);
                    setCycle(p.cycle);
                  }}
                >
                  {t(`bills.presets.${p.key}`)}
                </Button>
              ))}
            </div>
          )}
          <Field label={t("bills.name")} htmlFor="bill-name">
            <Input id="bill-name" placeholder={t("ph.billName")} required value={name} onChange={(e) => setName(e.target.value)} />
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label={t("bills.amount")} htmlFor="bill-amount">
              <Input
                id="bill-amount"
                inputMode="decimal"
                placeholder={t("bills.varies")}
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
              />
            </Field>
            <Field label={t("bills.nextDue")} htmlFor="bill-due">
              <Input id="bill-due" type="date" required value={nextDue} onChange={(e) => setNextDue(e.target.value)} />
            </Field>
          </div>
          <Field label={t("bills.cycle")}>
            <div className="flex flex-wrap gap-1.5">
              {CYCLES.map((c) => (
                <Button key={c} type="button" size="sm" variant={cycle === c ? "default" : "outline"} onClick={() => setCycle(c)}>
                  {t(`bills.cycles.${c}`)}
                </Button>
              ))}
            </div>
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label={t("bills.provider")} htmlFor="bill-provider">
              <Input id="bill-provider" placeholder={t("ph.billProvider")} value={provider} onChange={(e) => setProvider(e.target.value)} />
            </Field>
            <Field label={t("purchase.category")} htmlFor="bill-category">
              <Input
                id="bill-category" placeholder={t("ph.category")}
                list="bill-categories"
                value={categoryLabel(category, locale, "")}
                onChange={(e) => setCategory(e.target.value)}
              />
              <datalist id="bill-categories">
                {CATEGORIES.map((c) => (
                  <option key={c} value={categoryLabel(c, locale, c)} />
                ))}
              </datalist>
            </Field>
          </div>
          <RemindPicker value={remind} onChange={setRemind} />
          <Field label={t("purchase.notes")} htmlFor="bill-notes">
            <Textarea id="bill-notes" placeholder={t("ph.notes")} value={notes} onChange={(e) => setNotes(e.target.value)} />
          </Field>
          <DialogFooter>
            <Button type="button" variant="ghost" onClick={onClose}>
              {t("common.cancel")}
            </Button>
            <Button type="submit" disabled={!name.trim()} loading={save.isPending}>
              {t("common.save")}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function PayDialog({ bill, onClose }: { bill: Bill; onClose: () => void }) {
  const { t } = useTranslation();
  const pay = usePayBill();
  const [amount, setAmount] = useState(bill.amount != null ? String(bill.amount) : "");
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent>
        <form
          className="grid gap-4"
          onSubmit={(e) => {
            e.preventDefault();
            const n = parseFloat(amount.replace(",", "."));
            pay.mutate(
              { bill, amount: Number.isFinite(n) ? n : null },
              {
                onSuccess: () => {
                  toast.success(t("bills.paidToast", { name: bill.name }));
                  onClose();
                },
                onError: toast.error,
              },
            );
          }}
        >
          <DialogHeader>
            <DialogTitle dir="auto">{t("bills.payTitle", { name: bill.name })}</DialogTitle>
          </DialogHeader>
          <Field label={t("bills.amountPaid")} htmlFor="pay-amount">
            <Input id="pay-amount" placeholder={t("ph.amount")} inputMode="decimal" autoFocus value={amount} onChange={(e) => setAmount(e.target.value)} />
            <p className="text-xs text-muted-foreground">{t("bills.payHint")}</p>
          </Field>
          <DialogFooter>
            <Button type="button" variant="ghost" onClick={onClose}>
              {t("common.cancel")}
            </Button>
            <Button type="submit" loading={pay.isPending}>
              <CheckCircle2 /> {t("bills.markPaid")}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export default function BillsPage() {
  const { t } = useTranslation();
  const fmt = useFormat();
  const bills = useBills();
  const del = useDeleteBill();
  const restore = useRestoreRow("bills");
  const [editing, setEditing] = useState<Bill | null | "new">(null);
  const [paying, setPaying] = useState<Bill | null>(null);

  const active = bills.data?.filter((b) => b.active) ?? [];
  const done = bills.data?.filter((b) => !b.active) ?? [];
  const perMonth = active.reduce((s, b) => s + monthlyCost(b.amount != null ? Number(b.amount) : null, b.cycle), 0);

  function remove(b: Bill) {
    del.mutate(b.id, {
      onSuccess: () => toast.undo(t("common.deleted", { name: b.name }), () => restore.mutate(b)),
      onError: toast.error,
    });
  }

  return (
    <>
      <PageHeader
        back="/more"
        title={t("bills.title")}
        subtitle={active.length ? t("bills.perMonth", { amount: fmt.money(perMonth) }) : undefined}
        action={
          <Button size="icon" onClick={() => setEditing("new")} aria-label={t("bills.new")}>
            <Plus />
          </Button>
        }
      />
      {bills.isPending ? (
        <LoadingState />
      ) : bills.isError ? (
        <ErrorState error={bills.error} onRetry={() => bills.refetch()} />
      ) : !bills.data.length ? (
        <EmptyState
          icon={CalendarClock}
          title={t("bills.emptyTitle")}
          subtitle={t("bills.emptySubtitle")}
          action={<Button onClick={() => setEditing("new")}><Plus /> {t("bills.new")}</Button>}
        />
      ) : (
        <div className="grid gap-2">
          {[...active, ...done].map((b) => (
            <Card key={b.id} className={cn("py-3", !b.active && "opacity-60")}>
              <CardContent className="flex items-center gap-3 px-4">
                <button type="button" className="min-w-0 flex-1 text-start" onClick={() => setEditing(b)}>
                  <p className="truncate font-medium" dir="auto">
                    {b.name}
                  </p>
                  <p className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
                    {b.active ? <DueBadge date={b.next_due} soonDays={3} /> : t("bills.finished")}
                    <span>{t(`bills.cycles.${b.cycle}`)}</span>
                    {b.amount != null && <span className="tabular-nums">{fmt.money(Number(b.amount))}</span>}
                  </p>
                </button>
                {b.active && (
                  <Button size="sm" variant="secondary" onClick={() => setPaying(b)}>
                    <CheckCircle2 /> {t("bills.paid")}
                  </Button>
                )}
                <Button size="icon-sm" variant="ghost" onClick={() => remove(b)} aria-label={t("common.delete")}>
                  <Trash2 />
                </Button>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
      {editing && <BillDialog bill={editing === "new" ? null : editing} onClose={() => setEditing(null)} />}
      {paying && <PayDialog bill={paying} onClose={() => setPaying(null)} />}
    </>
  );
}
