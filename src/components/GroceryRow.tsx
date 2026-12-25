"use client";

import { Camera, ImageOff, Loader2, Pencil, Repeat, Trash2 } from "lucide-react";
import { useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { Field } from "@/components/Field";
import { PriorityPicker, PriorityTag } from "@/components/Priority";
import { QtyStepper } from "@/components/QtyStepper";
import { RepeatPicker } from "@/components/RepeatPicker";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { parseAmount } from "@/lib/amount";
import { itemEmoji } from "@/lib/catalog-emoji";
import { addDays, todayISO } from "@/lib/dates";
import { useFormat } from "@/lib/format";
import { matchCatalog } from "@/lib/grocery-catalog";
import { usePendingIds } from "@/lib/pending";
import { useDeleteRecurring, useRepeatFor, useSaveRecurring } from "@/lib/home-queries";
import { RIYAL } from "@/lib/i18n";
import { shrinkImage } from "@/lib/image";
import {
  uploadGroceryPhoto,
  useDeleteGrocery,
  useFileUrl,
  useHousehold,
  useSetGroceryPrice,
  useToggleGrocery,
  useUpdateGrocery,
} from "@/lib/queries";
import { useAppStore } from "@/lib/store";
import { toast } from "@/lib/toast";
import type { GroceryItem } from "@/lib/types";
import { cn } from "@/lib/utils";

/** Reads a number typed with Latin or Arabic digits; "" means none. */
function readNumber(text: string): number | null | undefined {
  if (text.trim() === "") return null;
  const n = parseAmount(text);
  return n ?? undefined; // undefined = not a number
}

/** A money field with the riyal sign inside, on the reading side of the amount. */
function MoneyInput({ className, ...props }: React.ComponentProps<typeof Input>) {
  return (
    <div className={cn("relative", className)}>
      <span aria-hidden className="pointer-events-none absolute inset-y-0 start-3 flex items-center text-muted-foreground">
        {RIYAL}
      </span>
      <Input type="text" inputMode="decimal" className="ps-8" {...props} />
    </div>
  );
}

/** Price paid for a bought item; saves when the field loses focus or on Enter.
 *  Keyed on the saved price by the caller, so a change from another phone resets the field. */
function PriceInput({ item }: { item: GroceryItem }) {
  const { t } = useTranslation();
  const setPrice = useSetGroceryPrice();
  const saved = item.price != null ? String(item.price) : "";
  const [value, setValue] = useState(saved);

  function save() {
    const price = readNumber(value);
    if (price === undefined) return setValue(saved);
    if (price !== item.price) setPrice.mutate({ id: item.id, price });
  }

  return (
    <MoneyInput
      aria-label={t("grocery.price")}
      placeholder={t("grocery.pricePlaceholder")}
      className="w-32"
      value={value}
      onChange={(e) => setValue(e.target.value)}
      onBlur={save}
      onKeyDown={(e) => e.key === "Enter" && e.currentTarget.blur()}
    />
  );
}

/** The item's own photo, or the emoji of the common item it matches. */
function ItemThumb({ item, className }: { item: GroceryItem; className?: string }) {
  const photo = useFileUrl(item.photo_path ?? "", !!item.photo_path);
  const match = matchCatalog(item.name);
  const box = cn("flex size-14 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-muted", className);
  if (item.photo_path && photo.data) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={photo.data} alt="" className={cn(box, "object-cover")} />;
  }
  return (
    <span aria-hidden className={cn(box, "text-3xl leading-none")}>
      {match ? itemEmoji(match) : "🛒"}
    </span>
  );
}

/** Photo preview with Change / Remove; the picked file is uploaded on Save. */
function PhotoField({
  path,
  file,
  onFile,
  onRemove,
}: {
  path: string | null;
  file: Blob | null;
  onFile: (f: Blob) => void;
  onRemove: () => void;
}) {
  const { t } = useTranslation();
  const input = useRef<HTMLInputElement>(null);
  const saved = useFileUrl(path ?? "", !!path && !file);
  const [preview, setPreview] = useState<string | null>(null);
  const src = file ? preview : saved.data;
  const has = Boolean(file || path);

  return (
    <div className="flex items-center gap-3">
      <input
        ref={input}
        type="file"
        accept="image/*"
        hidden
        onChange={(e) => {
          const f = e.target.files?.[0];
          e.target.value = "";
          if (!f) return;
          setPreview(URL.createObjectURL(f));
          onFile(f);
        }}
      />
      <div className="flex size-20 shrink-0 items-center justify-center overflow-hidden rounded-lg border bg-muted">
        {src ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={src} alt="" className="size-full object-cover" />
        ) : (
          <Camera className="size-6 text-muted-foreground" />
        )}
      </div>
      <div className="grid gap-2">
        <Button type="button" variant="outline" size="sm" onClick={() => input.current?.click()}>
          <Camera /> {has ? t("grocery.changePhoto") : t("grocery.addPhoto")}
        </Button>
        {has && (
          <Button type="button" variant="ghost" size="sm" className="text-destructive" onClick={onRemove}>
            <ImageOff /> {t("grocery.removePhoto")}
          </Button>
        )}
      </div>
    </div>
  );
}

function EditDialog({ item, onClose }: { item: GroceryItem; onClose: () => void }) {
  const { t } = useTranslation();
  const household = useHousehold();
  const update = useUpdateGrocery();
  const [name, setName] = useState(item.name);
  const [brand, setBrand] = useState(item.brand ?? "");
  const [qty, setQty] = useState(item.quantity != null ? String(item.quantity) : "");
  const [price, setPrice] = useState(item.price != null ? String(item.price) : "");
  const [note, setNote] = useState(item.note ?? "");
  const [priority, setPriority] = useState(item.priority ?? 1);
  const [photoPath, setPhotoPath] = useState(item.photo_path);
  const [photo, setPhoto] = useState<Blob | null>(null);
  const [saving, setSaving] = useState(false);
  const rule = useRepeatFor(item.name);
  const saveRule = useSaveRecurring();
  const deleteRule = useDeleteRecurring();
  const ruleDays = rule?.active ? rule.every_days : null;
  const [repeat, setRepeat] = useState<number | null>(ruleDays);

  /** Creates, changes or removes the item's repeat rule. The next time counts from today. */
  function saveRepeat(newName: string, quantity: number | null) {
    if (repeat === ruleDays && (!rule || rule.name === newName)) return;
    // Renaming alone keeps the schedule; a new repeat starts counting from today.
    const next_on = repeat === ruleDays && rule ? rule.next_on : addDays(todayISO(), repeat ?? 0);
    if (repeat == null) {
      if (rule) deleteRule.mutate(rule.id, { onError: toast.error });
    } else {
      saveRule.mutate(
        { id: rule?.id, name: newName, quantity: rule ? rule.quantity : quantity, every_days: repeat, next_on, active: true },
        { onError: toast.error },
      );
    }
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const quantity = readNumber(qty);
    const p = readNumber(price);
    if (!name.trim() || quantity === undefined || p === undefined) return;
    setSaving(true);
    try {
      const photo_path = photo ? await uploadGroceryPhoto(household.id, await shrinkImage(photo)) : photoPath;
      update.mutate({
        id: item.id,
        name: name.trim(),
        brand: brand.trim() || null,
        quantity,
        price: p,
        note: note.trim() || null,
        priority,
        photo_path,
      });
      saveRepeat(name.trim(), quantity);
      onClose();
    } catch (err) {
      toast.error(err);
      setSaving(false);
    }
  }

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-h-[90dvh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{t("grocery.editTitle")}</DialogTitle>
        </DialogHeader>
        <form onSubmit={submit} className="grid gap-4">
          <Field label={t("grocery.photo")}>
            <PhotoField
              path={photoPath}
              file={photo}
              onFile={setPhoto}
              onRemove={() => {
                setPhoto(null);
                setPhotoPath(null);
              }}
            />
          </Field>
          <Field label={t("grocery.name")} htmlFor="g-name">
            <Input
              id="g-name"
              required
              placeholder={t("grocery.placeholder")}
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
          </Field>
          <Field label={t("grocery.brand")} htmlFor="g-brand">
            <Input
              id="g-brand"
              placeholder={t("grocery.brandPlaceholder")}
              value={brand}
              onChange={(e) => setBrand(e.target.value)}
            />
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label={t("grocery.qty")}>
              <QtyStepper value={qty} onChange={setQty} className="w-fit" />
            </Field>
            <Field label={t("grocery.price")} htmlFor="g-price">
              <MoneyInput
                id="g-price"
                placeholder={t("grocery.pricePlaceholder")}
                value={price}
                onChange={(e) => setPrice(e.target.value)}
              />
            </Field>
          </div>
          <Field label={t("priority.label")}>
            <PriorityPicker value={priority} onChange={setPriority} />
          </Field>
          <Field label={t("recurring.repeat")}>
            <RepeatPicker value={repeat} onChange={setRepeat} allowOff />
          </Field>
          <Field label={t("grocery.note")} htmlFor="g-note">
            <Textarea
              id="g-note"
              rows={2}
              placeholder={t("grocery.notePlaceholder")}
              value={note}
              onChange={(e) => setNote(e.target.value)}
            />
          </Field>
          <DialogFooter>
            <Button type="submit" disabled={!name.trim()} loading={saving}>
              {t("common.save")}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

const SWIPE_DELETE_RATIO = 0.4;

/**
 * One list entry: tick, picture, name with quantity, brand, note, prices, and visible
 * Edit and Delete buttons. Swiping toward the row's end edge (left in English, right in
 * Arabic) past 40% also deletes. Every delete can be undone from the toast.
 */
export function GroceryRow({ item, names }: { item: GroceryItem; names: Map<string, string> }) {
  const { t } = useTranslation();
  const fmt = useFormat();
  const rtl = useAppStore((s) => s.locale) === "ar";
  const toggle = useToggleGrocery();
  const del = useDeleteGrocery();
  const [editing, setEditing] = useState(false);
  const [dx, setDx] = useState(0);
  const [dragging, setDragging] = useState(false);
  const start = useRef<{ x: number; y: number; id: number; horizontal: boolean | null } | null>(null);
  const rowRef = useRef<HTMLLIElement>(null);
  const moved = useRef(false);

  const saving = usePendingIds().has(item.id);
  const repeats = useRepeatFor(item.name)?.active;
  const who = item.added_by ? names.get(item.added_by) : undefined;
  const typical = item.price == null ? matchCatalog(item.name)?.price : undefined;
  // Positive "pull" = distance dragged toward the end edge, whatever the direction.
  const pull = rtl ? dx : -dx;

  function onPointerDown(e: React.PointerEvent) {
    if (e.pointerType === "mouse") return;
    start.current = { x: e.clientX, y: e.clientY, id: e.pointerId, horizontal: null };
    moved.current = false;
    setDragging(true);
  }
  function onPointerMove(e: React.PointerEvent) {
    const s = start.current;
    if (!s || s.id !== e.pointerId) return;
    const mx = e.clientX - s.x;
    const my = e.clientY - s.y;
    if (s.horizontal === null && Math.abs(mx) + Math.abs(my) > 8) s.horizontal = Math.abs(mx) > Math.abs(my);
    if (!s.horizontal) return;
    moved.current = true;
    const towardEnd = rtl ? Math.max(0, mx) : Math.min(0, mx);
    setDx(towardEnd);
  }
  function onPointerEnd() {
    const width = rowRef.current?.offsetWidth ?? 1;
    if (pull > width * SWIPE_DELETE_RATIO) {
      setDx(rtl ? width : -width);
      del.mutate(item);
    } else {
      setDx(0);
    }
    start.current = null;
    setDragging(false);
  }

  return (
    <li ref={rowRef} className="relative overflow-hidden rounded-xl">
      {/* Revealed behind the row while swiping. */}
      <div
        aria-hidden
        className={cn(
          "absolute inset-0 flex items-center justify-end rounded-xl bg-destructive px-5 text-white",
          pull === 0 && "invisible",
        )}
      >
        <Trash2 className="size-5" />
      </div>
      <div
        className={cn(
          "relative flex touch-pan-y items-start gap-3 rounded-xl border bg-card p-3",
          item.priority === 2 && !item.checked && "border-s-4 border-s-destructive",
          !dragging && "transition-transform duration-200",
        )}
        style={{ transform: dx ? `translateX(${dx}px)` : undefined }}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerEnd}
        onPointerCancel={onPointerEnd}
      >
        <Checkbox className="mt-4 size-6" checked={item.checked} onCheckedChange={() => toggle.mutate(item)} />
        <div className="flex min-w-0 flex-1 gap-3" onClick={() => !moved.current && toggle.mutate(item)}>
          <ItemThumb item={item} className={cn(item.checked && "opacity-60")} />
          <div className="grid min-w-0 flex-1 content-start gap-0.5">
            <div className="flex min-w-0 items-baseline gap-2">
              {/* dir="auto" lets each item render in its own language's direction */}
              <p
                dir="auto"
                className={cn("truncate font-medium", item.checked && "text-muted-foreground line-through")}
              >
                {item.name}
              </p>
              {repeats && <Repeat className="size-3.5 shrink-0 self-center text-muted-foreground" aria-label={t("recurring.repeats")} />}
              <span className="shrink-0 rounded-full bg-muted px-2 py-0.5 text-xs font-semibold tabular-nums">
                ×{item.quantity ?? 1}
              </span>
              {saving && <Loader2 className="size-3.5 shrink-0 animate-spin self-center text-primary" aria-label={t("common.saving")} />}
            </div>
            {item.brand && (
              <p dir="auto" className="truncate text-sm text-muted-foreground">
                {item.brand}
              </p>
            )}
            {item.note && !item.checked && (
              <p dir="auto" className="line-clamp-2 text-sm text-muted-foreground">
                {item.note}
              </p>
            )}
            <p className="flex flex-wrap items-center gap-x-2 text-xs text-muted-foreground">
              {!item.checked && <PriorityTag priority={item.priority ?? 1} />}
              {item.price != null && !item.checked && (
                <span className="text-sm font-semibold text-foreground">{fmt.money(Number(item.price))}</span>
              )}
              {typical != null && !item.checked && (
                <span title={t("grocery.typicalHint")}>{t("grocery.typical", { amount: fmt.money(typical) })}</span>
              )}
              <span>
                {who
                  ? t("grocery.addedByAt", { name: who, when: fmt.when(item.created_at) })
                  : t("grocery.addedAt", { when: fmt.when(item.created_at) })}
              </span>
            </p>
            {item.checked && (
              <div className="mt-1 flex items-center gap-2" onClick={(e) => e.stopPropagation()}>
                <span className="text-sm text-muted-foreground">{t("grocery.pricePaid")}</span>
                <PriceInput key={`${item.id}:${item.price}`} item={item} />
              </div>
            )}
          </div>
        </div>
        <div className="flex shrink-0 flex-col gap-1">
          <Button
            variant="ghost"
            size="icon"
            className="text-muted-foreground"
            aria-label={t("grocery.edit")}
            onClick={() => setEditing(true)}
          >
            <Pencil />
          </Button>
          <Button
            variant="ghost"
            size="icon"
            className="text-destructive hover:text-destructive"
            aria-label={t("common.delete")}
            onClick={() => del.mutate(item)}
          >
            <Trash2 />
          </Button>
        </div>
      </div>
      {editing && <EditDialog item={item} onClose={() => setEditing(false)} />}
    </li>
  );
}
