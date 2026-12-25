"use client";

import { Smartphone, X } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { DeviceName, InstallGuide } from "@/components/InstallGuide";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { detectInstallDevice, shouldOfferInstall } from "@/lib/install";
import { promptInstall, useInstallPrompt } from "@/lib/install-prompt";
import { isStandalone } from "@/lib/push/client";
import { cn } from "@/lib/utils";

/**
 * At the top of Home and of the landing page for as long as the app isn't installed. "Not now" only
 * hides it until the app is opened again. The button installs in one tap where the browser allows it
 * (Android, Chrome on a computer); iPhones don't let a page do that, so it opens the steps instead.
 */
export function InstallCard({ className }: { className?: string }) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const [standalone] = useState(isStandalone);
  const [device] = useState(() => detectInstallDevice(navigator.userAgent, navigator.maxTouchPoints));
  const canPrompt = useInstallPrompt((s) => !!s.event);
  const installed = useInstallPrompt((s) => s.installed);
  const later = useInstallPrompt((s) => s.later);
  if (later || !shouldOfferInstall({ standalone, installed, canPrompt, device })) return null;

  async function install() {
    if (canPrompt) await promptInstall();
    else setOpen(true);
  }

  return (
    <Card className={cn("gap-3 border-primary/40 bg-primary/10 p-4 text-start", className)}>
      <div className="flex items-start gap-3">
        <span className="rounded-xl bg-primary p-2.5 text-primary-foreground">
          <Smartphone className="size-5" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="font-semibold">{t("install.cardTitle")}</p>
          <p className="text-sm text-muted-foreground">{t("install.cardBody")}</p>
        </div>
        <Button variant="ghost" size="icon-sm" className="-me-1 -mt-1" aria-label={t("install.later")} onClick={() => useInstallPrompt.setState({ later: true })}>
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
