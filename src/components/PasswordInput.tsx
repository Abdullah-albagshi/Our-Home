"use client";

import { Eye, EyeOff } from "lucide-react";
import { useState, type ComponentProps } from "react";
import { useTranslation } from "react-i18next";
import { Input } from "@/components/ui/input";
import { passwordStrength } from "@/lib/auth";
import { cn } from "@/lib/utils";

/** Password field with a show/hide eye and, optionally, a strength meter for new passwords. */
export function PasswordInput({ showStrength, value, ...props }: ComponentProps<typeof Input> & { showStrength?: boolean }) {
  const { t } = useTranslation();
  const [visible, setVisible] = useState(false);
  const strength = showStrength ? passwordStrength(String(value ?? "")) : 0;
  const colors = ["", "bg-destructive", "bg-warning", "bg-success/70", "bg-success"];

  return (
    <div className="grid gap-1.5">
      <div className="relative">
        <Input {...props} value={value} type={visible ? "text" : "password"} dir="ltr" className="pe-11" />
        <button
          type="button"
          onClick={() => setVisible((v) => !v)}
          aria-label={visible ? t("auth.hidePassword") : t("auth.showPassword")}
          className="absolute inset-y-0 end-0 flex w-11 items-center justify-center text-muted-foreground hover:text-foreground"
        >
          {visible ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
        </button>
      </div>
      {showStrength && strength > 0 && (
        <div className="flex items-center gap-2" aria-live="polite">
          <div className="grid flex-1 grid-cols-4 gap-1">
            {[1, 2, 3, 4].map((i) => (
              <span key={i} className={cn("h-1 rounded-full bg-muted", i <= strength && colors[strength])} />
            ))}
          </div>
          <span className="text-xs text-muted-foreground">{t(`auth.strength.${strength}`)}</span>
        </div>
      )}
    </div>
  );
}
