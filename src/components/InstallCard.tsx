"use client";

import { Smartphone, X } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { DeviceName, InstallGuide } from "@/components/InstallGuide";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { detectInstallDevice } from "@/lib/install";
import { promptInstall, useInstallPrompt } from "@/lib/install-prompt";
import { isStandalone } from "@/lib/push/client";

const HIDDEN_KEY = "install-card-hidden-until";
const HIDE_FOR_MS = 14 * 24 * 60 * 60_000;

/**
 * At the top of Home on phones that open the app in a browser. The button installs in one tap where
 * the browser allows it (Android); iPhones don't let a page do that, so it opens the steps instead.
 */
export function InstallCard() {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const [visible, setVisible] = useState(
    () =>
      !isStandalone() &&
      detectInstallDevice(navigator.userAgent, navigator.maxTouchPoints) !== null &&
      Date.now() > Number(localStorage.getItem(HIDDEN_KEY) ?? 0),
  );
  const canPrompt = useInstallPrompt((s) => !!s.event);
  if (!visible) return null;

  function hide() {
    localStorage.setItem(HIDDEN_KEY, String(Date.now() + HIDE_FOR_MS));
    setVisible(false);
  }

  async function install() {
    if (!canPrompt) setOpen(true);
    else if (await promptInstall()) setVisible(false);
  }

  return (
    <Card className="gap-3 border-primary/40 bg-primary/10 p-4">
      <div className="flex items-start gap-3">
        <span className="rounded-xl bg-primary p-2.5 text-primary-foreground">
          <Smartphone className="size-5" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="font-semibold">{t("install.cardTitle")}</p>
          <p className="text-sm text-muted-foreground">{t("install.cardBody")}</p>
        </div>
        <Button variant="ghost" size="icon-sm" className="-me-1 -mt-1" aria-label={t("install.later")} onClick={hide}>
          <X />
        </Button>
      </div>
      <Button onClick={() => void install()}>{t(canPrompt ? "install.now" : "install.show")}</Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-h-[calc(100dvh-2rem)] overflow-y-auto">
          <DialogHeader className="text-start">
            <DialogTitle>{t("install.cardTitle")}</DialogTitle>
            <DialogDescription>
              <DeviceName />
            </DialogDescription>
          </DialogHeader>
          <InstallGuide />
        </DialogContent>
      </Dialog>
    </Card>
  );
}
