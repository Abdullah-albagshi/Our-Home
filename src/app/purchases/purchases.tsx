"use client";

import { Apple, Loader2, LocateFixed, MapPin, Plus, Receipt, ScanText, Search, ShieldPlus, Store, Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { SavedAttachments, FilePicker } from "@/components/Attachments";
import { PageHeader } from "@/components/AppShell";
import { ReceiptItems } from "@/components/ReceiptItems";
import { Field } from "@/components/Field";
import { useMonthLabel } from "@/components/MonthStart";
import { EmptyState, ErrorState, LoadingState } from "@/components/States";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { todayISO } from "@/lib/dates";
import { useFormat } from "@/lib/format";
import { useDeletePurchase, useMonthStart, usePurchases, useSavePurchase, type PurchaseInput } from "@/lib/queries";
import { monthKey } from "@/lib/month";
import { scanReceipt } from "@/lib/receipt/client";
import { checkReceiptDate } from "@/lib/receipt/schema";
import { usePurchaseItems, useSavePurchaseItems, type PurchaseItem } from "@/lib/scan-queries";
import { toast } from "@/lib/toast";
import type { Purchase } from "@/lib/types";
import { mapsUrl } from "@/lib/utils";

const empty = (): PurchaseInput => ({
  title: "",
  store: "",
  purchased_on: todayISO(),
  amount: 0,
  category: "",
  notes: "",
  location_name: "",
  latitude: null,
  longitude: null,
});

const round2 = (n: number) => Math.round(n * 100) / 100;

function PurchaseDialog({
  purchase,
  open,
  onClose,
  scanFile,
}: {
  purchase: Purchase | null;
  open: boolean;
  onClose: () => void;
  /** A receipt photo picked from the list screen: read it as soon as the form opens. */
  scanFile?: File | null;
}) {
  const { t } = useTranslation();
  const fmt = useFormat();
  const router = useRouter();
  const save = useSavePurchase();
  const del = useDeletePurchase();
  const [values, setValues] = useState<PurchaseInput>(() => (purchase ? { ...purchase } : empty()));
  const [amount, setAmount] = useState(purchase ? String(purchase.amount) : "");
  const [files, setFiles] = useState<File[]>([]);
  const set = <K extends keyof PurchaseInput>(k: K, v: PurchaseInput[K]) => setValues((s) => ({ ...s, [k]: v }));
  const [locating, setLocating] = useState(false);
  const [locError, setLocError] = useState<string | null>(null);
  const savedItems = usePurchaseItems(purchase?.id ?? null);
  const saveItems = useSavePurchaseItems();
  // null until the user (or a scan) changes the items; until then the saved ones are shown.
  const [editedItems, setEditedItems] = useState<PurchaseItem[] | null>(null);
  const items = editedItems ?? savedItems.data ?? [];
  const [scanning, setScanning] = useState(false);
  const scanInput = useRef<HTMLInputElement>(null);

  async function readReceipt(file: File) {
    setScanning(true);
    setFiles((f) => (f.includes(file) ? f : [...f, file]));
    try {
      const r = await scanReceipt(file);
      const lines: PurchaseItem[] = r.items.map((i) => ({
        name: i.name,
        quantity: i.quantity,
        unit_price: i.unit_price,
        total: i.total ?? (i.unit_price != null ? round2(i.unit_price * (i.quantity ?? 1)) : null),
      }));
      const total = r.total ?? (lines.length ? round2(lines.reduce((s, i) => s + (i.total ?? 0), 0)) : null);
      const scannedDate = checkReceiptDate(r.date, todayISO());
      setValues((s) => ({
        ...s,
        title: s.title || r.title,
        store: r.store || s.store,
        purchased_on: scannedDate.date ?? s.purchased_on,
        category: r.category || s.category,
        location_name: s.location_name || r.store || "",
      }));
      if (total != null) setAmount(String(total));
      if (lines.length) setEditedItems(lines);
      toast.success(t("scan.receiptRead", { count: lines.length }));
      // An old year is usually a misread: say so, since a wrong year drops it out of this month's totals.
      if (scannedDate.old && scannedDate.date) toast.warning(t("scan.checkDate", { date: fmt.date(scannedDate.date) }));
    } catch (err) {
      toast.error(err);
    } finally {
      setScanning(false);
    }
  }

  const scanned = useRef(false);
  useEffect(() => {
    if (scanFile && !scanned.current) {
      scanned.current = true;
      void readReceipt(scanFile);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [scanFile]);

  function useCurrentLocation() {
    if (!navigator.geolocation) return setLocError(t("purchase.locationUnavailable"));
    setLocating(true);
    setLocError(null);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setValues((s) => ({
          ...s,
          latitude: Math.round(pos.coords.latitude * 1e6) / 1e6,
          longitude: Math.round(pos.coords.longitude * 1e6) / 1e6,
        }));
        setLocating(false);
      },
      () => {
        setLocError(t("purchase.locationUnavailable"));
        setLocating(false);
      },
      { enableHighAccuracy: true, timeout: 10_000 },
    );
  }
  const mapLink = mapsUrl(values.location_name || null, values.latitude, values.longitude);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const id = await save.mutateAsync({
      id: purchase?.id,
      values: {
        title: values.title.trim(),
        store: values.store?.trim() || null,
        purchased_on: values.purchased_on,
        amount: Number(amount) || 0,
        category: values.category?.trim() || null,
        notes: values.notes?.trim() || null,
        location_name: values.location_name?.trim() || null,
        latitude: values.latitude,
        longitude: values.longitude,
      },
      files,
    });
    if (editedItems) await saveItems.mutateAsync({ purchaseId: id, items: editedItems });
    onClose();
  }

  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-h-[90dvh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{purchase ? t("purchase.edit") : t("purchase.new")}</DialogTitle>
        </DialogHeader>
        <form onSubmit={submit} className="grid gap-4">
          <input
            ref={scanInput}
            type="file"
            accept="image/*,application/pdf"
            hidden
            onChange={(e) => {
              const f = e.target.files?.[0];
              e.target.value = "";
              if (f) void readReceipt(f);
            }}
          />
          <Button type="button" variant="secondary" disabled={scanning} onClick={() => scanInput.current?.click()}>
            {scanning ? <Loader2 className="animate-spin" /> : <ScanText />}
            {scanning ? t("scan.reading") : t("scan.receipt")}
          </Button>
          <Field label={t("purchase.title")} htmlFor="p-title">
            <Input id="p-title" placeholder={t("ph.purchaseTitle")} required value={values.title} onChange={(e) => set("title", e.target.value)} />
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label={t("purchase.amount")} htmlFor="p-amount">
              <Input
                id="p-amount" placeholder={t("ph.amount")}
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
              <Input id="p-store" placeholder={t("ph.store")} value={values.store ?? ""} onChange={(e) => set("store", e.target.value)} />
            </Field>
            <Field label={t("purchase.category")} htmlFor="p-category">
              <Input id="p-category" placeholder={t("ph.category")} value={values.category ?? ""} onChange={(e) => set("category", e.target.value)} />
            </Field>
          </div>
          <Field label={t("purchase.location")} htmlFor="p-location">
            <div className="flex gap-2">
              <Input
                id="p-location"
                placeholder={t("purchase.locationPlaceholder")}
                value={values.location_name ?? ""}
                onChange={(e) => set("location_name", e.target.value)}
              />
              <Button
                type="button"
                variant="outline"
                size="icon-lg"
                className="shrink-0"
                aria-label={t("purchase.useMyLocation")}
                title={t("purchase.useMyLocation")}
                disabled={locating}
                onClick={useCurrentLocation}
              >
                <LocateFixed />
              </Button>
            </div>
            {(values.latitude != null || locError || mapLink) && (
              <p className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                {values.latitude != null && (
                  <span dir="ltr">
                    {values.latitude}, {values.longitude}
                  </span>
                )}
                {mapLink && (
                  <a href={mapLink} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-primary underline">
                    <MapPin className="size-3" /> {t("purchase.openInMaps")}
                  </a>
                )}
                {values.latitude != null && (
                  <button type="button" className="underline" onClick={() => setValues((s) => ({ ...s, latitude: null, longitude: null }))}>
                    {t("purchase.clearPin")}
                  </button>
                )}
                {locError && <span className="text-destructive">{locError}</span>}
              </p>
            )}
          </Field>
          <Field label={t("scan.items")}>
            <ReceiptItems items={items} onChange={setEditedItems} />
          </Field>
          <Field label={t("purchase.notes")} htmlFor="p-notes">
            <Textarea id="p-notes" placeholder={t("ph.notes")} rows={2} value={values.notes ?? ""} onChange={(e) => set("notes", e.target.value)} />
          </Field>
          <Field label={t("purchase.receipts")}>
            {purchase && <SavedAttachments owner={{ kind: "purchase", id: purchase.id }} editable />}
            <FilePicker label={t("purchase.addReceipt")} files={files} onChange={setFiles} />
          </Field>
          {(save.error || saveItems.error) && (
            <p className="text-sm text-destructive">{(save.error ?? saveItems.error)?.message}</p>
          )}
          <DialogFooter className="gap-2 sm:justify-between">
            {purchase && (
              <div className="flex gap-2">
                <Button
                  loading={del.isPending}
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
            <Button type="submit" disabled={scanning} loading={save.isPending || saveItems.isPending}>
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
  const [scanFile, setScanFile] = useState<File | null>(null);
  const scanInput = useRef<HTMLInputElement>(null);

  const startDay = useMonthStart();
  const nameOf = useMonthLabel();
  const month = monthKey(todayISO(), startDay);
  const monthTotal = useMemo(
    () => (data ?? []).filter((p) => monthKey(p.purchased_on, startDay) === month).reduce((s, p) => s + p.amount, 0),
    [data, month, startDay],
  );
  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return data ?? [];
    return (data ?? []).filter((p) =>
      [p.title, p.store, p.category, p.notes, p.location_name].some((f) => f?.toLowerCase().includes(q)),
    );
  }, [data, query]);

  return (
    <>
      <PageHeader
        title={t("tabs.purchases")}
        subtitle={data && t("purchase.count", { count: data.length })}
      />
      <Card className="mb-4 gap-1 bg-primary/15 p-4">
        <p className="text-sm text-muted-foreground">{t("purchase.thisMonth")}
          {startDay !== 1 && ` · ${nameOf(month)}`}
        </p>
        <p className="text-2xl font-semibold tabular-nums">{fmt.money(monthTotal)}</p>
      </Card>
      <div className="relative mb-4">
        <Search className="absolute start-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
        <Input className="ps-9" placeholder={t("common.search")} value={query} onChange={(e) => setQuery(e.target.value)} />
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
                  <p className="flex items-center gap-1.5">
                    <span dir="auto" className="truncate font-medium">{p.title}</span>
                    {p.source === "apple_pay" && (
                      <span className="inline-flex shrink-0 items-center gap-0.5 rounded-full bg-secondary px-1.5 py-0.5 text-[11px] text-muted-foreground">
                        <Apple className="size-3" /> Pay
                      </span>
                    )}
                  </p>
                  <p className="flex items-center gap-1 truncate text-xs text-muted-foreground">
                    {fmt.date(p.purchased_on)}
                    {p.store && (
                      <>
                        {" · "}
                        <Store className="size-3" /> <span dir="auto">{p.store}</span>
                      </>
                    )}
                    {p.location_name && (
                      <>
                        {" · "}
                        <MapPin className="size-3" /> <span dir="auto">{p.location_name}</span>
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

      <input
        ref={scanInput}
        type="file"
        accept="image/*,application/pdf"
        hidden
        onChange={(e) => {
          const f = e.target.files?.[0];
          e.target.value = "";
          if (!f) return;
          setScanFile(f);
          setEditing("new");
        }}
      />
      <Button
        size="icon"
        variant="secondary"
        className="fixed end-6 bottom-40 z-30 size-12 rounded-full shadow-lg"
        aria-label={t("scan.receipt")}
        title={t("scan.receipt")}
        onClick={() => scanInput.current?.click()}
      >
        <ScanText className="size-5" />
      </Button>
      <Button
        data-guide="purchase-new"
        size="icon"
        className="fixed end-5 bottom-24 z-30 size-14 rounded-full shadow-lg"
        aria-label={t("purchase.new")}
        onClick={() => {
          setScanFile(null);
          setEditing("new");
        }}
      >
        <Plus className="size-6" />
      </Button>
      {editing && (
        <PurchaseDialog
          key={editing === "new" ? "new" : editing.id}
          purchase={editing === "new" ? null : editing}
          open
          scanFile={editing === "new" ? scanFile : null}
          onClose={() => {
            setEditing(null);
            setScanFile(null);
          }}
        />
      )}
    </>
  );
}
