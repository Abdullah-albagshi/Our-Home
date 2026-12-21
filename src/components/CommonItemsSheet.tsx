"use client";

import { Check, ListPlus, Loader2, Search } from "lucide-react";
import { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { CATALOG, CATEGORIES, suggestCatalog, type CategoryId } from "@/lib/grocery-catalog";
import { itemEmoji } from "@/lib/catalog-emoji";
import { useFormat } from "@/lib/format";
import { useAddGrocery } from "@/lib/queries";
import { cn } from "@/lib/utils";

/**
 * Browse common groceries by category, tick several and add them to the list in one go.
 * Names are added in the app's current language.
 */
export function CommonItemsSheet({ existing, className }: { existing: string[]; className?: string }) {
  const { t, i18n } = useTranslation();
  const fmt = useFormat();
  const add = useAddGrocery();
  const [open, setOpen] = useState(false);
  const [category, setCategory] = useState<CategoryId>("vegetables");
  const [filter, setFilter] = useState("");
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const [saving, setSaving] = useState(false);
  const ar = i18n.language === "ar";
  const onList = useMemo(() => new Set(existing.map((n) => n.trim())), [existing]);

  const items = filter.trim().length >= 2 ? suggestCatalog(filter, 40) : CATALOG.filter((c) => c.category === category);

  function toggle(id: string) {
    setPicked((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  async function addPicked() {
    setSaving(true);
    try {
      for (const item of CATALOG.filter((c) => picked.has(c.id))) {
        await add.mutateAsync({ name: ar ? item.ar : item.en, quantity: null });
      }
      setPicked(new Set());
      setFilter("");
      setOpen(false);
    } finally {
      setSaving(false);
    }
  }

  return (
    <>
      <Button type="button" variant="secondary" size="sm" className={className} onClick={() => setOpen(true)}>
        <ListPlus /> <span className="truncate">{t("catalog.open")}</span>
      </Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="flex max-h-[90dvh] w-[calc(100vw-1.5rem)] max-w-lg flex-col gap-3 p-4">
          <DialogHeader>
            <DialogTitle>{t("catalog.title")}</DialogTitle>
          </DialogHeader>

          <div className="relative shrink-0">
            <Search className="pointer-events-none absolute start-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input className="ps-9" placeholder={t("catalog.search")} value={filter} onChange={(e) => setFilter(e.target.value)} />
          </div>

          {filter.trim().length < 2 && (
            <div className="-mx-4 flex min-w-0 shrink-0 touch-pan-x snap-x gap-1.5 overflow-x-auto overscroll-x-contain px-4 py-0.5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
              {CATEGORIES.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={(e) => {
                    setCategory(c.id);
                    e.currentTarget.scrollIntoView({ behavior: "smooth", block: "nearest", inline: "center" });
                  }}
                  className={cn(
                    "h-9 shrink-0 snap-start rounded-full border px-3 text-sm leading-none whitespace-nowrap",
                    category === c.id ? "border-primary bg-primary text-primary-foreground" : "bg-card",
                  )}
                >
                  {c.emoji} {ar ? c.ar : c.en}
                </button>
              ))}
            </div>
          )}

          <ul className="-mx-1 grid min-h-0 flex-1 px-1 overscroll-contain grid-cols-2 content-start gap-2 overflow-y-auto">
            {items.map((item) => {
              const name = ar ? item.ar : item.en;
              const selected = picked.has(item.id);
              const already = onList.has(item.ar) || onList.has(item.en);
              return (
                <li key={item.id} className="min-w-0">
                  <button
                    type="button"
                    onClick={() => toggle(item.id)}
                    className={cn(
                      "relative flex h-full w-full min-w-0 items-center gap-2 rounded-lg border p-1.5 text-start transition-colors",
                      selected ? "border-primary bg-primary/10" : "bg-card hover:bg-accent",
                    )}
                  >
                    <span aria-hidden className="flex size-10 shrink-0 items-center justify-center rounded-md bg-muted text-2xl leading-none">
                      {itemEmoji(item)}
                    </span>
                    <span
                      className={cn(
                        "absolute end-1.5 top-1.5 flex size-4 items-center justify-center rounded border bg-card",
                        selected && "border-primary bg-primary text-primary-foreground",
                      )}
                    >
                      {selected && <Check className="size-3" />}
                    </span>
                    <span className="min-w-0 flex-1 pe-4">
                      <span className="block text-sm leading-snug">{name}</span>
                      <span className="block text-xs whitespace-nowrap text-muted-foreground tabular-nums">≈ {fmt.money(item.price)}</span>
                      <span className="block text-xs text-muted-foreground">{item.size}</span>
                      {already && <span className="block text-xs text-primary">{t("catalog.onList")}</span>}
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>

          <Button onClick={addPicked} disabled={!picked.size} loading={saving}>
            {saving ? <Loader2 className="animate-spin" /> : <ListPlus />}
            {t("catalog.add", { count: picked.size })}
          </Button>
        </DialogContent>
      </Dialog>
    </>
  );
}
