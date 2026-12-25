"use client";

import {
  ArrowLeftRight,
  BellRing,
  CalendarCheck,
  CalendarClock,
  CalendarDays,
  ChartPie,
  CookingPot,
  FileBadge,
  History,
  Home,
  LayoutGrid,
  ListChecks,
  ListPlus,
  ListTodo,
  MessageCircle,
  PiggyBank,
  Receipt,
  Refrigerator,
  Repeat,
  ShieldCheck,
  ShoppingBasket,
  UserPlus,
  Wrench,
  X,
  type LucideIcon,
} from "lucide-react";
import { useEffect, useMemo, type MouseEvent } from "react";
import { useTranslation } from "react-i18next";
import { EVENTS, Joyride, type EventData, type Step, type TooltipRenderProps } from "react-joyride";
import { Button } from "@/components/ui/button";
import { GUIDES, type GuideKey, type GuidePath } from "@/lib/guide";
import { turnOffGuides } from "@/lib/guide-seen";

const ICONS: Record<GuideKey, LucideIcon> = {
  welcome: Home,
  today: CalendarCheck,
  bell: BellRing,
  add: ListPlus,
  common: ListChecks,
  shop: ShoppingBasket,
  shopping: ShoppingBasket,
  compare: ArrowLeftRight,
  recurring: Repeat,
  todos: ListTodo,
  repeat: Repeat,
  repeating: Repeat,
  purchases: Receipt,
  more: LayoutGrid,
  pantry: Refrigerator,
  meals: CookingPot,
  report: ChartPie,
  calendar: CalendarDays,
  budgets: PiggyBank,
  bills: CalendarClock,
  history: History,
  warranties: ShieldCheck,
  documents: FileBadge,
  maintenance: Wrench,
  chat: MessageCircle,
  invite: UserPlus,
  notify: BellRing,
};

const find = (id: string) => document.querySelector<HTMLElement>(`[data-guide="${id}"]`);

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
      <div className="flex items-center gap-3">
        <span className="rounded-xl bg-primary/12 p-2.5 text-primary">
          <Icon className="size-5" />
        </span>
        <div className="min-w-0 flex-1">
          {size > 1 && (
            <p className="text-xs text-muted-foreground tabular-nums">{t("guide.progress", { n: index + 1, total: size })}</p>
          )}
          <h2 id="guide-title" className="font-semibold">
            {step.title}
          </h2>
        </div>
        <Button {...skipProps} variant="ghost" size="icon-sm" className="-me-1 self-start text-muted-foreground">
          <X />
        </Button>
      </div>
      <p id="guide-body" className="mt-3 text-sm leading-relaxed text-muted-foreground">
        {step.content}
      </p>
      <div className="mt-4 flex justify-between gap-2">
        {index > 0 ? (
          <Button {...backProps} variant="ghost">
            {t("guide.back")}
          </Button>
        ) : (
          <Button
            variant="ghost"
            className="text-muted-foreground"
            onClick={(e: MouseEvent<HTMLElement>) => {
              turnOffGuides();
              skipProps.onClick(e);
            }}
          >
            {t("guide.turnOff")}
          </Button>
        )}
        <Button {...primaryProps}>{isLastStep ? t("guide.finish") : t("guide.next")}</Button>
      </div>
    </div>
  );
}

/** One screen's tips, one highlighted part at a time. The tips are in src/lib/guide.ts. */
export default function AppGuide({ path, onClose }: { path: GuidePath; onClose: () => void }) {
  const { t } = useTranslation();

  const steps = useMemo<Step[]>(
    () =>
      GUIDES[path].map((step) => {
        const targets: readonly string[] = step.targets;
        return {
          id: step.key,
          title: t(`guide.steps.${step.key}.title`),
          content: t(`guide.steps.${step.key}.body`),
          target: targets.length ? () => targets.map(find).find(Boolean) ?? null : "body",
          placement: targets.length ? ("placement" in step ? step.placement : "bottom") : "center",
        };
      }),
    [t, path],
  );

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  return (
    <Joyride
      run
      continuous
      steps={steps}
      onEvent={({ type }: EventData) => type === EVENTS.TOUR_END && onClose()}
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
