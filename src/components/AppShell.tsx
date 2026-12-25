"use client";

import { Bell, ChevronLeft, House, LayoutGrid, ListTodo, MessageCircle, Receipt, ShoppingCart } from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { ThemeBackdrop, ThemeBadge } from "@/components/ThemeDecor";
import { CallLayer } from "@/components/CallLayer";
import { ScreenGuide } from "@/components/ScreenGuide";
import { UPDATE_EVENT } from "@/components/UpdateNotice";
import { SavingIndicator } from "@/components/SavingIndicator";
import { toast } from "sonner";
import { useChatLive, useChatSync, useChatUnread, type ChatMessage } from "@/lib/chat";
import { useHomeRealtimeSync, useRestockRecurring, useRestockTodos } from "@/lib/home-queries";
import { useKitchenRealtimeSync } from "@/lib/kitchen-queries";
import { safeUrl, useBellCount, useNotificationsSync, type AppNotification } from "@/lib/notifications";
import { syncPush } from "@/lib/push/client";
import { useHousehold, useMemberNames, useRealtimeSync } from "@/lib/queries";
import { useShoppingPresenceSync } from "@/lib/shopping-presence";
import { useAppStore } from "@/lib/store";
import { useReminderBadge } from "@/lib/use-reminder-badge";
import { cn } from "@/lib/utils";

// "More" also lights up for the pages it links to.
const TABS = [
  { href: "/home", key: "tabs.home", icon: House, also: [] },
  { href: "/groceries", key: "tabs.groceries", icon: ShoppingCart, also: ["/compare", "/recurring", "/shopping"] },
  { href: "/todos", key: "tabs.todos", icon: ListTodo, also: [] },
  { href: "/purchases", key: "tabs.purchases", icon: Receipt, also: [] },
  {
    href: "/more",
    key: "tabs.more",
    icon: LayoutGrid,
    also: ["/warranties", "/bills", "/calendar", "/maintenance", "/budgets", "/history", "/search", "/settings", "/pantry", "/meals"],
  },
] as const;

export function AppShell({ children }: { children: ReactNode }) {
  const { t } = useTranslation();
  const pathname = usePathname();
  const household = useHousehold();
  useRealtimeSync(household.id);
  useShoppingPresenceSync(household.id);
  useHomeRealtimeSync();
  useRestockRecurring();
  useRestockTodos();
  useKitchenRealtimeSync();
  useChatNotices(household.id);
  useNotificationNotices();
  // Number on the Home Screen icon: things due today or overdue.
  useReminderBadge();
  // Keep this phone's notification subscription (and its language) up to date.
  const locale = useAppStore((s) => s.locale);
  useEffect(() => {
    void syncPush(locale);
  }, [locale]);

  // The chat screen is full height with its own composer, like a messaging app.
  if (pathname.startsWith("/chat")) {
    return (
      <div className="mx-auto flex max-w-2xl flex-col">
        <ThemeBackdrop />
        <SavingIndicator />
        {children}
        <ScreenGuide />
        <CallLayer />
      </div>
    );
  }

  return (
    <div className="mx-auto flex min-h-dvh max-w-2xl flex-col">
      <ThemeBackdrop />
      <SavingIndicator />
      <main className="flex-1 px-4 pt-[max(env(safe-area-inset-top),1rem)] pb-28">{children}</main>
      <nav className="pb-safe fixed inset-x-0 bottom-0 z-40 border-t bg-card/95 backdrop-blur">
        <ul className="mx-auto grid max-w-2xl grid-cols-5">
          {TABS.map(({ href, key, icon: Icon, also }) => {
            const active = [href, ...also].some((p) => pathname.startsWith(p));
            return (
              <li key={href}>
                <Link
                  href={href}
                  aria-current={active ? "page" : undefined}
                  className={cn(
                    "flex flex-col items-center gap-1 px-0.5 pt-2 text-xs leading-tight transition-colors active:scale-95",
                    active ? "text-primary" : "text-muted-foreground hover:text-foreground",
                  )}
                >
                  <span className={cn("rounded-full px-4 py-0.5 transition-colors", active && "bg-primary/12")}>
                    <Icon className="size-5" />
                  </span>
                  <span className="max-w-full truncate">{t(key)}</span>
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>
      <ScreenGuide />
      <CallLayer />
    </div>
  );
}

/** Live chat sync, plus a toast for new messages when the chat screen isn't open. */
function useChatNotices(householdId: string) {
  const { t } = useTranslation();
  const router = useRouter();
  const names = useMemberNames();
  useChatSync(householdId, (m: ChatMessage) => {
    // A call has its own full-screen ring.
    if (m.call_status) return;
    if (useChatLive.getState().inChat || document.visibilityState !== "visible") return;
    const who = (m.sender && names.get(m.sender)) || "";
    const text = m.body ?? (m.image_path ? t("chat.photo") : m.sticker ? t("chat.sticker") : (m.ref_label ?? ""));
    toast(`💬 ${who}`, {
      description: text.slice(0, 120),
      action: { label: t("chat.open"), onClick: () => router.push("/chat") },
      duration: 5000,
    });
  });
}

/** Keeps the notifications center live, with a toast for new ones (chat has its own). */
function useNotificationNotices() {
  const { t } = useTranslation();
  const router = useRouter();
  const locale = useAppStore((s) => s.locale);
  useNotificationsSync((n: AppNotification) => {
    if (n.kind === "chat" || document.visibilityState !== "visible") return;
    if (n.kind === "update") {
      // An open app on the old version gets the "Update" toast instead.
      window.dispatchEvent(new Event(UPDATE_EVENT));
      return;
    }
    toast(locale === "ar" ? n.title_ar : n.title_en, {
      description: (locale === "ar" ? n.body_ar : n.body_en).slice(0, 120),
      action: { label: t("chat.open"), onClick: () => router.push(safeUrl(n.url)) },
      duration: 5000,
    });
  });
}

/** Opens the notifications center; shows how many are unread. */
function BellButton() {
  const { t } = useTranslation();
  const unread = useBellCount();
  return (
    <Link
      href="/notifications"
      aria-label={unread ? t("inbox.unreadLabel", { count: unread }) : t("inbox.title")}
      className="relative rounded-full p-2 text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground active:scale-95"
    >
      <Bell className="size-5" />
      {unread > 0 && (
        <span className="absolute -end-0.5 -top-0.5 min-w-5 rounded-full bg-destructive px-1 text-center text-[11px] leading-5 font-semibold text-white">
          {unread > 99 ? "99+" : unread}
        </span>
      )}
    </Link>
  );
}

/** Opens the household chat; shows how many messages are unread. */
function ChatButton() {
  const { t } = useTranslation();
  const unread = useChatUnread();
  return (
    <Link
      href="/chat"
      aria-label={unread ? t("chat.unreadLabel", { count: unread }) : t("chat.title")}
      className="relative rounded-full p-2 text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground active:scale-95"
    >
      <MessageCircle className="size-5" />
      {unread > 0 && (
        <span className="absolute -end-0.5 -top-0.5 min-w-5 rounded-full bg-destructive px-1 text-center text-[11px] leading-5 font-semibold text-white">
          {unread > 99 ? "99+" : unread}
        </span>
      )}
    </Link>
  );
}

export function PageHeader({
  title,
  subtitle,
  action,
  back,
}: {
  title: string;
  subtitle?: ReactNode;
  action?: ReactNode;
  /** Shows a back arrow to this page (for pages opened from More). */
  back?: string;
}) {
  const { t } = useTranslation();
  return (
    <header data-guide="header" className="mb-4 flex items-end justify-between gap-3">
      <div>
        {back && (
          <Link href={back} className="mb-1 inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
            <ChevronLeft className="size-4 rtl:rotate-180" /> {t("common.back")}
          </Link>
        )}
        <h1 className="flex items-center gap-2 text-2xl font-semibold">
          {title}
          {/* On narrow phones a page with its own buttons needs this room for the bell and chat. */}
          <span className={cn("contents", action && "max-[420px]:hidden")}>
            <ThemeBadge />
          </span>
        </h1>
        {subtitle && <p className="text-sm text-muted-foreground">{subtitle}</p>}
      </div>
      <div className="flex shrink-0 items-center gap-1">
        {action}
        <div data-guide="header-actions" className="flex items-center gap-1">
          <BellButton />
          <ChatButton />
        </div>
      </div>
    </header>
  );
}
