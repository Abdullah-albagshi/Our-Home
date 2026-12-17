"use client";

import { useTranslation } from "react-i18next";
import { suggestCatalog, type CatalogItem } from "@/lib/grocery-catalog";
import { itemEmoji } from "@/lib/catalog-emoji";
import { useFormat } from "@/lib/format";

/**
 * Common groceries matching what's being typed, with a typical price.
 * Tapping one fills the add box with the item's name in the app's language.
 */
export function GrocerySuggestions({ text, onPick }: { text: string; onPick: (name: string, item: CatalogItem) => void }) {
  const { i18n } = useTranslation();
  const fmt = useFormat();
  const items = suggestCatalog(text);
  // Hide once the box already holds one of them (just picked).
  if (!items.length || items.some((i) => i.ar === text.trim() || i.en === text.trim())) return null;
  return (
    <ul className="-mx-4 flex shrink-0 gap-2 overflow-x-auto overscroll-x-contain px-4 pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
      {items.map((item) => {
        const name = i18n.language === "ar" ? item.ar : item.en;
        return (
          <li key={item.id} className="shrink-0">
            <button
              type="button"
              onClick={() => onPick(name, item)}
              className="flex flex-col items-start rounded-md border bg-card px-2.5 py-1.5 text-start text-sm hover:bg-accent"
            >
              <span>
                <span aria-hidden>{itemEmoji(item)}</span> {name}
              </span>
              <span className="text-xs text-muted-foreground tabular-nums">≈ {fmt.money(item.price)}</span>
            </button>
          </li>
        );
      })}
    </ul>
  );
}
