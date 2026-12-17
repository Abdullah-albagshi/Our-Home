"use client";

import { MoreVertical, Pencil, Trash2 } from "lucide-react";
import { useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { Field } from "@/components/Field";
import { PriorityPicker, PriorityTag } from "@/components/Priority";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { parseAmount } from "@/lib/amount";
import { useFormat } from "@/lib/format";
import { matchCatalog } from "@/lib/grocery-catalog";
import { useDeleteGrocery, useSetGroceryPrice, useToggleGrocery, useUpdateGrocery } from "@/lib/queries";
import { useAppStore } from "@/lib/store";
import type { GroceryItem } from "@/lib/types";
import { cn } from "@/lib/utils";

/** Reads a price typed with Latin or Arabic digits; "" means no price. */
function readPrice(text: string): number | null | undefined {
  if (text.trim() === "") return null;
  const n = parseAmount(text);
  return n ?? undefined; // undefined = not a number
}

/** Price paid for a bought item; saves when the field loses focus or on Enter.
 *  Keyed on the saved price by the caller, so a change from another phone resets the field. */
function PriceInput({ item }: { item: GroceryItem }) {
  const { t } = useTranslation();
  const setPrice = useSetGroceryPrice();
  const saved = item.price != null ? String(item.price) : "";
  const [value, setValue] = useState(saved);

  function save() {
    const price = readPrice(value);
    if (price === undefined) return setValue(saved);
    if (price !== item.price) setPrice.mutate({ id: item.id, price });
  }

  return (
    <Input
      type="text"
      inputMode="decimal"
      dir="ltr"
      aria-label={t("grocery.price")}
      placeholder={t("grocery.price")}
      className="h-9 w-24 shrink-0 text-center"
      value={value}
      onChange={(e) => setValue(e.target.value)}
      onBlur={save}
      onKeyDown={(e) => e.key === "Enter" && e.currentTarget.blur()}
    />
  );
}

function EditDialog({ item, onClose }: { item: GroceryItem; onClose: () => void }) {
  const { t } = useTranslation();
  const update = useUpdateGrocery();
  const [name, setName] = useState(item.name);
  const [qty, setQty] = useState(item.quantity != null ? String(item.quantity) : "");
  const [price, setPrice] = useState(item.price != null ? String(item.price) : "");
  const [note, setNote] = useState(item.note ?? "");
  const [priority, setPriority] = useState(item.priority ?? 1);

  function submit(e: React.FormEvent) {
    e.preventDefault();
    const quantity = readPrice(qty);
    const p = readPrice(price);
    if (!name.trim() || quantity === undefined || p === undefined) return;
    update.mutate({ id: item.id, name: name.trim(), quantity, price: p, note: note.trim() || null, priority });
    onClose();
  }

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{t("grocery.editTitle")}</DialogTitle>
        </DialogHeader>
        <form onSubmit={submit} className="grid gap-4">
          <Field label={t("grocery.name")} htmlFor="g-name">
            <Input id="g-name" dir="auto" required value={name} onChange={(e) => setName(e.target.value)} />
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label={t("grocery.qty")} htmlFor="g-qty">
              <Input id="g-qty" inputMode="decimal" dir="ltr" value={qty} onChange={(e) => setQty(e.target.value)} />
            </Field>
            <Field label={t("purchase.amount")} htmlFor="g-price">
              <Input id="g-price" inputMode="decimal" dir="ltr" value={price} onChange={(e) => setPrice(e.target.value)} />
            </Field>
          </div>
          <Field label={t("priority.label")}>
            <PriorityPicker value={priority} onChange={setPriority} />
          </Field>
          <Field label={t("grocery.note")} htmlFor="g-note">
            <Textarea
              id="g-note"
              dir="auto"
              rows={2}
              placeholder={t("grocery.notePlaceholder")}
              value={note}
              onChange={(e) => setNote(e.target.value)}
            />
          </Field>
          <DialogFooter>
            <Button type="submit" disabled={!name.trim()}>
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
 * One list entry: tick, name, price, ⋯ menu (edit / delete) and swipe-to-delete.
 * Swipe toward the row's end edge (left in English, right in Arabic) past 40% to delete.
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
      del.mutate(item.id);
    } else {
      setDx(0);
    }
    start.current = null;
    setDragging(false);
  }

  return (
    <li ref={rowRef} className="relative overflow-hidden rounded-lg">
      {/* Revealed behind the row while swiping. */}
      <div
        aria-hidden
        className={cn(
          "absolute inset-0 flex items-center justify-end rounded-lg bg-destructive px-5 text-white",
          pull === 0 && "invisible",
        )}
      >
        <Trash2 className="size-5" />
      </div>
      <div
        className={cn(
          "relative flex touch-pan-y items-center gap-3 rounded-lg border bg-card px-3 py-2.5",
          item.priority === 2 && !item.checked && "border-s-4 border-s-destructive",
          !dragging && "transition-transform duration-200",
        )}
        style={{ transform: dx ? `translateX(${dx}px)` : undefined }}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerEnd}
        onPointerCancel={onPointerEnd}
      >
        <Checkbox className="size-5" checked={item.checked} onCheckedChange={() => toggle.mutate(item)} />
        {/* dir="auto" lets each item render in its own language's direction */}
        <div className="min-w-0 flex-1" onClick={() => !moved.current && toggle.mutate(item)}>
          <p dir="auto" className={cn("truncate text-start", item.checked && "text-muted-foreground line-through")}>
            {item.name}
            {item.quantity != null && <span className="text-muted-foreground"> ×{item.quantity}</span>}
          </p>
          {item.note && !item.checked && (
            <p dir="auto" className="line-clamp-2 text-start text-sm text-muted-foreground">
              {item.note}
            </p>
          )}
          <p className="flex flex-wrap gap-x-2 text-xs text-muted-foreground">
            {!item.checked && <PriorityTag priority={item.priority ?? 1} />}
            {item.price != null && !item.checked && (
              <span className="font-medium text-foreground">{fmt.money(Number(item.price))}</span>
            )}
            {typical != null && !item.checked && (
              <span title={t("grocery.typicalHint")}>{t("grocery.typical", { amount: fmt.money(typical) })}</span>
            )}
            {who && <span>{t("grocery.addedBy", { name: who })}</span>}
          </p>
        </div>
        {item.checked && <PriceInput key={`${item.id}:${item.price}`} item={item} />}
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" size="icon" className="shrink-0 text-muted-foreground" aria-label={t("grocery.more")}>
              <MoreVertical />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <DropdownMenuItem onSelect={() => setEditing(true)}>
              <Pencil /> {t("grocery.edit")}
            </DropdownMenuItem>
            <DropdownMenuItem variant="destructive" onSelect={() => del.mutate(item.id)}>
              <Trash2 /> {t("common.delete")}
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
      {editing && <EditDialog item={item} onClose={() => setEditing(false)} />}
    </li>
  );
}
