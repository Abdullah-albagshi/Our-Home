"use client";

import { PiggyBank, Plus, Trash2 } from "lucide-react";
import { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { PageHeader } from "@/components/AppShell";
import { Field } from "@/components/Field";
import { MonthStartButton, useMonthLabel } from "@/components/MonthStart";
import { EmptyState, ErrorState, LoadingState } from "@/components/States";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { BudgetBar } from "@/app/home/dashboard";
import { CATEGORIES, categoryKey, categoryLabel, sameCategory } from "@/lib/categories";
import { todayISO } from "@/lib/dates";
import { useFormat } from "@/lib/format";
import { useBudgets, useDeleteBudget, useSaveBudget } from "@/lib/home-queries";
import type { Budget } from "@/lib/home-types";
import { useMonthStart, usePurchases } from "@/lib/queries";
import { monthKey } from "@/lib/month";
import { useAppStore } from "@/lib/store";
import { toast } from "@/lib/toast";

function BudgetDialog({ budget, onClose }: { budget: Budget | null; onClose: () => void }) {
  const { t } = useTranslation();
  const locale = useAppStore((s) => s.locale);
  const save = useSaveBudget();
  const [overall, setOverall] = useState(budget ? !budget.category : false);
  const [category, setCategory] = useState(budget?.category ? categoryLabel(budget.category, locale, "") : "");
  const [amount, setAmount] = useState(budget ? String(budget.monthly_amount) : "");
  const n = parseFloat(amount.replace(",", "."));

  function submit(e: React.FormEvent) {
    e.preventDefault();
    // Store built-in categories by their English key so both languages match.
    const cat = overall ? null : (categoryKey(category) ?? category.trim());
    save.mutate(
      { id: budget?.id, category: cat, monthly_amount: n },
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
      <DialogContent>
        <form onSubmit={submit} className="grid gap-4">
          <DialogHeader>
            <DialogTitle>{budget ? t("budgets.edit") : t("budgets.new")}</DialogTitle>
          </DialogHeader>
          <div className="flex gap-1.5">
            <Button type="button" size="sm" variant={overall ? "default" : "outline"} onClick={() => setOverall(true)}>
              {t("budgets.overall")}
            </Button>
            <Button type="button" size="sm" variant={!overall ? "default" : "outline"} onClick={() => setOverall(false)}>
              {t("budgets.forCategory")}
            </Button>
          </div>
          {!overall && (
            <Field label={t("purchase.category")} htmlFor="b-cat">
              <Input id="b-cat" placeholder={t("ph.category")} list="b-cats" required value={category} onChange={(e) => setCategory(e.target.value)} />
              <datalist id="b-cats">
                {CATEGORIES.map((c) => (
                  <option key={c} value={categoryLabel(c, locale, c)} />
                ))}
              </datalist>
            </Field>
          )}
          <Field label={t("budgets.monthly")} htmlFor="b-amount">
            <Input id="b-amount" placeholder={t("ph.amount")} inputMode="decimal" required value={amount} onChange={(e) => setAmount(e.target.value)} />
          </Field>
          <DialogFooter>
            <Button type="button" variant="ghost" onClick={onClose}>
              {t("common.cancel")}
            </Button>
            <Button type="submit" disabled={!(n >= 0) || save.isPending}>
              {t("common.save")}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export default function BudgetsPage() {
  const { t } = useTranslation();
  const fmt = useFormat();
  const locale = useAppStore((s) => s.locale);
  const budgets = useBudgets();
  const purchases = usePurchases();
  const del = useDeleteBudget();
  const [editing, setEditing] = useState<Budget | null | "new">(null);

  const startDay = useMonthStart();
  const nameOf = useMonthLabel();
  const month = monthKey(todayISO(), startDay);
  const spentFor = useMemo(() => {
    const rows = (purchases.data ?? []).filter((p) => monthKey(p.purchased_on, startDay) === month);
    return (category: string | null) =>
      rows.filter((p) => category == null || sameCategory(p.category, category)).reduce((s, p) => s + (Number(p.amount) || 0), 0);
  }, [purchases.data, month, startDay]);

  const sorted = [...(budgets.data ?? [])].sort((a, b) => (a.category == null ? -1 : b.category == null ? 1 : 0));

  return (
    <>
      <PageHeader
        back="/more"
        title={t("budgets.title")}
        subtitle={t("budgets.subtitle")}
        action={
          <Button size="icon" onClick={() => setEditing("new")} aria-label={t("budgets.new")}>
            <Plus />
          </Button>
        }
      />
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm font-medium">{nameOf(month)}</p>
        <MonthStartButton />
      </div>
      {budgets.isPending ? (
        <LoadingState rows={3} />
      ) : budgets.isError ? (
        <ErrorState error={budgets.error} onRetry={() => budgets.refetch()} />
      ) : !sorted.length ? (
        <EmptyState
          icon={PiggyBank}
          title={t("budgets.emptyTitle")}
          subtitle={t("budgets.emptySubtitle")}
          action={
            <Button onClick={() => setEditing("new")}>
              <Plus /> {t("budgets.new")}
            </Button>
          }
        />
      ) : (
        <div className="grid gap-2">
          {sorted.map((b) => (
            <Card key={b.id} className="py-3">
              <CardContent className="flex items-center gap-2 px-4">
                <button type="button" className="flex-1 text-start" onClick={() => setEditing(b)}>
                  <BudgetBar
                    label={b.category ? categoryLabel(b.category, locale, "") : t("budgets.overall")}
                    spent={spentFor(b.category)}
                    budget={Number(b.monthly_amount)}
                    money={fmt.money}
                  />
                </button>
                <Button size="icon-sm" variant="ghost" aria-label={t("common.delete")} onClick={() => del.mutate(b.id)}>
                  <Trash2 />
                </Button>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
      {editing && <BudgetDialog budget={editing === "new" ? null : editing} onClose={() => setEditing(null)} />}
    </>
  );
}
