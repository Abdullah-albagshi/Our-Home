"use client";

import { type LucideIcon } from "lucide-react";
import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { errorMessage } from "@/lib/utils";

/**
 * What the app shows while it starts: the app icon on the theme background, like the iPhone splash,
 * so a launch goes splash, then the page. It is also the page's HTML before the JavaScript arrives,
 * which on a slow connection can be several seconds; a thin bar appears if it takes that long.
 */
export function LaunchScreen() {
  const { t } = useTranslation();
  return (
    <div className="fixed inset-0 grid place-items-center bg-background" role="status" aria-label={t("common.loading")}>
      {/* The app icon, drawn at the same size and place as the splash (28% of the screen width), in theme colours. */}
      <div className="relative">
        <svg viewBox="28 28 456 456" className="block w-[28vw] max-w-32" aria-hidden>
          <rect x="30" y="30" width="452" height="452" rx="80" className="fill-primary" />
          <path d="M256 120 392 256h-36v135h-68v-91h-64v91h-68V256h-36Z" className="fill-primary-foreground" />
        </svg>
        <div className="launch-bar absolute inset-x-0 top-full mt-6 h-1 overflow-hidden rounded-full bg-primary/15" aria-hidden />
      </div>
    </div>
  );
}

/** Placeholder rows shaped like a list while data loads. */
export function LoadingState({ rows = 5 }: { rows?: number }) {
  const { t } = useTranslation();
  return (
    <div className="grid gap-2 py-2" role="status" aria-label={t("common.loading")}>
      {Array.from({ length: rows }, (_, i) => (
        <div key={i} className="flex items-center gap-3 rounded-xl border bg-card p-4" style={{ opacity: 1 - i * 0.15 }}>
          <Skeleton className="size-9 rounded-full" />
          <div className="grid flex-1 gap-2">
            <Skeleton className="h-4" style={{ width: `${70 - ((i * 13) % 30)}%` }} />
            <Skeleton className="h-3 w-1/3" />
          </div>
        </div>
      ))}
    </div>
  );
}

export function ErrorState({ error, onRetry }: { error: unknown; onRetry?: () => void }) {
  const { t } = useTranslation();
  return (
    <div className="flex flex-col items-center gap-3 py-16 text-center">
      <p className="font-medium">{t("common.error")}</p>
      <p className="text-sm text-muted-foreground">{errorMessage(error)}</p>
      {onRetry && (
        <Button variant="secondary" onClick={onRetry}>
          {t("common.retry")}
        </Button>
      )}
    </div>
  );
}

export function EmptyState({
  icon: Icon,
  title,
  subtitle,
  action,
}: {
  icon: LucideIcon;
  title: string;
  subtitle: string;
  /** Optional button, e.g. "Add your first bill". */
  action?: ReactNode;
}) {
  return (
    <div className="flex flex-col items-center gap-2 px-6 py-16 text-center">
      <div className="mb-2 rounded-full bg-primary/15 p-4 text-primary">
        <Icon className="size-7" />
      </div>
      <p className="font-semibold">{title}</p>
      <p className="max-w-xs text-sm text-muted-foreground">{subtitle}</p>
      {action && <div className="mt-3">{action}</div>}
    </div>
  );
}
