"use client";

import { toast as sonner } from "sonner";
import i18n from "./i18n";
import { errorMessage } from "./utils";

/** Light haptic tap where the browser supports it (Android). iPhone web apps can't vibrate. */
export function haptic(pattern: number | number[] = 10) {
  if (typeof navigator !== "undefined" && "vibrate" in navigator) navigator.vibrate?.(pattern);
}

export const toast = {
  success: (message: string) => {
    haptic();
    sonner.success(message);
  },
  error: (err: unknown) => {
    haptic([20, 40, 20]);
    sonner.error(i18n.t("common.error"), { description: errorMessage(err) });
  },
  /** Something the user should double-check; stays up longer than a success. */
  warning: (message: string) => {
    haptic([20, 40, 20]);
    sonner.warning(message, { duration: 8000 });
  },
  /** "Deleted · Undo": the undo runs when tapped within 5 seconds. */
  undo: (message: string, onUndo: () => void) => {
    haptic();
    sonner(message, { action: { label: i18n.t("common.undo"), onClick: onUndo }, duration: 5000 });
  },
};
