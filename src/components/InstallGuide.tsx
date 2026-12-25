"use client";

import { Check, ChevronDown, Compass, Download, EllipsisVertical, Ellipsis, Menu, Share, SquarePlus, type LucideIcon } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Button } from "@/components/ui/button";
import { detectInstallDevice, INSTALL_CHOICES, INSTALL_STEPS, type InstallDevice, type InstallStep } from "@/lib/install";
import { promptInstall, useInstallPrompt } from "@/lib/install-prompt";
import { isStandalone } from "@/lib/push/client";

/** What the button to tap looks like. */
const ICONS: Record<InstallStep, LucideIcon> = {
  pageMenu: Menu,
  moreButton: Ellipsis,
  share: Share,
  shareBar: Share,
  shareTop: Share,
  chromeShare: Share,
  viewMore: ChevronDown,
  viewMoreIfShown: ChevronDown,
  addToHome: SquarePlus,
  scrollToAdd: SquarePlus,
  addWebApp: Check,
  add: Check,
  openInSafari: Compass,
  openInChrome: Compass,
  chromeMenu: EllipsisVertical,
  chromeInstall: Download,
  confirmInstall: Check,
  samsungMenu: Menu,
  samsungAdd: SquarePlus,
  firefoxMenu: EllipsisVertical,
  firefoxInstall: Download,
  confirmAdd: Check,
};

/** Steps for adding the app to the Home Screen on this phone, with a picker for when the guess is wrong. */
export function InstallGuide() {
  const { t } = useTranslation();
  const [installed] = useState(isStandalone);
  // Inside the installed app the browser's name is missing, so there is nothing to detect.
  const [detected] = useState(() => (installed ? null : detectInstallDevice(navigator.userAgent, navigator.maxTouchPoints)));
  const [device, setDevice] = useState<InstallDevice>(detected ?? "ios27");
  const canPrompt = useInstallPrompt((s) => !!s.event);
  const pickable = INSTALL_CHOICES.includes(device);

  return (
    <div className="grid gap-3 text-start text-sm">
      {installed && (
        <p className="flex items-center gap-2 text-success">
          <Check className="size-4 shrink-0" /> {t("install.installed")}
        </p>
      )}
      {canPrompt && (
        <Button type="button" onClick={() => void promptInstall()}>
          <Download /> {t("install.now")}
        </Button>
      )}
      <label className="grid gap-1.5">
        <span className="text-muted-foreground">
          {t(installed ? "install.other" : detected ? "install.detected" : "install.computer")}
        </span>
        <select
          value={pickable ? device : ""}
          onChange={(e) => setDevice(e.target.value as InstallDevice)}
          className="h-10 w-full rounded-md border bg-background px-3 text-base"
        >
          {!pickable && <option value="">{t("install.pick")}</option>}
          {INSTALL_CHOICES.map((d) => (
            <option key={d} value={d}>
              {t(`install.devices.${d}`)}
            </option>
          ))}
        </select>
      </label>
      <ol className="grid gap-2.5">
        {INSTALL_STEPS[device].map((step, i) => {
          const Icon = ICONS[step];
          return (
            <li key={step} className="flex items-center gap-3">
              <span className="relative shrink-0 rounded-lg bg-primary/12 p-2 text-primary">
                <Icon className="size-4" />
                <span className="absolute -start-1.5 -top-1.5 size-4 rounded-full bg-primary text-center text-[10px] leading-4 font-semibold text-primary-foreground">
                  {i + 1}
                </span>
              </span>
              <span>{t(`install.steps.${step}`)}</span>
            </li>
          );
        })}
      </ol>
      {(device === "ios27" || device === "ios26") && <p className="text-xs text-muted-foreground">{t("install.shareVisible")}</p>}
      {!device.startsWith("android") && device !== "samsung" && !installed && (
        <p className="text-xs text-muted-foreground">{t("install.signInAgain")}</p>
      )}
    </div>
  );
}
