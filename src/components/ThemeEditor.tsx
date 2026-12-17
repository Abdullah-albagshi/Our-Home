"use client";

import { AlertTriangle, Check, Trash2, Wand2 } from "lucide-react";
import { useMemo, useState, type CSSProperties } from "react";
import { useTranslation } from "react-i18next";
import { Field } from "@/components/Field";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { useAppStore } from "@/lib/store";
import {
  COLOR_KEYS,
  contrastChecks,
  deriveThemeVars,
  fixContrast,
  normalizeHex,
  type ThemeColors,
} from "@/lib/theme-colors";
import { buildCustomTheme, builtInColors, THEMES, type CustomTheme, type ThemeId } from "@/lib/themes";
import { toast } from "@/lib/toast";
import { cn } from "@/lib/utils";

/** What the editor opens with: an existing custom theme, or a copy of a built-in one. */
export type ThemeDraft = { custom: CustomTheme } | { from: ThemeId };

export function ThemeEditor({ draft, onClose }: { draft: ThemeDraft; onClose: () => void }) {
  const { t } = useTranslation();
  const saveCustomTheme = useAppStore((s) => s.saveCustomTheme);
  const deleteCustomTheme = useAppStore((s) => s.deleteCustomTheme);
  const existing = "custom" in draft ? draft.custom : null;

  const [base, setBase] = useState<ThemeId>(existing?.base ?? ("from" in draft ? draft.from : "warm"));
  const [colors, setColors] = useState<ThemeColors>(() => existing?.colors ?? builtInColors(base));
  const [name, setName] = useState(
    existing?.name ?? t("settings.customTheme.copyName", { name: t(`settings.themes.${base}`) }),
  );
  // Text typed in the hex boxes, kept apart so a half-typed value doesn't jump around.
  const [hexText, setHexText] = useState<Partial<Record<keyof ThemeColors, string>>>({});

  const checks = useMemo(() => contrastChecks(colors), [colors]);
  const allOk = checks.every((c) => c.ok);
  const previewStyle = useMemo(
    () => Object.fromEntries(Object.entries(deriveThemeVars(colors)).map(([k, v]) => [`--${k}`, v])) as CSSProperties,
    [colors],
  );

  function setColor(key: keyof ThemeColors, value: string) {
    const hex = normalizeHex(value);
    setHexText((h) => ({ ...h, [key]: value }));
    if (hex) setColors((c) => ({ ...c, [key]: hex }));
  }

  function startFrom(id: ThemeId) {
    setBase(id);
    setColors(builtInColors(id));
    setHexText({});
  }

  function fix() {
    setColors(fixContrast(colors));
    setHexText({});
  }

  function save(e: React.FormEvent) {
    e.preventDefault();
    const final = allOk ? colors : fixContrast(colors);
    saveCustomTheme(buildCustomTheme({ id: existing?.id, name, base, colors: final }));
    toast.success(allOk ? t("settings.customTheme.saved") : t("settings.customTheme.savedFixed"));
    onClose();
  }

  function remove() {
    if (!existing) return;
    const wasCurrent = useAppStore.getState().theme === existing.id;
    deleteCustomTheme(existing.id);
    toast.undo(t("settings.customTheme.deleted", { name: existing.name }), () => {
      const showing = useAppStore.getState().theme;
      saveCustomTheme(existing);
      if (!wasCurrent) useAppStore.getState().setTheme(showing);
    });
    onClose();
  }

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-h-[90dvh] overflow-y-auto">
        <form onSubmit={save} className="grid gap-4">
          <DialogHeader>
            <DialogTitle>{existing ? t("settings.customTheme.edit") : t("settings.customTheme.new")}</DialogTitle>
          </DialogHeader>

          <Field label={t("settings.customTheme.name")} htmlFor="theme-name">
            <Input
              id="theme-name"
              required
              maxLength={30}
              placeholder={t("settings.customTheme.namePlaceholder")}
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
          </Field>

          <Field label={t("settings.customTheme.startFrom")}>
            <div className="flex flex-wrap gap-1.5">
              {THEMES.map((th) => (
                <Button
                  key={th.id}
                  type="button"
                  size="sm"
                  variant={base === th.id ? "default" : "outline"}
                  onClick={() => startFrom(th.id)}
                >
                  <span className="size-3 rounded-full border" style={{ background: th.swatch[1] }} />
                  {t(`settings.themes.${th.id}`)}
                </Button>
              ))}
            </div>
            <p className="text-xs text-muted-foreground">{t("settings.customTheme.startFromHint")}</p>
          </Field>

          <div className="grid gap-2">
            {COLOR_KEYS.map((key) => (
              <div key={key} className="flex items-center gap-3">
                <input
                  type="color"
                  aria-label={t(`settings.customTheme.colors.${key}`)}
                  value={colors[key]}
                  onChange={(e) => setColor(key, e.target.value)}
                  className="size-10 shrink-0 cursor-pointer rounded-md border bg-transparent p-0.5"
                />
                <label htmlFor={`theme-${key}`} className="min-w-0 flex-1 text-sm">
                  <span className="block font-medium">{t(`settings.customTheme.colors.${key}`)}</span>
                  <span className="block text-xs text-muted-foreground">{t(`settings.customTheme.hints.${key}`)}</span>
                </label>
                <Input
                  id={`theme-${key}`}
                  dir="ltr"
                  inputMode="text"
                  autoCapitalize="off"
                  autoCorrect="off"
                  spellCheck={false}
                  placeholder="#000000"
                  className="w-28 shrink-0 font-mono"
                  value={hexText[key] ?? colors[key]}
                  onChange={(e) => setColor(key, e.target.value)}
                  onBlur={() => setHexText((h) => ({ ...h, [key]: undefined }))}
                />
              </div>
            ))}
          </div>

          {/* Preview, painted with the theme's own variables. */}
          <div style={previewStyle} className="grid gap-2 rounded-lg border bg-background p-3 text-foreground">
            <div className="grid gap-1 rounded-md border bg-card p-3 text-card-foreground">
              <span className="font-semibold">{t("settings.customTheme.previewTitle")}</span>
              <span className="text-sm text-muted-foreground">{t("settings.customTheme.previewFaded")}</span>
              <div className="mt-1 flex flex-wrap items-center gap-2">
                <span className="rounded-md bg-primary px-3 py-1.5 text-sm font-medium text-primary-foreground">
                  {t("common.save")}
                </span>
                <span className="rounded-md bg-accent px-2 py-1 text-xs text-accent-foreground">
                  {t("settings.customTheme.previewTag")}
                </span>
                <span className="text-sm font-medium text-primary">{t("settings.customTheme.previewLink")}</span>
              </div>
            </div>
            <div className="rounded-md bg-muted px-3 py-2 text-sm text-muted-foreground">
              {t("settings.customTheme.previewMuted")}
            </div>
          </div>

          <div className="grid gap-1.5 text-sm">
            <span className="font-medium">{t("settings.customTheme.readability")}</span>
            <ul className="grid gap-1">
              {checks.map((c) => (
                <li key={c.key} className={cn("flex items-center gap-2", c.ok ? "text-muted-foreground" : "text-destructive")}>
                  {c.ok ? <Check className="size-4 text-success" /> : <AlertTriangle className="size-4" />}
                  <span className="flex-1">{t(`settings.customTheme.checks.${c.key}`)}</span>
                  <span dir="ltr" className="tabular-nums">
                    {c.ratio.toFixed(1)} : 1
                  </span>
                </li>
              ))}
            </ul>
            {!allOk && (
              <Button type="button" size="sm" variant="secondary" onClick={fix} className="justify-self-start">
                <Wand2 /> {t("settings.customTheme.fix")}
              </Button>
            )}
          </div>

          <DialogFooter className="gap-2">
            {existing && (
              <Button type="button" variant="ghost" className="text-destructive sm:me-auto" onClick={remove}>
                <Trash2 /> {t("common.delete")}
              </Button>
            )}
            <Button type="button" variant="ghost" onClick={onClose}>
              {t("common.cancel")}
            </Button>
            <Button type="submit" disabled={!name.trim()}>
              {t("common.save")}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
