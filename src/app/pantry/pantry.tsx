"use client";

import { AlertTriangle, Check, Minus, PackageOpen, Plus, ShoppingBasket } from "lucide-react";
import { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { toast as sonner } from "sonner";
import { PageHeader } from "@/components/AppShell";
import { Field } from "@/components/Field";
import { RemindPicker } from "@/components/RemindPicker";
import { GrocerySuggestions } from "@/components/GrocerySuggestions";
import { EmptyState, ErrorState, LoadingState } from "@/components/States";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { parseAmount } from "@/lib/amount";
import { itemEmoji } from "@/lib/catalog-emoji";
import { daysUntil, todayISO } from "@/lib/dates";
import { useFormat } from "@/lib/format";
import { matchCatalog } from "@/lib/grocery-catalog";
import {
  defaultLocation,
  expiryState,
  PANTRY_LOCATIONS,
  sortPantry,
  suggestExpiry,
  type PantryItem,
  type PantryLocation,
} from "@/lib/kitchen";
import {
  useAddPantryItems,
  useDeletePantryItem,
  usePantry,
  useRestoreKitchenRow,
  useSavePantryItem,
  useSetPantryQuantity,
} from "@/lib/kitchen-queries";
import { useAddGrocery, useGroceries } from "@/lib/queries";
import { DEFAULT_REMINDERS } from "@/lib/reminders";
import { haptic, toast } from "@/lib/toast";
import type { GroceryItem } from "@/lib/types";
import { cn } from "@/lib/utils";

const LOCATION_EMOJI: Record<PantryLocation, string> = { fridge: "🧊", freezer: "❄️", cupboard: "🗄️" };

/** "Expires in 3 days" / "Expired 2 days ago", coloured by how close it is. */
function ExpiryBadge({ date }: { date: string }) {
  const { t } = useTranslation();
  const fmt = useFormat();
  const days = daysUntil(date);
  const state = expiryState(date);
  const label =
    days < 0
      ? t("pantry.expired", { count: -days })
      : days === 0
        ? t("pantry.expiresToday")
        : days <= 14
          ? t("pantry.expiresIn", { count: days })
          : t("pantry.expiresOn", { date: fmt.date(date) });
  return (
    <Badge
      variant="secondary"
      className={cn(state === "expired" && "bg-destructive/15 text-destructive", state === "soon" && "bg-warning/15 text-warning")}
    >
      {label}
    </Badge>
  );
}

function LocationPicker({ value, onChange }: { value: PantryLocation; onChange: (l: PantryLocation) => void }) {
  const { t } = useTranslation();
  return (
    <div className="flex flex-wrap gap-1.5">
      {PANTRY_LOCATIONS.map((l) => (
        <Button key={l} type="button" size="sm" variant={value === l ? "default" : "outline"} onClick={() => onChange(l)}>
          <span aria-hidden>{LOCATION_EMOJI[l]}</span> {t(`pantry.locations.${l}`)}
        </Button>
      ))}
    </div>
  );
}

/** Food goes off quickly, so the lead times stay short. */
const PANTRY_REMIND_OPTIONS = [0, 1, 2, 3, 7, 14];

function ItemDialog({ item, onClose }: { item: PantryItem | null; onClose: () => void }) {
  const { t } = useTranslation();
  const save = useSavePantryItem();
  const [name, setName] = useState(item?.name ?? "");
  const [qty, setQty] = useState(item?.quantity != null ? String(item.quantity) : "");
  const [unit, setUnit] = useState(item?.unit ?? "");
  const [location, setLocation] = useState<PantryLocation>(item?.location ?? "fridge");
  const [expires, setExpires] = useState(item?.expires_on ?? "");
  const [notes, setNotes] = useState(item?.notes ?? "");
  const [remind, setRemind] = useState<number[]>(item?.remind_offsets ?? [...DEFAULT_REMINDERS.pantry]);
  // Until the date is typed by hand, it follows the item and where it's kept.
  const [expiryTouched, setExpiryTouched] = useState(!!item);

  function guess(n: string, l: PantryLocation) {
    if (!expiryTouched) setExpires(suggestExpiry(matchCatalog(n), l, todayISO()) ?? "");
  }

  function submit(e: React.FormEvent) {
    e.preventDefault();
    const quantity = qty.trim() ? parseAmount(qty) : null;
    if (!name.trim() || (qty.trim() && quantity === null)) return;
    save.mutate(
      {
        id: item?.id,
        name: name.trim(),
        quantity,
        unit: unit.trim() || null,
        location,
        expires_on: expires || null,
        notes: notes.trim() || null,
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
            <DialogTitle>{item ? t("pantry.edit") : t("pantry.new")}</DialogTitle>
          </DialogHeader>
          <Field label={t("pantry.name")} htmlFor="p-name">
            <Input
              id="p-name" placeholder={t("ph.pantryName")}
              required
              autoComplete="off"
              value={name}
              onChange={(e) => {
                setName(e.target.value);
                guess(e.target.value, location);
              }}
            />
          </Field>
          {!item && (
            <GrocerySuggestions
              text={name}
              onPick={(n, c) => {
                const l = defaultLocation(c);
                setName(n);
                setLocation(l);
                guess(n, l);
              }}
            />
          )}
          <div className="grid grid-cols-2 gap-3">
            <Field label={t("pantry.quantity")} htmlFor="p-qty">
              <Input id="p-qty" placeholder={t("ph.qty")} inputMode="decimal" className="text-center" value={qty} onChange={(e) => setQty(e.target.value)} />
            </Field>
            <Field label={t("pantry.unit")} htmlFor="p-unit">
              <Input
                id="p-unit"
                placeholder={t("pantry.unitPlaceholder")}
                value={unit}
                onChange={(e) => setUnit(e.target.value)}
              />
            </Field>
          </div>
          <Field label={t("pantry.location")}>
            <LocationPicker
              value={location}
              onChange={(l) => {
                setLocation(l);
                guess(name, l);
              }}
            />
          </Field>
          <Field label={t("pantry.expires")} htmlFor="p-exp">
            <Input
              id="p-exp"
              type="date"
              value={expires}
              onChange={(e) => {
                setExpires(e.target.value);
                setExpiryTouched(true);
              }}
            />
          </Field>
          {expires && <RemindPicker value={remind} onChange={setRemind} options={PANTRY_REMIND_OPTIONS} />}
          <Field label={t("purchase.notes")} htmlFor="p-notes">
            <Textarea id="p-notes" placeholder={t("ph.notes")} value={notes} onChange={(e) => setNotes(e.target.value)} />
          </Field>
          <DialogFooter>
            <Button type="button" variant="ghost" onClick={onClose}>
              {t("common.cancel")}
            </Button>
            <Button type="submit" disabled={!name.trim() || save.isPending}>
              {t("common.save")}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

/** Ticked grocery items that aren't in the pantry yet. */
function notInPantry(groceries: GroceryItem[] | undefined, pantry: PantryItem[]) {
  const have = new Set(pantry.map((p) => p.name.trim()));
  return (groceries ?? []).filter((g) => g.checked && !have.has(g.name.trim()));
}

/** Ticked grocery items, ready to move into the pantry with a guessed place and expiry date. */
function FromGroceriesDialog({ onClose, existing }: { onClose: () => void; existing: PantryItem[] }) {
  const { t } = useTranslation();
  const groceries = useGroceries();
  const add = useAddPantryItems();
  const bought = useMemo(() => notInPantry(groceries.data, existing), [groceries.data, existing]);
  const [picked, setPicked] = useState<Set<string> | null>(null);
  const chosen = picked ?? new Set(bought.map((b) => b.id));
  const today = todayISO();

  function toggle(id: string) {
    const next = new Set(chosen);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    setPicked(next);
  }

  function move() {
    const rows = bought
      .filter((b) => chosen.has(b.id))
      .map((b) => {
        const c = matchCatalog(b.name);
        const location = defaultLocation(c);
        return {
          name: b.name,
          quantity: b.quantity,
          unit: b.unit,
          location,
          expires_on: suggestExpiry(c, location, today),
          notes: null,
        };
      });
    add.mutate(rows, {
      onSuccess: () => {
        toast.success(t("pantry.moved", { count: rows.length }));
        onClose();
      },
      onError: toast.error,
    });
  }

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-h-[90dvh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{t("pantry.fromGroceriesTitle")}</DialogTitle>
          <DialogDescription>{bought.length ? t("pantry.fromGroceriesHint") : t("pantry.fromGroceriesEmpty")}</DialogDescription>
        </DialogHeader>
        <ul className="grid gap-1">
          {bought.map((b) => {
            const c = matchCatalog(b.name);
            const location = defaultLocation(c);
            const exp = suggestExpiry(c, location, today);
            return (
              <li key={b.id}>
                <label className="flex items-center gap-3 rounded-md px-1 py-2 hover:bg-secondary">
                  <Checkbox className="size-5" checked={chosen.has(b.id)} onCheckedChange={() => toggle(b.id)} />
                  <span aria-hidden>{c ? itemEmoji(c) : "🛒"}</span>
                  <span className="grid min-w-0 flex-1 gap-1">
                    <span className="truncate">
                      <bdi>{b.name}</bdi>
                      {b.quantity != null && <span className="text-muted-foreground"> ×{b.quantity}</span>}
                    </span>
                    <span className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                      <span>
                        {LOCATION_EMOJI[location]} {t(`pantry.locations.${location}`)}
                      </span>
                      {exp && <ExpiryBadge date={exp} />}
                    </span>
                  </span>
                </label>
              </li>
            );
          })}
        </ul>
        <DialogFooter>
          <Button type="button" variant="ghost" onClick={onClose}>
            {t("common.cancel")}
          </Button>
          <Button onClick={move} disabled={!chosen.size || add.isPending}>
            <Check /> {t("pantry.moveCount", { count: chosen.size })}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function PantryRow({ item, onEdit }: { item: PantryItem; onEdit: () => void }) {
  const { t } = useTranslation();
  const setQty = useSetPantryQuantity();
  const del = useDeletePantryItem();
  const restore = useRestoreKitchenRow("pantry_items");
  const addGrocery = useAddGrocery();
  const c = matchCatalog(item.name);
  const qty = item.quantity != null ? Number(item.quantity) : null;

  /** Removes it, with "Add to list" to buy more and "Undo" in case it was a slip. */
  function usedUp() {
    del.mutate(item.id, {
      onSuccess: () => {
        haptic();
        sonner(t("pantry.usedUpToast", { name: item.name }), {
          duration: 6000,
          action: {
            label: t("pantry.addToList"),
            onClick: () =>
              addGrocery.mutate(
                { name: item.name, quantity: null },
                { onSuccess: () => toast.success(t("pantry.addedToList", { name: item.name })), onError: toast.error },
              ),
          },
          cancel: { label: t("common.undo"), onClick: () => restore.mutate(item) },
        });
      },
      onError: toast.error,
    });
  }

  return (
    <Card className="py-2.5">
      <CardContent className="flex items-center gap-3 px-3">
        <span className="text-xl" aria-hidden>
          {c ? itemEmoji(c) : LOCATION_EMOJI[item.location]}
        </span>
        <button type="button" className="min-w-0 flex-1 text-start" onClick={onEdit}>
          <p className="truncate font-medium">
            <bdi>{item.name}</bdi>
          </p>
          <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted-foreground">
            {item.expires_on ? <ExpiryBadge date={item.expires_on} /> : <span>{t("pantry.noExpiry")}</span>}
            <span>
              {LOCATION_EMOJI[item.location]} {t(`pantry.locations.${item.location}`)}
            </span>
            {item.notes && (
              <bdi className="truncate">{item.notes}</bdi>
            )}
          </p>
        </button>
        {qty != null && (
          <div className="flex shrink-0 items-center gap-0.5" dir="ltr">
            <Button
              size="icon-sm"
              variant="ghost"
              aria-label={t("pantry.decrease")}
              disabled={qty <= 0}
              onClick={() => setQty.mutate({ id: item.id, quantity: Math.max(0, qty - 1) })}
            >
              <Minus />
            </Button>
            <span className="min-w-8 text-center text-sm tabular-nums">
              {qty}
              {item.unit && <span className="block text-[10px] leading-none text-muted-foreground">{item.unit}</span>}
            </span>
            <Button size="icon-sm" variant="ghost" aria-label={t("pantry.increase")} onClick={() => setQty.mutate({ id: item.id, quantity: qty + 1 })}>
              <Plus />
            </Button>
          </div>
        )}
        <Button size="icon-sm" variant="secondary" className="shrink-0" onClick={usedUp} aria-label={t("pantry.usedUp")} title={t("pantry.usedUp")}>
          <PackageOpen />
        </Button>
      </CardContent>
    </Card>
  );
}

export default function PantryPage() {
  const { t } = useTranslation();
  const pantry = usePantry();
  const groceries = useGroceries();
  const [where, setWhere] = useState<PantryLocation | "all">("all");
  const [editing, setEditing] = useState<PantryItem | null | "new">(null);
  const [moving, setMoving] = useState(false);

  const items = useMemo(() => sortPantry(pantry.data ?? []), [pantry.data]);
  const shown = where === "all" ? items : items.filter((i) => i.location === where);
  const soon = items.filter((i) => ["soon", "expired"].includes(expiryState(i.expires_on))).length;
  const boughtCount = notInPantry(groceries.data, pantry.data ?? []).length;
  const count = (l: PantryLocation) => items.filter((i) => i.location === l).length;

  return (
    <>
      <PageHeader
        back="/more"
        title={t("pantry.title")}
        subtitle={t("pantry.subtitle")}
        action={
          <Button size="icon" onClick={() => setEditing("new")} aria-label={t("pantry.new")}>
            <Plus />
          </Button>
        }
      />
      {pantry.isPending ? (
        <LoadingState />
      ) : pantry.isError ? (
        <ErrorState error={pantry.error} onRetry={() => pantry.refetch()} />
      ) : !items.length ? (
        <EmptyState
          icon={ShoppingBasket}
          title={t("pantry.emptyTitle")}
          subtitle={t("pantry.emptySubtitle")}
          action={
            <div className="flex flex-wrap justify-center gap-2">
              <Button onClick={() => setEditing("new")}>
                <Plus /> {t("pantry.new")}
              </Button>
              {boughtCount > 0 && (
                <Button variant="secondary" onClick={() => setMoving(true)}>
                  <ShoppingBasket /> {t("pantry.fromGroceries")}
                </Button>
              )}
            </div>
          }
        />
      ) : (
        <div className="grid gap-3">
          {soon > 0 && (
            <p className="flex items-center gap-2 rounded-lg bg-warning/12 px-3 py-2 text-sm text-warning">
              <AlertTriangle className="size-4 shrink-0" /> {t("pantry.soonBanner", { count: soon })}
            </p>
          )}
          <div className="-mx-4 flex gap-1.5 overflow-x-auto px-4 pb-1 [scrollbar-width:none]">
            {(["all", ...PANTRY_LOCATIONS] as const).map((l) => (
              <Button key={l} size="sm" variant={where === l ? "default" : "outline"} className="shrink-0" onClick={() => setWhere(l)}>
                {l !== "all" && <span aria-hidden>{LOCATION_EMOJI[l]}</span>}
                {t(`pantry.locations.${l}`)}
                <span className="tabular-nums opacity-70">{l === "all" ? items.length : count(l)}</span>
              </Button>
            ))}
          </div>
          {boughtCount > 0 && (
            <Button variant="secondary" className="justify-start" onClick={() => setMoving(true)}>
              <ShoppingBasket /> {t("pantry.fromGroceries")}
              <span className="ms-auto tabular-nums opacity-70">{boughtCount}</span>
            </Button>
          )}
          {shown.length ? (
            <div className="grid gap-2">
              {shown.map((i) => (
                <PantryRow key={i.id} item={i} onEdit={() => setEditing(i)} />
              ))}
            </div>
          ) : (
            <p className="py-8 text-center text-sm text-muted-foreground">{t("pantry.nothingHere")}</p>
          )}
        </div>
      )}
      {editing && <ItemDialog item={editing === "new" ? null : editing} onClose={() => setEditing(null)} />}
      {moving && <FromGroceriesDialog existing={items} onClose={() => setMoving(false)} />}
    </>
  );
}
