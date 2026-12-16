"use client";

import { History, ListTodo, Receipt, Settings, ShieldCheck, ShoppingCart } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { ThemeBackdrop, ThemeBadge } from "@/components/ThemeDecor";
import { syncPush } from "@/lib/push/client";
import { useHousehold, useRealtimeSync } from "@/lib/queries";
import { useAppStore } from "@/lib/store";
import { cn } from "@/lib/utils";

const TABS = [
  { href: "/groceries", key: "tabs.groceries", icon: ShoppingCart },
  { href: "/todos", key: "tabs.todos", icon: ListTodo },
  { href: "/purchases", key: "tabs.purchases", icon: Receipt },
  { href: "/warranties", key: "tabs.warranties", icon: ShieldCheck },
  { href: "/history", key: "tabs.history", icon: History },
  { href: "/settings", key: "tabs.settings", icon: Settings },
] as const;

export function AppShell({ children }: { children: ReactNode }) {
  const { t } = useTranslation();
  const pathname = usePathname();
  const household = useHousehold();
  useRealtimeSync(household.id);
  // Keep this phone's notification subscription (and its language) up to date.
  const locale = useAppStore((s) => s.locale);
  useEffect(() => {
    void syncPush(locale);
  }, [locale]);

  return (
    <div className="mx-auto flex min-h-dvh max-w-2xl flex-col">
      <ThemeBackdrop />
      <main className="flex-1 px-4 pt-[max(env(safe-area-inset-top),1rem)] pb-28">{children}</main>
      <nav className="pb-safe fixed inset-x-0 bottom-0 z-40 border-t bg-card/95 backdrop-blur">
        <ul className="mx-auto grid max-w-2xl grid-cols-6">
          {TABS.map(({ href, key, icon: Icon }) => {
            const active = pathname.startsWith(href);
            return (
              <li key={href}>
                <Link
                  href={href}
                  className={cn(
                    "flex flex-col items-center gap-1 px-0.5 pt-2 text-[11px] leading-tight transition-colors",
                    active ? "text-primary" : "text-muted-foreground hover:text-foreground",
                  )}
                >
                  <Icon className="size-5" />
                  <span className="max-w-full truncate">{t(key)}</span>
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>
    </div>
  );
}

export function PageHeader({ title, subtitle, action }: { title: string; subtitle?: ReactNode; action?: ReactNode }) {
  return (
    <header className="mb-4 flex items-end justify-between gap-3">
      <div>
        <h1 className="flex items-center gap-2 text-2xl font-bold">
          {title} <ThemeBadge />
        </h1>
        {subtitle && <p className="text-sm text-muted-foreground">{subtitle}</p>}
      </div>
      {action}
    </header>
  );
}
