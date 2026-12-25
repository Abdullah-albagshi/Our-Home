"use client";

import { CheckCircle2 } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { BrandTile } from "@/components/BrandTile";
import { Field } from "@/components/Field";
import { RemindPicker } from "@/components/RemindPicker";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { HOUSE_BILLS, SUBSCRIPTIONS } from "@/lib/brands";
import { CATEGORIES, categoryLabel } from "@/lib/categories";
import { todayISO } from "@/lib/dates";
import { usePayBill, useSaveBill } from "@/lib/home-queries";
import type { Bill, BillCycle } from "@/lib/home-types";
import { DEFAULT_REMINDERS } from "@/lib/reminders";
import { useAppStore } from "@/lib/store";
import { toast } from "@/lib/toast";
import { cn } from "@/lib/utils";

const CYCLES: BillCycle[] = ["monthly", "quarterly", "yearly", "weekly", "once"];

/** A quick pick fills the name, category and how often it repeats. */
function QuickPicks({ selected, onPick }: { selected: string; onPick: (b: (typeof SUBSCRIPTIONS)[number], name: string) => void }) {
  const { t } = useTranslation();
  const locale = useAppStore((s) => s.locale);
  return (
    <div className="grid gap-3">
      {[
        { key: "subscriptions", list: SUBSCRIPTIONS.filter((b) => !b.hidden) },
        { key: "houseBills", list: HOUSE_BILLS },
      ].map(({ key, list }) => (
        <div key={key} className="grid gap-1.5">
          <p className="text-xs font-medium text-muted-foreground">{t(`bills.${key}`)}</p>
          <div className="-mx-6 flex snap-x gap-1 overflow-x-auto px-6 py-1 [scrollbar-width:none]">
            {list.map((b) => {
              const name = locale === "ar" ? b.ar : b.en;
              return (
                <button
                  key={b.key}
                  type="button"
                  aria-pressed={selected === name}
                  onClick={() => onPick(b, name)}
                  className={cn(
                    "flex w-18 shrink-0 snap-start flex-col items-center gap-1.5 rounded-lg p-1.5 transition active:scale-95",
                    selected === name ? "bg-primary/12 ring-1 ring-primary" : "hover:bg-secondary",
                  )}
                >
                  <BrandTile name={b.en} className="size-10" />
                  <span className="line-clamp-2 text-center text-[11px] leading-tight">{name}</span>
                </button>
              );
            })}
          </div>
        </div>
      ))}
    </div>
  );
}

export function BillDialog({
  bill,
  defaultDue,
  onClose,
}: {
  bill: Bill | null;
  /** First due date for a new bill, e.g. the day tapped in the calendar. */
  defaultDue?: string;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  const locale = useAppStore((s) => s.locale);
  const save = useSaveBill();
  const [name, setName] = useState(bill?.name ?? "");
  const [provider, setProvider] = useState(bill?.provider ?? "");
  const [category, setCategory] = useState(bill?.category ?? "Bills");
  const [amount, setAmount] = useState(bill?.amount != null ? String(bill.amount) : "");
  const [cycle, setCycle] = useState<BillCycle>(bill?.cycle ?? "monthly");
  const [nextDue, setNextDue] = useState(bill?.next_due ?? defaultDue ?? todayISO());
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
            <QuickPicks
              selected={name}
              onPick={(b, picked) => {
                setName(picked);
                setCategory(b.category ?? "Entertainment");
                setCycle(b.cycle ?? "monthly");
              }}
            />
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

export function PayDialog({ bill, onClose }: { bill: Bill; onClose: () => void }) {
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
