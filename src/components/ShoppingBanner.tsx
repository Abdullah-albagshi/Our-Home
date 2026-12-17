"use client";

import { ShoppingCart } from "lucide-react";
import { useTranslation } from "react-i18next";
import { useMemberNames } from "@/lib/queries";
import { useShoppingPresence } from "@/lib/shopping-presence";

/** "Sara is shopping now": shown while another member has shopping mode open. */
export function ShoppingBanner({ className }: { className?: string }) {
  const { t } = useTranslation();
  const others = useShoppingPresence((s) => s.others);
  const names = useMemberNames();
  if (!others.length) return null;
  const who = others.map((o) => names.get(o.userId) ?? "…").join(t("shopping.and"));
  return (
    <div
      role="status"
      className={`flex items-center gap-2 rounded-lg border border-primary/30 bg-primary/10 px-3 py-2 text-sm ${className ?? ""}`}
    >
      <span className="relative flex size-2.5 shrink-0">
        <span className="absolute inline-flex size-full animate-ping rounded-full bg-primary opacity-60" />
        <span className="relative inline-flex size-2.5 rounded-full bg-primary" />
      </span>
      <ShoppingCart className="size-4 shrink-0 text-primary" />
      <span className="min-w-0 flex-1 text-start">
        <span className="font-medium">{t("shopping.isShopping", { name: who })}</span>{" "}
        <span className="text-muted-foreground">{t("shopping.isShoppingHint")}</span>
      </span>
    </div>
  );
}
