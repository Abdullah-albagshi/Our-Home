"use client";

import { Loader2 } from "lucide-react";
import { useTranslation } from "react-i18next";
import { useSaving } from "@/lib/pending";
import { cn } from "@/lib/utils";

/**
 * A small "Saving…" pill at the top of the screen while any add, edit, tick or delete is on its
 * way to the server. Lists update straight away, so this is what says the change isn't stored yet.
 */
export function SavingIndicator() {
  const { t } = useTranslation();
  const saving = useSaving();
  return (
    <div
      role="status"
      aria-live="polite"
      className={cn(
        "pointer-events-none fixed inset-x-0 top-[max(env(safe-area-inset-top),0.5rem)] z-50 flex justify-center transition-[opacity,transform] duration-200",
        saving ? "translate-y-0 opacity-100" : "-translate-y-2 opacity-0",
      )}
    >
      {saving && (
        <span className="flex items-center gap-1.5 rounded-full border bg-card/95 px-3 py-1 text-xs font-medium shadow-md backdrop-blur">
          <Loader2 className="size-3.5 animate-spin text-primary" aria-hidden />
          {t("common.saving")}
        </span>
      )}
    </div>
  );
}
