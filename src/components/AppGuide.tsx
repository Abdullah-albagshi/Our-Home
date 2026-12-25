"use client";

import {
  BellRing,
  CalendarCheck,
  ChartPie,
  Home,
  ListPlus,
  ListTodo,
  MessageCircle,
  PartyPopper,
  PiggyBank,
  Receipt,
  Refrigerator,
  Repeat,
  ShieldCheck,
  ShoppingBasket,
  Smartphone,
  UserPlus,
  X,
  type LucideIcon,
} from "lucide-react";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useMemo, useRef } from "react";
import { useTranslation } from "react-i18next";
import { EVENTS, Joyride, STATUS, type EventData, type Step, type TooltipRenderProps } from "react-joyride";
import { InstallGuide } from "@/components/InstallGuide";
import { useOnboarding } from "@/components/Onboarding";
import { Button } from "@/components/ui/button";
import { GUIDE_STEPS, type GuideKey } from "@/lib/guide";
import { isStandalone } from "@/lib/push/client";

const ICONS: Record<GuideKey, LucideIcon> = {
  welcome: Home,
  today: CalendarCheck,
  spending: ChartPie,
  add: ListPlus,
  common: Refrigerator,
  shop: ShoppingBasket,
  todos: ListTodo,
  repeat: Repeat,
  purchases: Receipt,
  food: Refrigerator,
  money: PiggyBank,
  papers: ShieldCheck,
  chat: MessageCircle,
  invite: UserPlus,
  install: Smartphone,
  notify: BellRing,
  done: PartyPopper,
};

const find = (id: string) => document.querySelector<HTMLElement>(`[data-guide="${id}"]`);

/** Resolves once `ready` is true, or after a few seconds so a slow page can't hang the tour. */
function until(ready: () => boolean, timeout = 4000) {
  return new Promise<void>((resolve) => {
    const started = Date.now();
    const check = () => {
      if (ready() || Date.now() - started > timeout) resolve();
      else setTimeout(check, 50);
    };
    check();
  });
}

function GuideCard({ index, size, step, isLastStep, tooltipProps, backProps, primaryProps, skipProps }: TooltipRenderProps) {
  const { t } = useTranslation();
  const Icon = ICONS[step.id as GuideKey];
  return (
    <div
      {...tooltipProps}
      aria-labelledby="guide-title"
      aria-describedby="guide-body"
      className="max-h-[calc(100dvh-2rem)] w-[min(22rem,calc(100vw-1.5rem))] overflow-y-auto rounded-2xl bg-card p-4 text-card-foreground shadow-xl"
    >
      <div className="flex items-start gap-3">
        <span className="rounded-xl bg-primary/12 p-2.5 text-primary">
          <Icon className="size-5" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-xs text-muted-foreground tabular-nums">{t("guide.progress", { n: index + 1, total: size })}</p>
          <h2 id="guide-title" className="font-semibold">
            {step.title}
          </h2>
        </div>
        <Button {...skipProps} variant="ghost" size="icon-sm" className="-me-1 -mt-1 text-muted-foreground">
          <X />
        </Button>
      </div>
      <p id="guide-body" className="mt-3 text-sm leading-relaxed text-muted-foreground">
        {step.content}
      </p>
      {step.id === "install" && (
        <div className="mt-3">
          <InstallGuide />
        </div>
      )}
      <div className="mt-4 h-1 overflow-hidden rounded-full bg-muted" aria-hidden="true">
        <div className="h-full rounded-full bg-primary" style={{ width: `${((index + 1) / size) * 100}%` }} />
      </div>
      <div className="mt-3 flex justify-between gap-2">
        {index > 0 ? (
          <Button {...backProps} variant="ghost">
            {t("guide.back")}
          </Button>
        ) : (
          <Button {...skipProps} variant="ghost">
            {t("guide.skip")}
          </Button>
        )}
        <Button {...primaryProps}>{isLastStep ? t("guide.finish") : t(index ? "guide.next" : "guide.start")}</Button>
      </div>
    </div>
  );
}

/**
 * Walks through the real screens, one highlighted part at a time. Steps and their pages are in
 * src/lib/guide.ts; the parts they point at carry a data-guide attribute.
 */
export default function AppGuide() {
  const { t } = useTranslation();
  const router = useRouter();
  const pathname = usePathname();
  const close = useOnboarding((s) => s.close);
  // The page the current step belongs to. Null until the first step has asked for its page.
  const page = useRef<string | null>(null);

  const steps = useMemo<Step[]>(
    () =>
      GUIDE_STEPS.filter(({ key }) => key !== "install" || !isStandalone()).map((step) => {
        const { key, path } = step;
        const targets: readonly string[] = step.targets;
        const target = () => targets.map(find).find(Boolean) ?? null;
        return {
          id: key,
          title: t(`guide.steps.${key}.title`),
          content: t(`guide.steps.${key}.body`),
          target: targets.length ? target : "body",
          placement: targets.length ? ("placement" in step ? step.placement : "bottom") : "center",
          before: async () => {
            page.current = path;
            if (window.location.pathname !== path) router.replace(path);
            await until(() => window.location.pathname === path && (!targets.length || !!target()));
          },
        };
      }),
    [t, router],
  );

  // Going somewhere else (the phone's back gesture, a notification) ends the tour.
  useEffect(() => {
    if (page.current && pathname !== page.current) close();
  }, [pathname, close]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && close();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [close]);

  function onEvent({ type, status }: EventData) {
    if (type !== EVENTS.TOUR_END) return;
    close();
    if (status === STATUS.FINISHED) router.replace("/home");
  }

  return (
    <Joyride
      run
      continuous
      steps={steps}
      onEvent={onEvent}
      tooltipComponent={GuideCard}
      locale={{ back: t("guide.back"), next: t("guide.next"), last: t("guide.finish"), skip: t("guide.skip") }}
      options={{
        skipBeacon: true,
        blockTargetInteraction: true,
        overlayClickAction: false,
        dismissKeyAction: false,
        arrowColor: "var(--card)",
        arrowBase: 20,
        arrowSize: 10,
        overlayColor: "rgb(0 0 0 / 0.6)",
        spotlightPadding: 6,
        spotlightRadius: 14,
        // Room for the notch and the sticky add bar.
        scrollOffset: 90,
        // Above dialogs (50), below an incoming call (60).
        zIndex: 55,
      }}
      // crossAxis: next to a part taller than the screen, the card covers some of it rather than going off screen.
      floatingOptions={{ shiftOptions: { padding: 12, crossAxis: true } }}
    />
  );
}
