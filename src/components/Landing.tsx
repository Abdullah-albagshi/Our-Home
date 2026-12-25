"use client";

import {
  ArrowDown,
  BellRing,
  CalendarClock,
  ChartPie,
  ChevronLeft,
  ChevronRight,
  Home,
  ListTodo,
  MessageCircle,
  Palette,
  Receipt,
  ShieldCheck,
  ShoppingCart,
  Smartphone,
  Store,
  UserPlus,
  type LucideIcon,
} from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useRef, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { InstallCard } from "@/components/InstallCard";
import { InstallGuide } from "@/components/InstallGuide";
import { LanguageToggle } from "@/components/LanguageToggle";
import { ThemeBackdrop } from "@/components/ThemeDecor";
import { Button } from "@/components/ui/button";
import { useAppStore } from "@/lib/store";
import { cn } from "@/lib/utils";

// Screenshots live in public/landing as <screen>-<locale>.webp (made with scripts/landing-shots.js and demo data).
type Screen = "home" | "groceries" | "shopping" | "purchases" | "warranties" | "todos" | "chat" | "report";

const FEATURES: { icon: LucideIcon; key: string }[] = [
  { icon: ShoppingCart, key: "groceries" },
  { icon: Store, key: "shopping" },
  { icon: Receipt, key: "purchases" },
  { icon: ShieldCheck, key: "warranties" },
  { icon: ListTodo, key: "todos" },
  { icon: CalendarClock, key: "bills" },
  { icon: MessageCircle, key: "chat" },
  { icon: ChartPie, key: "report" },
  { icon: Palette, key: "themes" },
];

const GALLERY: Screen[] = ["home", "groceries", "shopping", "purchases", "warranties", "todos", "chat", "report"];

const STEPS: { icon: LucideIcon; key: string }[] = [
  { icon: UserPlus, key: "account" },
  { icon: Home, key: "home" },
  { icon: Smartphone, key: "install" },
];

function scrollToSignIn() {
  document.getElementById("signin")?.scrollIntoView({ behavior: "smooth", block: "start" });
}

function Phone({ screen, className, eager }: { screen: Screen; className?: string; eager?: boolean }) {
  const { t } = useTranslation();
  const locale = useAppStore((s) => s.locale);
  return (
    <div
      className={cn(
        "overflow-hidden rounded-[2rem] border-[5px] border-neutral-900 bg-neutral-900 shadow-2xl shadow-primary/20",
        className,
      )}
    >
      <Image
        src={`/landing/${screen}-${locale}.webp`}
        alt={t(`landing.screens.${screen}`)}
        width={585}
        height={1266}
        loading={eager ? "eager" : "lazy"}
        sizes="(min-width: 1024px) 260px, 220px"
        className="block h-auto w-full rounded-[1.6rem]"
      />
    </div>
  );
}

function Section({ id, title, intro, children }: { id?: string; title: string; intro?: string; children: ReactNode }) {
  return (
    <section id={id} className="scroll-mt-16 px-5 py-12">
      <div className="mx-auto max-w-5xl">
        <h2 className="text-center text-2xl font-semibold sm:text-3xl">{title}</h2>
        {intro && <p className="mx-auto mt-3 max-w-xl text-center text-muted-foreground">{intro}</p>}
        <div className="mt-8">{children}</div>
      </div>
    </section>
  );
}

/** Swipeable phone screenshots, with arrows for mouse users. */
function Gallery() {
  const { t } = useTranslation();
  const rtl = useAppStore((s) => s.locale) === "ar";
  const list = useRef<HTMLUListElement>(null);
  const move = (step: 1 | -1) => list.current?.scrollBy({ left: step * (rtl ? -260 : 260), behavior: "smooth" });

  return (
    <div>
      <ul ref={list} className="-mx-5 flex snap-x snap-mandatory gap-5 overflow-x-auto px-5 pb-4 [scrollbar-width:thin]">
        {GALLERY.map((screen) => (
          <li key={screen} className="w-[220px] shrink-0 snap-center lg:w-[240px]">
            <Phone screen={screen} />
            <p className="mt-3 text-center text-sm font-medium">{t(`landing.screens.${screen}`)}</p>
          </li>
        ))}
      </ul>
      <div className="mt-2 hidden justify-center gap-2 sm:flex">
        <Button variant="outline" size="icon" className="rounded-full bg-background" onClick={() => move(-1)} aria-label={t("landing.prev")}>
          {rtl ? <ChevronRight /> : <ChevronLeft />}
        </Button>
        <Button variant="outline" size="icon" className="rounded-full bg-background" onClick={() => move(1)} aria-label={t("landing.next")}>
          {rtl ? <ChevronLeft /> : <ChevronRight />}
        </Button>
      </div>
    </div>
  );
}

/** What the app is, shown to signed-out visitors, with the sign-in card at the end. */
export function Landing({ signIn }: { signIn: ReactNode }) {
  const { t } = useTranslation();

  return (
    <div className="min-h-dvh">
      <ThemeBackdrop />

      <header className="sticky top-0 z-30 border-b bg-background/85 pt-[env(safe-area-inset-top)] backdrop-blur">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-2 px-4 py-2.5">
          <div className="flex items-center gap-2 font-semibold">
            <span className="rounded-xl bg-primary p-1.5 text-primary-foreground">
              <Home className="size-5" />
            </span>
            {t("appName")}
          </div>
          <div className="flex items-center gap-1">
            <LanguageToggle />
            <Button size="sm" onClick={scrollToSignIn}>
              {t("auth.signIn")}
            </Button>
          </div>
        </div>
      </header>

      <main>
        {/* Hero */}
        <section className="overflow-hidden px-5 pt-5 pb-14 sm:pt-16">
          <InstallCard className="mx-auto mb-8 max-w-md" />
          <div className="mx-auto grid max-w-5xl items-center gap-12 lg:grid-cols-[1.1fr_1fr]">
            <div className="text-center lg:text-start">
              <span className="inline-block rounded-full bg-primary/12 px-3 py-1 text-sm font-medium text-primary">
                {t("landing.badge")}
              </span>
              <h1 className="mt-4 text-4xl leading-tight font-bold text-balance sm:text-5xl">{t("landing.title")}</h1>
              <p className="mx-auto mt-4 max-w-lg text-lg text-pretty text-muted-foreground lg:mx-0">
                {t("landing.subtitle")}
              </p>
              <div className="mt-7 flex flex-wrap justify-center gap-3 lg:justify-start">
                <Button size="lg" onClick={scrollToSignIn}>
                  {t("landing.start")}
                </Button>
                <Button size="lg" variant="outline" className="bg-background" asChild>
                  <a href="#features">
                    {t("landing.tour")} <ArrowDown />
                  </a>
                </Button>
              </div>
              <ul className="mt-7 flex flex-wrap justify-center gap-2 text-sm text-muted-foreground lg:justify-start">
                {(["free", "languages", "live", "phone"] as const).map((k) => (
                  <li key={k} className="rounded-full border bg-card/70 px-3 py-1">
                    {t(`landing.chips.${k}`)}
                  </li>
                ))}
              </ul>
            </div>

            <div className="relative mx-auto flex w-full max-w-sm justify-center lg:max-w-md">
              <Phone screen="home" eager className="w-[46%] translate-y-6 -rotate-3" />
              <Phone screen="groceries" eager className="-ms-4 w-[46%] rotate-3" />
            </div>
          </div>
        </section>

        {/* Features */}
        <Section id="features" title={t("landing.featuresTitle")} intro={t("landing.featuresIntro")}>
          <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {FEATURES.map(({ icon: Icon, key }) => (
              <li key={key} className="flex gap-4 rounded-2xl border bg-card/90 p-4 shadow-sm sm:flex-col sm:gap-3 sm:p-5">
                <span className="h-fit w-fit rounded-xl bg-primary/12 p-2.5 text-primary">
                  <Icon className="size-5" />
                </span>
                <div>
                  <h3 className="font-semibold">{t(`landing.features.${key}.title`)}</h3>
                  <p className="mt-1 text-sm text-muted-foreground">{t(`landing.features.${key}.text`)}</p>
                </div>
              </li>
            ))}
          </ul>
        </Section>

        {/* Screens */}
        <Section title={t("landing.screensTitle")} intro={t("landing.screensIntro")}>
          <Gallery />
        </Section>

        {/* How it works */}
        <Section title={t("landing.stepsTitle")}>
          <ol className="grid gap-4 sm:grid-cols-3">
            {STEPS.map(({ icon: Icon, key }, i) => (
              <li key={key} className="flex gap-4 rounded-2xl border bg-card/90 p-4 shadow-sm sm:flex-col sm:items-center sm:p-5 sm:text-center">
                <span className="flex size-11 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground">
                  <Icon className="size-5" />
                </span>
                <div>
                  <p className="text-xs font-medium text-primary">{t("landing.stepN", { n: i + 1 })}</p>
                  <h3 className="mt-0.5 font-semibold">{t(`landing.steps.${key}.title`)}</h3>
                  <p className="mt-1 text-sm text-muted-foreground">{t(`landing.steps.${key}.text`)}</p>
                </div>
              </li>
            ))}
          </ol>
          <div className="mx-auto mt-4 max-w-md rounded-2xl border bg-card/90 p-5 shadow-sm">
            <h3 className="mb-3 flex items-center gap-2 font-semibold">
              <Smartphone className="size-5 text-primary" /> {t("settings.install")}
            </h3>
            <InstallGuide />
          </div>
          <p className="mt-6 flex items-center justify-center gap-2 text-center text-sm text-muted-foreground">
            <BellRing className="size-4 shrink-0" /> {t("landing.notifyNote")}
          </p>
        </Section>

        {/* Sign in */}
        <Section id="signin" title={t("landing.signInTitle")} intro={t("auth.tagline")}>
          <div className="mx-auto max-w-md">{signIn}</div>
        </Section>
      </main>

      <footer className="border-t px-5 py-6 text-center text-sm text-muted-foreground">
        <Link href="/privacy" className="underline-offset-4 hover:underline">
          {t("landing.privacy")}
        </Link>
        <span className="mx-2">·</span>
        {t("appName")}
      </footer>
    </div>
  );
}
