"use client";

import { ClipboardPaste, Clock, Download, Loader2, Plus, Smile, Sticker, Type } from "lucide-react";
import { useRef, useState, type CSSProperties } from "react";
import { useTranslation } from "react-i18next";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useFileUrl } from "@/lib/queries";
import {
  builtinSticker,
  builtinValue,
  EMOJI_STICKERS,
  isWordSticker,
  WORD_STICKERS,
  type WordSticker,
} from "@/lib/sticker-packs";
import { clipboardImage, useAddStickers, useHouseStickers, useRecentStickers, useRemoveSticker, type HouseSticker } from "@/lib/stickers";
import { haptic, toast } from "@/lib/toast";
import { cn } from "@/lib/utils";

// ---------------------------------------------------------------- drawing a sticker

/** A white outline around the emoji, like a cut-out sticker. */
const EMOJI_OUTLINE: CSSProperties = {
  filter:
    "drop-shadow(0 0 1px #fff) drop-shadow(0 0 1px #fff) drop-shadow(0 0 1.5px #fff) drop-shadow(0 2px 3px rgb(0 0 0 / 0.25))",
};

function outlineShadow(px: number) {
  const steps: string[] = [];
  for (let a = 0; a < 16; a++) {
    const r = (a / 16) * Math.PI * 2;
    steps.push(`${(Math.cos(r) * px).toFixed(1)}px ${(Math.sin(r) * px).toFixed(1)}px 0 #fff`);
  }
  return [...steps, `0 ${px}px ${px * 1.5}px rgb(0 0 0 / 0.3)`].join(", ");
}

function Words({ s, size }: { s: WordSticker; size: number }) {
  const long = s.text.length > 8;
  const fontSize = Math.round(size * (long ? 0.2 : 0.27));
  return (
    <span
      dir={s.lang === "ar" ? "rtl" : "ltr"}
      className="flex -rotate-6 flex-col items-center justify-center leading-none"
      style={{ width: size, height: size }}
    >
      <span style={{ ...EMOJI_OUTLINE, fontSize: Math.round(size * 0.4) }}>{s.emoji}</span>
      <span
        className="mt-1 text-center font-black whitespace-nowrap"
        style={{ color: s.color, fontSize, textShadow: outlineShadow(Math.max(2, Math.round(size / 40))) }}
      >
        {s.text}
      </span>
    </span>
  );
}

function StoredSticker({ path, size }: { path: string; size: number }) {
  const url = useFileUrl(path);
  return url.data ? (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={url.data} alt="" draggable={false} className="object-contain" style={{ width: size, height: size }} />
  ) : (
    <span className="block animate-pulse rounded-2xl bg-muted/60" style={{ width: size, height: size }} />
  );
}

/** Draws a sticker from its stored value: a built-in one, or one of the household's own. */
export function StickerView({ value, size = 140 }: { value: string; size?: number }) {
  const b = builtinSticker(value);
  if (!b) return value.startsWith("b:") ? null : <StoredSticker path={value} size={size} />;
  if (isWordSticker(b)) return <Words s={b} size={size} />;
  return (
    <span className="flex items-center justify-center leading-none" style={{ width: size, height: size }}>
      <span style={{ ...EMOJI_OUTLINE, fontSize: Math.round(size * 0.74) }}>{b.emoji}</span>
    </span>
  );
}

// ---------------------------------------------------------------- picker

type Tab = "recent" | "mine" | "emoji" | "words";

const CELL = 72;

function Cell({ children, label, onClick, onHold }: { children: React.ReactNode; label?: string; onClick: () => void; onHold?: () => void }) {
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const held = useRef(false);
  const end = () => clearTimeout(timer.current);
  return (
    <button
      type="button"
      aria-label={label}
      className="flex aspect-square items-center justify-center rounded-xl select-none [-webkit-touch-callout:none] hover:bg-secondary active:scale-95 active:bg-secondary"
      onPointerDown={() => {
        held.current = false;
        if (!onHold) return;
        end();
        timer.current = setTimeout(() => {
          held.current = true;
          haptic(15);
          onHold();
        }, 500);
      }}
      onPointerUp={end}
      onPointerLeave={end}
      onPointerCancel={end}
      onContextMenu={(e) => {
        e.preventDefault();
        if (onHold) {
          held.current = true;
          onHold();
        }
      }}
      onClick={() => {
        if (held.current) return;
        onClick();
      }}
    >
      {children}
    </button>
  );
}

function ActionCell({ icon: Icon, label, busy, onClick }: { icon: typeof Plus; label: string; busy?: boolean; onClick: () => void }) {
  return (
    <button
      type="button"
      disabled={busy}
      onClick={onClick}
      className="flex aspect-square flex-col items-center justify-center gap-1 rounded-xl border border-dashed text-xs text-muted-foreground hover:bg-secondary active:bg-secondary disabled:opacity-60"
    >
      {busy ? <Loader2 className="size-5 animate-spin" /> : <Icon className="size-5" />}
      <span className="px-1 text-center leading-tight">{label}</span>
    </button>
  );
}

/** The sticker tray that opens under the message box, like WhatsApp's. */
export function StickerPanel({ onSend }: { onSend: (value: string) => void }) {
  const { t } = useTranslation();
  const mine = useHouseStickers();
  const add = useAddStickers();
  const remove = useRemoveSticker();
  const { recent, remember } = useRecentStickers();
  const [tab, setTab] = useState<Tab>(() => (recent.length ? "recent" : "emoji"));
  const [help, setHelp] = useState(false);
  const fileInput = useRef<HTMLInputElement>(null);

  const send = (value: string) => {
    haptic();
    remember(value);
    onSend(value);
  };

  const addFiles = (files: File[]) => {
    if (!files.length) return;
    add.mutate(files, {
      onSuccess: ({ added, skipped, found }) => {
        setTab("mine");
        if (!found) toast.error(t("stickers.noneInZip"));
        else if (!added) toast.error(t("stickers.notImages"));
        else toast.success(t("stickers.added", { count: added }) + (skipped ? ` · ${t("stickers.skipped", { count: skipped })}` : ""));
      },
      onError: (e) => toast.error(e),
    });
  };

  const paste = async () => {
    try {
      const img = await clipboardImage();
      if (img) addFiles([img]);
      else toast.error(t("stickers.nothingToPaste"));
    } catch {
      toast.error(t("stickers.nothingToPaste"));
    }
  };

  const askRemove = (s: HouseSticker) => {
    if (confirm(t("stickers.confirmRemove"))) remove.mutate(s, { onError: (e) => toast.error(e) });
  };

  const tabs: { id: Tab; icon: typeof Clock; label: string }[] = [
    { id: "recent", icon: Clock, label: t("stickers.recent") },
    { id: "mine", icon: Sticker, label: t("stickers.mine") },
    { id: "emoji", icon: Smile, label: t("stickers.emoji") },
    { id: "words", icon: Type, label: t("stickers.words") },
  ];

  return (
    <div className="mt-2 border-t pt-1">
      <div role="tablist" className="flex gap-1 px-1">
        {tabs.map(({ id, icon: Icon, label }) => (
          <button
            key={id}
            type="button"
            role="tab"
            aria-selected={tab === id}
            onClick={() => setTab(id)}
            className={cn(
              "flex flex-1 items-center justify-center gap-1.5 rounded-lg py-1.5 text-xs font-medium",
              tab === id ? "bg-primary/12 text-primary" : "text-muted-foreground",
            )}
          >
            <Icon className="size-4" />
            <span className="truncate">{label}</span>
          </button>
        ))}
      </div>
      <div className="h-64 overflow-y-auto overscroll-contain px-1 pt-2">
        {tab === "recent" &&
          (recent.length ? (
            <div className="grid grid-cols-4 gap-1 sm:grid-cols-6">
              {recent.map((v) => (
                <Cell key={v} label={t("chat.sticker")} onClick={() => send(v)}>
                  <StickerView value={v} size={CELL} />
                </Cell>
              ))}
            </div>
          ) : (
            <p className="px-4 py-10 text-center text-sm text-muted-foreground">{t("stickers.noRecent")}</p>
          ))}

        {tab === "mine" && (
          <div className="grid gap-3 pb-2">
            <div className="grid grid-cols-4 gap-1 sm:grid-cols-6">
              <ActionCell icon={Plus} label={t("stickers.add")} busy={add.isPending} onClick={() => fileInput.current?.click()} />
              <ActionCell icon={ClipboardPaste} label={t("stickers.paste")} busy={add.isPending} onClick={paste} />
              {(mine.data ?? []).map((s) => (
                <Cell key={s.id} label={t("chat.sticker")} onClick={() => send(s.image_path)} onHold={() => askRemove(s)}>
                  <StickerView value={s.image_path} size={CELL} />
                </Cell>
              ))}
            </div>
            {mine.data && !mine.data.length && <p className="px-2 text-center text-sm text-muted-foreground">{t("stickers.mineEmpty")}</p>}
            {!!mine.data?.length && <p className="px-2 text-center text-xs text-muted-foreground">{t("stickers.holdToRemove")}</p>}
            <Button variant="outline" size="sm" className="justify-self-center" onClick={() => setHelp(true)}>
              <Download /> {t("stickers.whatsappTitle")}
            </Button>
            <input
              ref={fileInput}
              type="file"
              multiple
              accept="image/*,.webp,.zip,application/zip"
              hidden
              onChange={(e) => {
                const files = Array.from(e.target.files ?? []);
                e.target.value = "";
                addFiles(files);
              }}
            />
          </div>
        )}

        {tab === "emoji" && (
          <div className="grid grid-cols-4 gap-1 sm:grid-cols-6">
            {EMOJI_STICKERS.map((s) => (
              <Cell key={s.id} label={s.emoji} onClick={() => send(builtinValue(s.id))}>
                <StickerView value={builtinValue(s.id)} size={CELL} />
              </Cell>
            ))}
          </div>
        )}

        {tab === "words" && (
          <div className="grid grid-cols-3 gap-1 sm:grid-cols-5">
            {WORD_STICKERS.map((s) => (
              <Cell key={s.id} label={s.text} onClick={() => send(builtinValue(s.id))}>
                <StickerView value={builtinValue(s.id)} size={96} />
              </Cell>
            ))}
          </div>
        )}
      </div>
      <WhatsAppHelp open={help} onClose={() => setHelp(false)} />
    </div>
  );
}

/** How to bring WhatsApp stickers in, honestly: WhatsApp has no sticker export. */
export function WhatsAppHelp({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { t } = useTranslation();
  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-h-[85dvh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{t("stickers.whatsappTitle")}</DialogTitle>
          <DialogDescription>{t("stickers.whatsappIntro")}</DialogDescription>
        </DialogHeader>
        <div className="grid gap-4 text-sm">
          <section className="grid gap-1.5">
            <h3 className="font-semibold">1. {t("stickers.zipTitle")}</h3>
            <ol className="list-decimal space-y-1 ps-5 text-muted-foreground">
              <li>{t("stickers.zip1")}</li>
              <li>{t("stickers.zip2")}</li>
              <li>{t("stickers.zip3")}</li>
              <li>{t("stickers.zip4")}</li>
            </ol>
          </section>
          <section className="grid gap-1.5">
            <h3 className="font-semibold">2. {t("stickers.shareTitle")}</h3>
            <p className="text-muted-foreground">{t("stickers.shareBody")}</p>
          </section>
          <section className="grid gap-1.5">
            <h3 className="font-semibold">3. {t("stickers.ownTitle")}</h3>
            <p className="text-muted-foreground">{t("stickers.ownBody")}</p>
          </section>
          <p className="rounded-lg bg-muted p-3 text-xs text-muted-foreground">{t("stickers.whatsappNote")}</p>
        </div>
      </DialogContent>
    </Dialog>
  );
}
