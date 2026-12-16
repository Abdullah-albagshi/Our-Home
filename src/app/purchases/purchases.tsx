"use client";

import { Plus, Receipt, Search, ShieldPlus, Store, Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { SavedAttachments, FilePicker } from "@/components/Attachments";
import { PageHeader } from "@/components/AppShell";
import { Field } from "@/components/Field";
import { EmptyState, ErrorState, LoadingState } from "@/components/States";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { todayISO } from "@/lib/dates";
import { useFormat } from "@/lib/format";
import { useDeletePurchase, usePurchases, useSavePurchase, type PurchaseInput } from "@/lib/queries";
import type { Purchase } from "@/lib/types";

const empty = (): PurchaseInput => ({
  title: "",
  store: "",
  purchased_on: todayISO(),
  amount: 0,
  category: "",
  notes: "",
});

function PurchaseDialog({ purchase, open, onClose }: { purchase: Purchase | null; open: boolean; onClose: () => void }) {
  const { t } = useTranslation();
  const router = useRouter();
  const save = useSavePurchase();
  const del = useDeletePurchase();
  const [values, setValues] = useState<PurchaseInput>(() => (purchase ? { ...purchase } : empty()));
  const [amount, setAmount] = useState(purchase ? String(purchase.amount) : "");
  const [files, setFiles] = useState<File[]>([]);
  const set = <K extends keyof PurchaseInput>(k: K, v: PurchaseInput[K]) => setValues((s) => ({ ...s, [k]: v }));

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    await save.mutateAsync({
      id: purchase?.id,
      values: {
        title: values.title.trim(),
        store: values.store?.trim() || null,
        purchased_on: values.purchased_on,
        amount: Number(amount) || 0,
        category: values.category?.trim() || null,
        notes: values.notes?.trim() || null,
      },
      files,
    });
    onClose();
  }

  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-h-[90dvh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{purchase ? t("purchase.edit") : t("purchase.new")}</DialogTitle>
        </DialogHeader>
        <form onSubmit={submit} className="grid gap-4">
          <Field label={t("purchase.title")} htmlFor="p-title">
            <Input id="p-title" dir="auto" required value={values.title} onChange={(e) => set("title", e.target.value)} />
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label={t("purchase.amount")} htmlFor="p-amount">
              <Input
                id="p-amount"
                type="number"
                inputMode="decimal"
                min={0}
                step="0.01"
                required
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
              />
            </Field>
            <Field label={t("purchase.date")} htmlFor="p-date">
              <Input id="p-date" type="date" required value={values.purchased_on} onChange={(e) => set("purchased_on", e.target.value)} />
            </Field>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <Field label={t("purchase.store")} htmlFor="p-store">
              <Input id="p-store" dir="auto" value={values.store ?? ""} onChange={(e) => set("store", e.target.value)} />
            </Field>
            <Field label={t("purchase.category")} htmlFor="p-category">
              <Input id="p-category" dir="auto" value={values.category ?? ""} onChange={(e) => set("category", e.target.value)} />
            </Field>
          </div>
          <Field label={t("purchase.notes")} htmlFor="p-notes">
            <Textarea id="p-notes" dir="auto" rows={2} value={values.notes ?? ""} onChange={(e) => set("notes", e.target.value)} />
          </Field>
          <Field label={t("purchase.receipts")}>
            {purchase && <SavedAttachments owner={{ kind: "purchase", id: purchase.id }} editable />}
            <FilePicker label={t("purchase.addReceipt")} files={files} onChange={setFiles} />
          </Field>
          {save.error && <p className="text-sm text-destructive">{save.error.message}</p>}
          <DialogFooter className="gap-2 sm:justify-between">
            {purchase && (
              <div className="flex gap-2">
                <Button
                  type="button"
                  variant="ghost"
                  className="text-destructive"
                  onClick={async () => {
                    if (!confirm(t("common.confirmDelete"))) return;
                    await del.mutateAsync(purchase.id);
                    onClose();
                  }}
                >
                  <Trash2 /> {t("common.delete")}
                </Button>
                <Button type="button" variant="outline" onClick={() => router.push(`/warranties?purchase=${purchase.id}`)}>
                  <ShieldPlus /> {t("purchase.addWarranty")}
                </Button>
              </div>
            )}
            <Button type="submit" disabled={save.isPending}>
              {t("common.save")}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export default function PurchasesPage() {
  const { t } = useTranslation();
  const fmt = useFormat();
  const { data, isPending, error, refetch } = usePurchases();
  const [query, setQuery] = useState("");
  const [editing, setEditing] = useState<Purchase | "new" | null>(null);

  const monthKey = todayISO().slice(0, 7);
  const monthTotal = useMemo(
    () => (data ?? []).filter((p) => p.purchased_on.startsWith(monthKey)).reduce((s, p) => s + p.amount, 0),
    [data, monthKey],
  );
  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return data ?? [];
    return (data ?? []).filter((p) => [p.title, p.store, p.category, p.notes].some((f) => f?.toLowerCase().includes(q)));
  }, [data, query]);

  return (
    <>
      <PageHeader
        title={t("tabs.purchases")}
        subtitle={data && t("purchase.count", { count: data.length })}
      />
      <Card className="mb-4 gap-1 bg-primary/15 p-4">
        <p className="text-sm text-muted-foreground">{t("purchase.thisMonth")}</p>
        <p className="text-2xl font-bold">{fmt.money(monthTotal)}</p>
      </Card>
      <div className="relative mb-4">
        <Search className="absolute start-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
        <Input dir="auto" className="ps-9" placeholder={t("common.search")} value={query} onChange={(e) => setQuery(e.target.value)} />
      </div>

      {isPending ? (
        <LoadingState />
      ) : error ? (
        <ErrorState error={error} onRetry={refetch} />
      ) : !data.length ? (
        <EmptyState icon={Receipt} title={t("purchase.emptyTitle")} subtitle={t("purchase.emptySubtitle")} />
      ) : (
        <ul className="grid gap-2">
          {filtered.map((p) => (
            <li key={p.id}>
              <button
                className="flex w-full items-center gap-3 rounded-lg border bg-card px-3 py-3 text-start transition-colors hover:bg-accent"
                onClick={() => setEditing(p)}
              >
                <div className="rounded-md bg-secondary p-2 text-primary">
                  <Receipt className="size-5" />
                </div>
                <div className="min-w-0 flex-1">
                  <p dir="auto" className="truncate text-start font-medium">{p.title}</p>
                  <p className="flex items-center gap-1 truncate text-xs text-muted-foreground">
                    {fmt.date(p.purchased_on)}
                    {p.store && (
                      <>
                        {" · "}
                        <Store className="size-3" /> <span dir="auto">{p.store}</span>
                      </>
                    )}
                  </p>
                </div>
                <p className="font-semibold whitespace-nowrap">{fmt.money(p.amount, p.currency)}</p>
              </button>
            </li>
          ))}
        </ul>
      )}

      <Button
        size="icon"
        className="fixed end-5 bottom-24 z-30 size-14 rounded-full shadow-lg"
        aria-label={t("purchase.new")}
        onClick={() => setEditing("new")}
      >
        <Plus className="size-6" />
      </Button>
      {editing && (
        <PurchaseDialog
          key={editing === "new" ? "new" : editing.id}
          purchase={editing === "new" ? null : editing}
          open
          onClose={() => setEditing(null)}
        />
      )}
    </>
  );
}
