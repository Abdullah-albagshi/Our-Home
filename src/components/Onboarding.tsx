"use client";

import { LayoutDashboard, Receipt, ShoppingCart, Users, type LucideIcon } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { create } from "zustand";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { cn } from "@/lib/utils";

/** The short tour shown once after creating or joining a home. */
export const useOnboarding = create<{ open: boolean; start: () => void; close: () => void }>((set) => ({
  open: false,
  start: () => set({ open: true }),
  close: () => set({ open: false }),
}));

const STEPS: { icon: LucideIcon; key: string }[] = [
  { icon: ShoppingCart, key: "groceries" },
  { icon: Receipt, key: "money" },
  { icon: LayoutDashboard, key: "home" },
  { icon: Users, key: "family" },
];

export function OnboardingTour() {
  const { t } = useTranslation();
  const { open, close } = useOnboarding();
  const [step, setStep] = useState(0);
  const { icon: Icon, key } = STEPS[step];
  const last = step === STEPS.length - 1;

  function finish() {
    close();
    setStep(0);
  }

  return (
    <Dialog open={open} onOpenChange={(o) => !o && finish()}>
      <DialogContent showCloseButton={false} className="max-w-sm text-center">
        <div key={step} className="flex flex-col items-center gap-3 animate-in fade-in-0 slide-in-from-bottom-1">
          <div className="rounded-2xl bg-primary/15 p-4 text-primary">
            <Icon className="size-8" />
          </div>
          <DialogTitle className="text-xl">{t(`tour.${key}.title`)}</DialogTitle>
          <DialogDescription>{t(`tour.${key}.body`)}</DialogDescription>
        </div>
        <div className="flex justify-center gap-1.5 py-2">
          {STEPS.map((s, i) => (
            <span key={s.key} className={cn("h-1.5 rounded-full bg-muted transition-colors", i === step ? "w-5 bg-primary" : "w-1.5")} />
          ))}
        </div>
        <div className="grid grid-cols-2 gap-2">
          <Button variant="ghost" onClick={finish}>
            {t("tour.skip")}
          </Button>
          <Button onClick={() => (last ? finish() : setStep(step + 1))}>{last ? t("tour.done") : t("tour.next")}</Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
