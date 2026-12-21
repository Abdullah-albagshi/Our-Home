"use client";

import { Plus, ShieldCheck, Trash2 } from "lucide-react";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";
import { useTranslation } from "react-i18next";
import { FilePicker, SavedAttachments } from "@/components/Attachments";
import { PageHeader } from "@/components/AppShell";
import { Field } from "@/components/Field";
import { RemindPicker } from "@/components/RemindPicker";
import { EmptyState, ErrorState, LoadingState } from "@/components/States";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { addMonths, todayISO } from "@/lib/dates";
import { useFormat } from "@/lib/format";
import { useDeleteWarranty, usePurchases, useSaveWarranty, useWarranties } from "@/lib/queries";
import type { Purchase, Warranty } from "@/lib/types";
import { DEFAULT_REMINDERS } from "@/lib/reminders";
import { cn } from "@/lib/utils";
import { computeEndDate, warrantyStatus, type DurationChoice } from "@/lib/warranty";

type Draft = { warranty: Warranty | null; fromPurchase: Purchase | null };

function WarrantyDialog({ draft, onClose }: { draft: Draft; onClose: () => void }) {
  const { t } = useTranslation();
  const fmt = useFormat();
  const save = useSaveWarranty();
  const del = useDeleteWarranty();
  const w = draft.warranty;
  const p = draft.fromPurchase;

  const [product, setProduct] = useState(w?.product ?? p?.title ?? "");
  const [brand, setBrand] = useState(w?.brand ?? "");
  const [serial, setSerial] = useState(w?.serial_number ?? "");
  const [provider, setProvider] = useState(w?.provider ?? p?.store ?? "");
  const [notes, setNotes] = useState(w?.notes ?? "");
  const [start, setStart] = useState(w?.start_date ?? p?.purchased_on ?? todayISO());
  const [choice, setChoice] = useState<DurationChoice>(
    w ? (w.duration_months === 12 ? "12" : w.duration_months === 24 ? "24" : "custom") : "12",
  );
  const [customEnd, setCustomEnd] = useState(w?.end_date ?? addMonths(todayISO(), 6));
  const [remind, setRemind] = useState<number[]>(w?.remind_offsets ?? [...DEFAULT_REMINDERS.warranties]);
  const [files, setFiles] = useState<File[]>([]);
  const end = computeEndDate(start, choice, customEnd);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    await save.mutateAsync({
      id: w?.id,
      values: {
        product: product.trim(),
        brand: brand.trim() || null,
        serial_number: serial.trim() || null,
        provider: provider.trim() || null,
        notes: notes.trim() || null,
        start_date: start,
        duration_months: choice === "custom" ? null : Number(choice),
        end_date: end,
        remind_offsets: remind,
        purchase_id: w?.purchase_id ?? p?.id ?? null,
      },
      files,
    });
    onClose();
  }

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-h-[90dvh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{w ? t("warranty.edit") : t("warranty.new")}</DialogTitle>
        </DialogHeader>
        <form onSubmit={submit} className="grid gap-4">
          <Field label={t("warranty.product")} htmlFor="w-product">
            <Input id="w-product" placeholder={t("ph.product")} required value={product} onChange={(e) => setProduct(e.target.value)} />
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label={t("warranty.brand")} htmlFor="w-brand">
              <Input id="w-brand" placeholder={t("ph.brand")} value={brand} onChange={(e) => setBrand(e.target.value)} />
            </Field>
            <Field label={t("warranty.serial")} htmlFor="w-serial">
              <Input id="w-serial" placeholder={t("ph.serial")} value={serial} onChange={(e) => setSerial(e.target.value)} />
            </Field>
          </div>
          <Field label={t("warranty.startDate")} htmlFor="w-start">
            <Input id="w-start" type="date" required value={start} onChange={(e) => setStart(e.target.value)} />
          </Field>
          <Field label={t("warranty.duration")}>
            <Tabs value={choice} onValueChange={(v) => setChoice(v as DurationChoice)}>
              <TabsList className="w-full">
                <TabsTrigger value="12">{t("warranty.oneYear")}</TabsTrigger>
                <TabsTrigger value="24">{t("warranty.twoYears")}</TabsTrigger>
                <TabsTrigger value="custom">{t("warranty.custom")}</TabsTrigger>
              </TabsList>
            </Tabs>
          </Field>
          {choice === "custom" ? (
            <Field label={t("warranty.endDate")} htmlFor="w-end">
              <Input id="w-end" type="date" required min={start} value={customEnd} onChange={(e) => setCustomEnd(e.target.value)} />
            </Field>
          ) : (
            <p className="rounded-md bg-secondary px-3 py-2 text-sm">
              {t("warranty.endDate")}: <span className="font-semibold">{fmt.date(end)}</span>
            </p>
          )}
          <RemindPicker value={remind} onChange={setRemind} />
          <Field label={t("warranty.provider")} htmlFor="w-provider">
            <Input id="w-provider" placeholder={t("ph.warrantyProvider")} value={provider} onChange={(e) => setProvider(e.target.value)} />
          </Field>
          <Field label={t("warranty.notes")} htmlFor="w-notes">
            <Textarea id="w-notes" placeholder={t("ph.notes")} rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} />
          </Field>
          <Field label={t("warranty.documents")}>
            {w && <SavedAttachments owner={{ kind: "warranty", id: w.id }} editable />}
            {(w?.purchase_id ?? p?.id) && (
              <SavedAttachments owner={{ kind: "purchase", id: (w?.purchase_id ?? p?.id)! }} />
            )}
            <FilePicker label={t("purchase.addReceipt")} files={files} onChange={setFiles} />
          </Field>
          {save.error && <p className="text-sm text-destructive">{save.error.message}</p>}
          <DialogFooter className="gap-2 sm:justify-between">
            {w && (
              <Button
                loading={del.isPending}
                type="button"
                variant="ghost"
                className="text-destructive"
                onClick={async () => {
                  if (!confirm(t("common.confirmDelete"))) return;
                  await del.mutateAsync(w.id);
                  onClose();
                }}
              >
                <Trash2 /> {t("common.delete")}
              </Button>
            )}
            <Button type="submit" loading={save.isPending}>
              {t("common.save")}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function StatusBadge({ endDate }: { endDate: string }) {
  const { t } = useTranslation();
  const s = warrantyStatus(endDate);
  const label =
    s.kind === "expired"
      ? t("warranty.expiredAgo", { count: s.days })
      : s.kind === "today"
        ? t("warranty.expiresToday")
        : t("warranty.daysLeft", { count: s.days });
  return (
    <Badge
      variant="outline"
      className={cn(
        "whitespace-nowrap",
        s.kind === "active" && "border-success/40 text-success",
        (s.kind === "soon" || s.kind === "today") && "border-warning/40 text-warning",
        s.kind === "expired" && "text-muted-foreground",
      )}
    >
      {label}
    </Badge>
  );
}

function WarrantiesContent() {
  const { t } = useTranslation();
  const fmt = useFormat();
  const router = useRouter();
  const params = useSearchParams();
  const { data, isPending, error, refetch } = useWarranties();
  const purchases = usePurchases();
  const [draft, setDraft] = useState<Draft | null>(null);

  // Opened from a purchase ("Add warranty"): prefill from it until the dialog is closed.
  const fromId = params.get("purchase");
  const fromDraft: Draft | null =
    fromId && purchases.data
      ? { warranty: null, fromPurchase: purchases.data.find((x) => x.id === fromId) ?? null }
      : null;
  const shown = draft ?? fromDraft;
  const closeDialog = () => {
    setDraft(null);
    if (fromId) router.replace("/warranties");
  };

  const active = data?.filter((w) => warrantyStatus(w.end_date).kind !== "expired") ?? [];
  const expired = data?.filter((w) => warrantyStatus(w.end_date).kind === "expired").reverse() ?? [];

  const list = (items: Warranty[]) => (
    <ul className="grid gap-2">
      {items.map((w) => (
        <li key={w.id}>
          <button
            className="flex w-full items-center gap-3 rounded-lg border bg-card px-3 py-3 text-start transition-colors hover:bg-accent"
            onClick={() => setDraft({ warranty: w, fromPurchase: null })}
          >
            <div className="rounded-md bg-secondary p-2 text-primary">
              <ShieldCheck className="size-5" />
            </div>
            <div className="min-w-0 flex-1">
              <p dir="auto" className="truncate font-medium">
                {w.product}
                {w.brand && <span className="text-muted-foreground"> · {w.brand}</span>}
              </p>
              <p className="text-xs text-muted-foreground">
                {fmt.date(w.start_date)} – {fmt.date(w.end_date)}
              </p>
            </div>
            <StatusBadge endDate={w.end_date} />
          </button>
        </li>
      ))}
    </ul>
  );

  return (
    <>
      <PageHeader back="/more" title={t("tabs.warranties")} />
      {isPending ? (
        <LoadingState />
      ) : error ? (
        <ErrorState error={error} onRetry={refetch} />
      ) : !data.length ? (
        <EmptyState icon={ShieldCheck} title={t("warranty.emptyTitle")} subtitle={t("warranty.emptySubtitle")} />
      ) : (
        <div className="grid gap-6">
          {active.length > 0 && (
            <section className="grid gap-2">
              <h2 className="text-sm font-medium text-muted-foreground">{t("warranty.active")}</h2>
              {list(active)}
            </section>
          )}
          {expired.length > 0 && (
            <section className="grid gap-2 opacity-80">
              <h2 className="text-sm font-medium text-muted-foreground">{t("warranty.expired")}</h2>
              {list(expired)}
            </section>
          )}
        </div>
      )}
      <Button
        size="icon"
        className="fixed end-5 bottom-24 z-30 size-14 rounded-full shadow-lg"
        aria-label={t("warranty.new")}
        onClick={() => setDraft({ warranty: null, fromPurchase: null })}
      >
        <Plus className="size-6" />
      </Button>
      {shown && <WarrantyDialog key={shown.warranty?.id ?? "new"} draft={shown} onClose={closeDialog} />}
    </>
  );
}

export default function WarrantiesPage() {
  return (
    <Suspense fallback={<LoadingState />}>
      <WarrantiesContent />
    </Suspense>
  );
}
