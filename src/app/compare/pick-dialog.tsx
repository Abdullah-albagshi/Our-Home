"use client";

import { Check, ExternalLink, Loader2, RotateCcw, Search, X } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Field } from "@/components/Field";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { useFormat } from "@/lib/format";
import { fetchTamimiLink, pickKey, usePicks } from "@/lib/prices/client";
import { storeInfo, type StoreId, type StoreProduct } from "@/lib/prices/types";
import { cn } from "@/lib/utils";
import { StoreBadge, type Row } from "./shared";

function ProductRow({ p, chosen, onUse }: { p: StoreProduct; chosen: boolean; onUse: () => void }) {
  const { t } = useTranslation();
  const fmt = useFormat();
  return (
    <li className={cn("flex items-center gap-3 rounded-lg border px-2.5 py-2", chosen && "border-primary bg-primary/5")}>
      {p.image ? (
        // Store images come from many hosts; a plain img avoids configuring each one.
        // eslint-disable-next-line @next/next/no-img-element
        <img src={p.image} alt="" className="size-12 shrink-0 rounded bg-white object-contain" loading="lazy" />
      ) : (
        <div className="size-12 shrink-0 rounded bg-muted" />
      )}
      <div className="min-w-0 flex-1 text-sm">
        <p dir="auto" className="line-clamp-2 text-start">
          {p.name}
        </p>
        <p className="text-xs text-muted-foreground">
          {[p.size, !p.inStock && t("compare.outOfStock")].filter(Boolean).join(" · ")}
        </p>
      </div>
      <div className="flex shrink-0 flex-col items-end gap-1">
        <span className="font-semibold tabular-nums">{fmt.money(p.price)}</span>
        {p.regularPrice && (
          <span className="text-xs text-muted-foreground line-through tabular-nums">{fmt.money(p.regularPrice)}</span>
        )}
        <Button size="sm" variant={chosen ? "default" : "secondary"} onClick={onUse}>
          {chosen ? <Check /> : t("compare.useThis")}
        </Button>
      </div>
    </li>
  );
}

export function PickDialog({ row, store, onClose }: { row: Row; store: StoreId; onClose: () => void }) {
  const { t, i18n } = useTranslation();
  const info = storeInfo(store);
  const name = i18n.language === "ar" ? info.name.ar : info.name.en;
  const setPick = usePicks((s) => s.setPick);
  const current = usePicks((s) => s.picks[pickKey(row.item.name, store)]);
  const resolved = row.prices[store];
  const [link, setLink] = useState(current?.kind === "product" ? current.product.url : "");
  const [manual, setManual] = useState(current?.kind === "manual" ? String(current.price) : "");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const now = () => new Date().toISOString();
  const choose = (product: StoreProduct) => {
    setPick(row.item.name, store, { kind: "product", product, savedAt: now() });
    onClose();
  };
  const result = row.results?.find((r) => r.store === store);

  async function fetchLink() {
    setBusy(true);
    setError(null);
    try {
      choose(await fetchTamimiLink(link.trim()));
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  }

  function saveManual(e: React.FormEvent) {
    e.preventDefault();
    const price = Number(manual);
    if (!(price > 0)) return;
    setPick(row.item.name, store, { kind: "manual", price, savedAt: now() });
    onClose();
  }

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-h-[90dvh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <StoreBadge store={store} />
            <span dir="auto" className="truncate">
              {row.item.name}
            </span>
          </DialogTitle>
          {info.mode === "link" && <DialogDescription>{t("compare.tamimiHint")}</DialogDescription>}
          {info.mode === "flyer" && <DialogDescription>{t("compare.flyerHint", { store: name })}</DialogDescription>}
        </DialogHeader>

        {info.mode === "search" && (
          <section className="grid gap-2">
            <h3 className="text-sm font-medium text-muted-foreground">{t("compare.searchResults")}</h3>
            {row.loading ? (
              <Loader2 className="mx-auto size-5 animate-spin text-muted-foreground" />
            ) : result && !result.ok ? (
              <p className="text-sm text-warning">{t("compare.storeFailed", { store: name })}</p>
            ) : !result?.products.length ? (
              <p className="text-sm text-muted-foreground">{t("compare.noResults")}</p>
            ) : (
              <ul className="grid gap-2">
                {result.products.map((p) => (
                  <ProductRow key={p.id} p={p} chosen={resolved.product?.id === p.id && resolved.source !== "auto"} onUse={() => choose(p)} />
                ))}
              </ul>
            )}
            {current?.kind === "product" && !result?.products.some((p) => p.id === current.product.id) && (
              <ul>
                <ProductRow p={current.product} chosen onUse={() => choose(current.product)} />
              </ul>
            )}
          </section>
        )}

        {info.mode === "link" && (
          <div className="grid gap-3">
            <Field label={t("compare.tamimiLink")} htmlFor="tamimi-link">
              <Input
                id="tamimi-link"
                dir="ltr"
                inputMode="url"
                placeholder="https://www.tamimimarkets.com/products/…"
                value={link}
                onChange={(e) => setLink(e.target.value)}
              />
            </Field>
            {error && <p className="text-sm text-destructive">{error}</p>}
            <div className="flex flex-wrap gap-2">
              <Button onClick={fetchLink} disabled={busy || !link.trim()}>
                {busy ? <Loader2 className="animate-spin" /> : <Search />} {t("compare.fetch")}
              </Button>
              <Button variant="secondary" asChild>
                <a href={`${info.url}/search?query=${encodeURIComponent(row.item.name)}`} target="_blank" rel="noreferrer">
                  {t("compare.searchStore", { store: name })} <ExternalLink />
                </a>
              </Button>
            </div>
            {current?.kind === "product" && (
              <ul>
                <ProductRow p={current.product} chosen onUse={() => choose(current.product)} />
              </ul>
            )}
          </div>
        )}

        {(info.mode === "flyer" || info.mode === "link") && (
          <form onSubmit={saveManual} className="grid gap-3">
            {info.mode === "flyer" && (
              <Button variant="secondary" asChild className="justify-self-start">
                <a href={info.url} target="_blank" rel="noreferrer">
                  {t("compare.openFlyer", { store: name })} <ExternalLink />
                </a>
              </Button>
            )}
            <div className="flex items-end gap-2">
              <Field label={t("compare.price")} htmlFor="manual-price">
                <Input
                  id="manual-price"
                  type="number"
                  inputMode="decimal"
                  min={0}
                  step="any"
                  className="w-32"
                  value={manual}
                  onChange={(e) => setManual(e.target.value)}
                />
              </Field>
              <Button type="submit" disabled={!(Number(manual) > 0)}>
                {t("common.save")}
              </Button>
            </div>
          </form>
        )}

        <div className="flex flex-wrap gap-2 border-t pt-3">
          <Button
            variant="ghost"
            size="sm"
            onClick={() => {
              setPick(row.item.name, store, { kind: "none" });
              onClose();
            }}
          >
            <X /> {t("compare.markNone")}
          </Button>
          {current && (
            <Button
              variant="ghost"
              size="sm"
              onClick={() => {
                setPick(row.item.name, store, null);
                onClose();
              }}
            >
              <RotateCcw /> {t("compare.reset")}
            </Button>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
