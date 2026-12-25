"use client";

import {
  AlertCircle,
  AtSign,
  Check,
  CheckCheck,
  ChevronLeft,
  Clock,
  Ban,
  Copy,
  EyeOff,
  Pencil,
  ImagePlus,
  Sticker,
  Link2,
  ListTodo,
  MessageCircle,
  Phone,
  PhoneMissed,
  SendHorizontal,
  ShoppingCart,
  ThumbsDown,
  ThumbsUp,
  Trash2,
  X,
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { Avatar } from "@/components/Avatar";
import { ErrorState, LoadingState } from "@/components/States";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useUserId } from "@/lib/auth";
import { useStartCall } from "@/lib/calls";
import {
  useAnswerApproval,
  useChatLive,
  useChatMessages,
  useChatReads,
  hiddenChatIds,
  hideChatMessage,
  useDeleteChatMessage,
  useEditChatMessage,
  useMarkChatRead,
  useSendChat,
  type ChatDraft,
  type ChatMessage,
} from "@/lib/chat";
import { formatters } from "@/lib/i18n";
import { useFileUrl, useGroceries, useHousehold, useMembers } from "@/lib/queries";
import { useAppStore } from "@/lib/store";
import { haptic, toast } from "@/lib/toast";
import { useTodos } from "@/lib/todos";
import { cn } from "@/lib/utils";
import { db, RECEIPTS_BUCKET } from "@/lib/supabase";
import { isBuiltin } from "@/lib/sticker-packs";
import { useAddStickers, useHouseStickers, useKeepSticker } from "@/lib/stickers";
import { StickerPanel, StickerView } from "./stickers";

type Ref = NonNullable<ChatDraft["ref"]>;

const localeTag = (locale: string) => (locale === "ar" ? "ar-SA-u-nu-latn-ca-gregory" : "en-SA");

/** Follows the visible area on iPhone so the composer sits right above the keyboard. */
function useVisualViewport() {
  const [vp, setVp] = useState<{ height: number; top: number } | null>(null);
  useEffect(() => {
    const v = window.visualViewport;
    if (!v) return;
    const update = () => setVp({ height: v.height, top: v.offsetTop });
    update();
    v.addEventListener("resize", update);
    v.addEventListener("scroll", update);
    return () => {
      v.removeEventListener("resize", update);
      v.removeEventListener("scroll", update);
    };
  }, []);
  return vp;
}

// ---------------------------------------------------------------- header

function ChatHeader() {
  const { t } = useTranslation();
  const router = useRouter();
  const userId = useUserId();
  const household = useHousehold();
  const members = useMembers();
  const typing = useChatLive((s) => s.typing);
  const online = useChatLive((s) => s.online);
  const startCall = useStartCall();
  const [now, setNow] = useState(() => Date.now());

  // Re-render so a stale "typing…" disappears even if no "stopped" event arrives.
  useEffect(() => {
    if (!Object.keys(typing).length) return;
    const id = setInterval(() => setNow(Date.now()), 1500);
    return () => clearInterval(id);
  }, [typing]);

  const others = (members.data ?? []).filter((m) => m.user_id !== userId);
  const typers = others.filter((m) => (typing[m.user_id] ?? 0) > now);
  const inChat = others.filter((m) => online[m.user_id]?.inChat);
  const onlineNow = others.filter((m) => online[m.user_id]);

  let status: string | null = null;
  if (typers.length) status = t("chat.typing", { name: typers.map((m) => m.display_name).join("، ") });
  else if (inChat.length) status = t(others.length > 1 ? "chat.inChatNamed" : "chat.inChat", { name: inChat.map((m) => m.display_name).join("، ") });
  else if (onlineNow.length) status = t(others.length > 1 ? "chat.onlineNamed" : "chat.online", { name: onlineNow.map((m) => m.display_name).join("، ") });

  const title = others.length === 1 ? others[0].display_name : household.name || t("chat.title");

  return (
    <header data-guide="header" className="flex items-center gap-2 border-b bg-card/95 px-2 pt-[max(env(safe-area-inset-top),0.5rem)] pb-2 backdrop-blur">
      <Button
        variant="ghost"
        size="icon"
        aria-label={t("common.back")}
        onClick={() => (window.history.length > 1 ? router.back() : router.push("/home"))}
      >
        <ChevronLeft className="size-5 rtl:rotate-180" />
      </Button>
      <div className="flex -space-x-2 rtl:space-x-reverse">
        {others.slice(0, 3).map((m) => (
          <span key={m.user_id} className="relative">
            <Avatar name={m.display_name} path={m.avatar_path} className="size-9 ring-2 ring-card" />
            {online[m.user_id] && (
              <span className="absolute -end-0.5 -bottom-0.5 size-3 rounded-full bg-green-500 ring-2 ring-card" />
            )}
          </span>
        ))}
        {!others.length && (
          <span className="rounded-full bg-primary/12 p-2 text-primary">
            <MessageCircle className="size-5" />
          </span>
        )}
      </div>
      <div className="min-w-0 flex-1">
        <p dir="auto" className="truncate font-semibold">
          {title}
        </p>
        <p className={cn("truncate text-xs", typers.length ? "text-primary" : "text-muted-foreground")}>
          {status ?? t("chat.subtitle")}
        </p>
      </div>
      {others.length > 0 && (
        <Button
          variant="ghost"
          size="icon-lg"
          className="text-primary"
          aria-label={t("call.start", { name: title })}
          disabled={startCall.isPending}
          onClick={() => {
            haptic();
            startCall.mutate(undefined, {
              onSuccess: (r) => {
                // No phone got the ring; it still shows if their app is open.
                if (!r.sent) toast.warning(t("call.notifyOff", { name: title }));
              },
              onError: (e) => toast.error(e),
            });
          }}
        >
          <Phone className="size-5" />
        </Button>
      )}
    </header>
  );
}

// ---------------------------------------------------------------- message parts

function ImageButton({ url, onOpen }: { url: string | undefined; onOpen: (url: string) => void }) {
  const { t } = useTranslation();
  return (
    <button type="button" className="block overflow-hidden rounded-xl bg-muted" onClick={() => url && onOpen(url)} aria-label={t("chat.photo")}>
      {url ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={url} alt="" className="max-h-72 w-60 max-w-full object-cover" />
      ) : (
        <div className="h-48 w-60 max-w-full animate-pulse" />
      )}
    </button>
  );
}

function StoredImage({ path, onOpen }: { path: string; onOpen: (url: string) => void }) {
  const url = useFileUrl(path);
  return <ImageButton url={url.data} onOpen={onOpen} />;
}

function ChatImage({ msg, onOpen }: { msg: ChatMessage; onOpen: (url: string) => void }) {
  if (msg.localImage) return <ImageButton url={msg.localImage} onOpen={onOpen} />;
  if (msg.image_path) return <StoredImage path={msg.image_path} onOpen={onOpen} />;
  return null;
}

function RefChip({ msg, mine }: { msg: ChatMessage; mine: boolean }) {
  const { t } = useTranslation();
  const groceries = useGroceries();
  const todos = useTodos();
  if (!msg.grocery_id && !msg.todo_id && !msg.ref_label) return null;

  let state: string | null = null;
  let label = msg.ref_label ?? "";
  if (msg.grocery_id) {
    const item = groceries.data?.find((g) => g.id === msg.grocery_id);
    if (item) {
      label = item.name;
      state = item.checked ? t("chat.bought") : t("chat.onList");
    }
  } else if (msg.todo_id) {
    const todo = todos.data?.find((x) => x.id === msg.todo_id);
    if (todo) {
      label = todo.title;
      state = todo.done ? t("chat.done") : t("chat.todoOpen");
    }
  }
  const Icon = msg.grocery_id ? ShoppingCart : msg.todo_id ? ListTodo : Link2;
  const href = msg.grocery_id ? "/groceries" : msg.todo_id ? "/todos" : null;
  const body = (
    <>
      <Icon className="size-4 shrink-0" />
      <span dir="auto" className="min-w-0 flex-1 truncate font-medium">
        {label}
      </span>
      {state && <span className="shrink-0 text-xs opacity-75">{state}</span>}
    </>
  );
  const cls = cn(
    "flex items-center gap-2 rounded-lg px-2.5 py-2 text-sm",
    mine ? "bg-primary-foreground/15" : "bg-primary/10 text-primary",
  );
  return href ? (
    <Link href={href} className={cn(cls, "active:opacity-80")}>
      {body}
    </Link>
  ) : (
    <div className={cls}>{body}</div>
  );
}

/** An attention call in the conversation: who rang, and how it ended. */
function CallLine({ msg, mine }: { msg: ChatMessage; mine: boolean }) {
  const { t } = useTranslation();
  if (!msg.call_status) return null;
  const answered = msg.call_status === "answered";
  const missed = msg.call_status === "missed" || msg.call_status === "ringing";
  const Icon = missed ? PhoneMissed : Phone;
  const result = answered
    ? t("call.answered")
    : msg.call_status === "declined"
      ? t("call.saidLater")
      : t(mine ? "call.noAnswer" : "call.missed");
  return (
    <p className="flex items-center gap-2.5 text-[15px]">
      <span
        className={cn(
          "rounded-full p-2",
          mine ? "bg-primary-foreground/15" : missed ? "bg-destructive/15 text-destructive" : "bg-primary/10 text-primary",
        )}
      >
        <Icon className="size-4" />
      </span>
      <span className="grid">
        <span className="font-medium">{t(mine ? "call.byMe" : "call.fromThem")}</span>
        <span className="text-xs opacity-75">{result}</span>
      </span>
    </p>
  );
}

function Approval({ msg, mine, names }: { msg: ChatMessage; mine: boolean; names: Map<string, string> }) {
  const { t } = useTranslation();
  const answer = useAnswerApproval();
  if (!msg.needs_approval) return null;
  if (msg.approval) {
    const ok = msg.approval === "approved";
    const who = (msg.approved_by && names.get(msg.approved_by)) || "";
    return (
      <p
        className={cn(
          "flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-sm font-medium",
          ok ? "bg-green-600/15 text-green-700 dark:text-green-400" : "bg-destructive/15 text-destructive",
          mine && "bg-primary-foreground/90",
        )}
      >
        {ok ? <ThumbsUp className="size-4" /> : <ThumbsDown className="size-4" />}
        {ok ? t("chat.approvedBy", { name: who }) : t("chat.rejectedBy", { name: who })}
      </p>
    );
  }
  if (mine || msg.status) return <p className="text-xs opacity-80">⏳ {t("chat.waitingAnswer")}</p>;
  return (
    <div className="grid gap-1.5">
      <p className="text-xs text-muted-foreground">{t("chat.askedOk")}</p>
      <div className="grid grid-cols-2 gap-2">
        <Button
          size="sm"
          className="bg-green-600 text-white hover:bg-green-700"
          onClick={() => {
            haptic();
            answer.mutate({ id: msg.id, verdict: "approved" }, { onError: (e) => toast.error(e) });
          }}
        >
          <ThumbsUp /> {t("chat.approve")}
        </Button>
        <Button
          size="sm"
          variant="destructive"
          onClick={() => {
            haptic();
            answer.mutate({ id: msg.id, verdict: "rejected" }, { onError: (e) => toast.error(e) });
          }}
        >
          <ThumbsDown /> {t("chat.reject")}
        </Button>
      </div>
    </div>
  );
}

function Bubble({
  msg,
  mine,
  seen,
  showSeen,
  names,
  onOpenImage,
  onActions,
  onRetry,
  onDiscard,
}: {
  msg: ChatMessage;
  mine: boolean;
  seen: boolean;
  showSeen: boolean;
  names: Map<string, string>;
  onOpenImage: (url: string) => void;
  onActions: () => void;
  onRetry: () => void;
  onDiscard: () => void;
}) {
  const { t } = useTranslation();
  const locale = useAppStore((s) => s.locale);
  const press = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const time = new Intl.DateTimeFormat(localeTag(locale), { hour: "numeric", minute: "2-digit" }).format(new Date(msg.created_at));

  const startPress = () => {
    clearTimeout(press.current);
    press.current = setTimeout(() => {
      haptic(15);
      onActions();
    }, 450);
  };
  const endPress = () => clearTimeout(press.current);
  const sticker = !msg.deleted_at ? msg.sticker : null;

  return (
    <div className={cn("flex flex-col", mine ? "items-end" : "items-start")}>
      <div
        className={cn(
          "grid max-w-[82%] select-none [-webkit-touch-callout:none]",
          sticker
            ? "animate-in gap-0.5 duration-300 zoom-in-75"
            : cn(
                "gap-1.5 rounded-2xl px-3 py-2 shadow-xs",
                mine ? "rounded-ee-md bg-primary text-primary-foreground" : "rounded-es-md border bg-card",
              ),
          msg.status === "sending" && "opacity-70",
        )}
        onPointerDown={startPress}
        onPointerUp={endPress}
        onPointerLeave={endPress}
        onPointerCancel={endPress}
        onContextMenu={(e) => {
          e.preventDefault();
          onActions();
        }}
      >
        {msg.deleted_at && (
          <p className="flex items-center gap-1.5 text-[15px] italic opacity-70">
            <Ban className="size-4" /> {mine ? t("chat.youDeleted") : t("chat.deleted")}
          </p>
        )}
        {sticker && <StickerView value={sticker} />}
        <ChatImage msg={msg} onOpen={onOpenImage} />
        <RefChip msg={msg} mine={mine} />
        {msg.body && (
          <p dir="auto" className="text-[15px] leading-relaxed break-words whitespace-pre-wrap">
            {msg.body}
          </p>
        )}
        {!msg.deleted_at && <CallLine msg={msg} mine={mine} />}
        <Approval msg={msg} mine={mine} names={names} />
        <span
          className={cn(
            "flex items-center gap-1 justify-self-end text-[11px]",
            sticker
              ? "rounded-full bg-background/85 px-1.5 py-0.5 text-muted-foreground shadow-xs"
              : mine
                ? "opacity-80"
                : "text-muted-foreground",
          )}
        >
          {msg.edited_at && !msg.deleted_at && <span>{t("chat.edited")} ·</span>}
          {time}
          {mine &&
            (msg.status === "sending" ? (
              <Clock className="size-3.5" aria-label={t("chat.sending")} />
            ) : msg.status === "failed" ? (
              <AlertCircle className="size-3.5" />
            ) : seen ? (
              <CheckCheck className="size-3.5" aria-label={t("chat.seen")} />
            ) : (
              <Check className="size-3.5" aria-label={t("chat.sent")} />
            ))}
        </span>
      </div>
      {msg.status === "failed" && (
        <p className="mt-1 flex items-center gap-2 text-xs text-destructive">
          {t("chat.notSent")}
          <button type="button" className="font-medium underline" onClick={onRetry}>
            {t("common.retry")}
          </button>
          <button type="button" className="underline" onClick={onDiscard}>
            {t("common.delete")}
          </button>
        </p>
      )}
      {showSeen && seen && <p className="mt-0.5 px-1 text-[11px] text-muted-foreground">{t("chat.seen")}</p>}
    </div>
  );
}

// ---------------------------------------------------------------- mention picker

function MentionPicker({ open, onClose, onPick }: { open: boolean; onClose: () => void; onPick: (r: Ref) => void }) {
  const { t } = useTranslation();
  const groceries = useGroceries();
  const todos = useTodos();
  const [tab, setTab] = useState<"grocery" | "todo">("grocery");
  const [q, setQ] = useState("");
  const needle = q.trim().toLowerCase();

  const items: Ref[] =
    tab === "grocery"
      ? (groceries.data ?? [])
          .filter((g) => !g.checked)
          .map((g) => ({ kind: "grocery" as const, id: g.id, label: g.name }))
      : (todos.data ?? [])
          // Personal to-dos stay out of the shared chat.
          .filter((x) => !x.done && !x.is_private)
          .map((x) => ({ kind: "todo" as const, id: x.id, label: x.title }));
  const shown = needle ? items.filter((i) => i.label.toLowerCase().includes(needle)) : items;

  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-h-[80dvh] grid-rows-[auto_auto_auto_1fr] overflow-hidden">
        <DialogHeader>
          <DialogTitle>{t("chat.mentionTitle")}</DialogTitle>
        </DialogHeader>
        <Tabs value={tab} onValueChange={(v) => setTab(v as "grocery" | "todo")}>
          <TabsList className="w-full">
            <TabsTrigger value="grocery">
              <ShoppingCart /> {t("tabs.groceries")}
            </TabsTrigger>
            <TabsTrigger value="todo">
              <ListTodo /> {t("tabs.todos")}
            </TabsTrigger>
          </TabsList>
        </Tabs>
        <Input type="search" placeholder={t("chat.mentionSearch")} value={q} onChange={(e) => setQ(e.target.value)} />
        <ul className="-mx-2 min-h-0 overflow-y-auto">
          {shown.map((i) => (
            <li key={i.id}>
              <button
                type="button"
                className="flex w-full items-center gap-3 rounded-lg px-2 py-2.5 text-start hover:bg-secondary active:bg-secondary"
                onClick={() => onPick(i)}
              >
                {i.kind === "grocery" ? (
                  <ShoppingCart className="size-4 text-muted-foreground" />
                ) : (
                  <ListTodo className="size-4 text-muted-foreground" />
                )}
                <span dir="auto" className="flex-1 truncate">
                  {i.label}
                </span>
              </button>
            </li>
          ))}
          {!shown.length && <li className="px-2 py-6 text-center text-sm text-muted-foreground">{t("chat.mentionEmpty")}</li>}
        </ul>
      </DialogContent>
    </Dialog>
  );
}

// ---------------------------------------------------------------- composer

function Composer({ onSent }: { onSent: () => void }) {
  const { t } = useTranslation();
  const { send } = useSendChat();
  const sendTyping = useChatLive((s) => s.sendTyping);
  const [body, setBody] = useState("");
  const [image, setImage] = useState<File | null>(null);
  const [ref, setRef] = useState<Ref | null>(null);
  const [ask, setAsk] = useState(false);
  const [picking, setPicking] = useState(false);
  const [stickers, setStickers] = useState(false);
  const fileInput = useRef<HTMLInputElement>(null);
  const textInput = useRef<HTMLTextAreaElement>(null);
  const lastTyping = useRef(0);
  const stopTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  const preview = useMemo(() => (image ? URL.createObjectURL(image) : null), [image]);
  useEffect(() => () => void (preview && URL.revokeObjectURL(preview)), [preview]);

  const stopTyping = () => {
    clearTimeout(stopTimer.current);
    if (lastTyping.current) sendTyping(false);
    lastTyping.current = 0;
  };
  useEffect(() => () => clearTimeout(stopTimer.current), []);

  function onChange(value: string) {
    // Typing "@" opens the item picker, like mentioning someone.
    if (value.length === body.length + 1 && value.endsWith("@")) {
      setPicking(true);
      value = value.slice(0, -1);
    }
    setBody(value);
    if (!value.trim()) return stopTyping();
    const now = Date.now();
    if (now - lastTyping.current > 2500) {
      lastTyping.current = now;
      sendTyping(true);
    }
    clearTimeout(stopTimer.current);
    stopTimer.current = setTimeout(stopTyping, 4000);
  }

  const canSend = !!body.trim() || !!image || !!ref;

  function submit() {
    if (!canSend) return;
    haptic();
    send({ body, image, ref, needsApproval: ask && (!!image || !!ref || !!body.trim()) });
    setBody("");
    setImage(null);
    setRef(null);
    setAsk(false);
    stopTyping();
    onSent();
    textInput.current?.focus();
  }

  return (
    <div className="border-t bg-card/95 px-2 pt-2 pb-[max(env(safe-area-inset-bottom),0.5rem)] backdrop-blur">
      {(preview || ref) && (
        <div className="mb-2 flex flex-wrap items-center gap-2 px-1">
          {preview && (
            <div className="relative size-16 overflow-hidden rounded-lg border bg-muted">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={preview} alt="" className="size-full object-cover" />
              <button
                type="button"
                aria-label={t("common.delete")}
                className="absolute end-0.5 top-0.5 rounded-full bg-black/70 p-0.5 text-white"
                onClick={() => setImage(null)}
              >
                <X className="size-3" />
              </button>
            </div>
          )}
          {ref && (
            <span className="flex max-w-56 items-center gap-1.5 rounded-full bg-primary/10 py-1 ps-2.5 pe-1 text-sm text-primary">
              {ref.kind === "grocery" ? <ShoppingCart className="size-3.5" /> : <ListTodo className="size-3.5" />}
              <span dir="auto" className="truncate">
                {ref.label}
              </span>
              <button type="button" aria-label={t("common.delete")} className="rounded-full p-0.5" onClick={() => setRef(null)}>
                <X className="size-3.5" />
              </button>
            </span>
          )}
          <button
            type="button"
            aria-pressed={ask}
            onClick={() => {
              haptic();
              setAsk((a) => !a);
            }}
            className={cn(
              "flex items-center gap-1.5 rounded-full border px-3 py-1 text-sm transition-colors",
              ask ? "border-green-600 bg-green-600 text-white" : "text-muted-foreground",
            )}
          >
            <ThumbsUp className="size-3.5" /> {t("chat.askOk")}
          </button>
        </div>
      )}
      <form
        className="flex items-end gap-1"
        onSubmit={(e) => {
          e.preventDefault();
          submit();
        }}
      >
        <input
          ref={fileInput}
          type="file"
          accept="image/*"
          hidden
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) setImage(f);
            e.target.value = "";
          }}
        />
        <Button type="button" variant="ghost" size="icon-lg" aria-label={t("chat.addPhoto")} onClick={() => fileInput.current?.click()}>
          <ImagePlus className="size-5" />
        </Button>
        <Button type="button" variant="ghost" size="icon-lg" aria-label={t("chat.mention")} onClick={() => setPicking(true)}>
          <AtSign className="size-5" />
        </Button>
        <Button
          type="button"
          variant="ghost"
          size="icon-lg"
          aria-label={t("chat.stickers")}
          aria-pressed={stickers}
          className={cn(stickers && "bg-primary/12 text-primary")}
          onClick={() => {
            if (!stickers) textInput.current?.blur();
            setStickers((v) => !v);
          }}
        >
          <Sticker className="size-5" />
        </Button>
        <textarea
          ref={textInput}
          rows={1}
          value={body}
          enterKeyHint="send"
          placeholder={t("chat.placeholder")}
          onChange={(e) => onChange(e.target.value)}
          onFocus={() => setStickers(false)}
          onBlur={stopTyping}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
              e.preventDefault();
              submit();
            }
          }}
          className="field-sizing-content max-h-32 min-h-10 flex-1 resize-none rounded-2xl border border-input bg-background px-3.5 py-2 text-base outline-none placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50"
        />
        <Button type="submit" size="icon-lg" className="rounded-full" disabled={!canSend} aria-label={t("chat.send")}>
          <SendHorizontal className="size-5 rtl:rotate-180" />
        </Button>
      </form>
      {stickers && (
        <StickerPanel
          onSend={(sticker) => {
            send({ body: "", image: null, ref: null, needsApproval: false, sticker });
            onSent();
          }}
        />
      )}
      <MentionPicker
        open={picking}
        onClose={() => setPicking(false)}
        onPick={(r) => {
          setRef(r);
          setPicking(false);
          textInput.current?.focus();
        }}
      />
    </div>
  );
}

// ---------------------------------------------------------------- page

function dayLabel(iso: string, locale: string, t: (k: string) => string) {
  const d = new Date(iso);
  const key = (x: Date) => x.toDateString();
  const today = new Date();
  const yesterday = new Date(Date.now() - 86_400_000);
  if (key(d) === key(today)) return t("chat.today");
  if (key(d) === key(yesterday)) return t("chat.yesterday");
  return formatters(locale === "ar" ? "ar" : "en").dayDate(d);
}

export default function ChatPage() {
  const { t } = useTranslation();
  const locale = useAppStore((s) => s.locale);
  const userId = useUserId();
  const messages = useChatMessages();
  const reads = useChatReads();
  const members = useMembers();
  const markRead = useMarkChatRead();
  const del = useDeleteChatMessage();
  const { retry, discard } = useSendChat();
  const setInChat = useChatLive((s) => s.setInChat);
  const vp = useVisualViewport();
  const scroller = useRef<HTMLDivElement>(null);
  const [viewer, setViewer] = useState<string | null>(null);
  const [actionsFor, setActionsFor] = useState<ChatMessage | null>(null);

  const names = useMemo(() => new Map((members.data ?? []).map((m) => [m.user_id, m.display_name])), [members.data]);
  const [hidden, setHidden] = useState(hiddenChatIds);
  const list = useMemo(() => (messages.data ?? []).filter((m) => !hidden.has(m.id)), [messages.data, hidden]);
  const edit = useEditChatMessage();
  const houseStickers = useHouseStickers();
  const addStickers = useAddStickers();
  const keepSticker = useKeepSticker();
  const inPack = useMemo(() => new Set((houseStickers.data ?? []).map((s) => s.image_path)), [houseStickers.data]);
  const [editing, setEditing] = useState<{ id: string; body: string; needsText: boolean } | null>(null);
  const latest = [...list].reverse().find((m) => !m.status)?.created_at;

  // The newest time any other member has read up to.
  const othersRead = useMemo(
    () =>
      (reads.data ?? [])
        .filter((r) => r.user_id !== userId)
        .reduce<string | null>((max, r) => (!max || r.last_read_at > max ? r.last_read_at : max), null),
    [reads.data, userId],
  );
  const lastMineId = [...list].reverse().find((m) => m.sender === userId)?.id;

  // This screen is open: tell the others and keep the read position current.
  useEffect(() => {
    const sync = () => setInChat(document.visibilityState === "visible");
    sync();
    document.addEventListener("visibilitychange", sync);
    return () => {
      document.removeEventListener("visibilitychange", sync);
      setInChat(false);
    };
  }, [setInChat]);

  useEffect(() => {
    const mark = () => document.visibilityState === "visible" && markRead(latest);
    mark();
    document.addEventListener("visibilitychange", mark);
    return () => document.removeEventListener("visibilitychange", mark);
  }, [latest, markRead]);

  // The list is laid out bottom-up (flex-col-reverse), so the browser keeps the newest
  // message in view as messages and photos load; scrollTop 0 is the bottom.
  const scrollToBottom = () => {
    requestAnimationFrame(() => scroller.current?.scrollTo({ top: 0, behavior: "smooth" }));
  };

  return (
    <div
      className="fixed inset-x-0 top-0 z-30 mx-auto flex max-w-2xl flex-col bg-background/80"
      style={{ height: vp ? `${vp.height}px` : "100dvh", transform: vp?.top ? `translateY(${vp.top}px)` : undefined }}
    >
      <ChatHeader />
      <div
        ref={scroller}
        className="flex flex-1 flex-col-reverse overflow-y-auto overscroll-contain px-3 py-3"
      >
        <div className="flex-1">
        {messages.isPending ? (
          <LoadingState rows={4} />
        ) : messages.isError ? (
          <ErrorState error={messages.error} onRetry={() => messages.refetch()} />
        ) : !list.length ? (
          <div className="flex h-full flex-col items-center justify-center gap-3 px-6 text-center">
            <span className="rounded-full bg-primary/12 p-4 text-primary">
              <MessageCircle className="size-8" />
            </span>
            <p className="font-medium">{t("chat.emptyTitle")}</p>
            <p className="text-sm text-muted-foreground">{t("chat.emptyBody")}</p>
          </div>
        ) : (
          <div className="grid gap-2">
            <p className="justify-self-center px-4 text-center text-xs text-muted-foreground">{t("chat.holdHint")}</p>
            {list.map((m, i) => {
              const prev = list[i - 1];
              const showDay = !prev || new Date(prev.created_at).toDateString() !== new Date(m.created_at).toDateString();
              const mine = m.sender === userId;
              const showName = !mine && members.data && members.data.length > 2 && (showDay || prev?.sender !== m.sender);
              return (
                <div key={m.id} className="grid gap-1">
                  {showDay && (
                    <p className="my-2 justify-self-center rounded-full bg-muted px-3 py-0.5 text-xs text-muted-foreground">
                      {dayLabel(m.created_at, locale, t)}
                    </p>
                  )}
                  {showName && (
                    <p dir="auto" className="px-2 text-xs text-muted-foreground">
                      {(m.sender && names.get(m.sender)) || ""}
                    </p>
                  )}
                  <Bubble
                    msg={m}
                    mine={mine}
                    seen={!!othersRead && !m.status && othersRead >= m.created_at}
                    showSeen={m.id === lastMineId}
                    names={names}
                    onOpenImage={setViewer}
                    onActions={() => !m.status && setActionsFor(m)}
                    onRetry={() => retry(m.id)}
                    onDiscard={() => discard(m.id)}
                  />
                </div>
              );
            })}
          </div>
        )}
        </div>
      </div>
      <Composer onSent={scrollToBottom} />

      <Dialog open={!!viewer} onOpenChange={(o) => !o && setViewer(null)}>
        <DialogContent className="max-w-[calc(100vw-1rem)] border-0 bg-black p-0 sm:max-w-2xl">
          <DialogTitle className="sr-only">{t("chat.photo")}</DialogTitle>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          {viewer && <img src={viewer} alt="" className="max-h-[85dvh] w-full rounded-lg object-contain" />}
        </DialogContent>
      </Dialog>

      <Dialog open={!!actionsFor} onOpenChange={(o) => !o && setActionsFor(null)}>
        <DialogContent className="max-w-xs">
          <DialogHeader>
            <DialogTitle>{t("chat.messageActions")}</DialogTitle>
          </DialogHeader>
          <div className="grid gap-2">
            {actionsFor?.body && (
              <Button
                variant="secondary"
                onClick={() => {
                  void navigator.clipboard?.writeText(actionsFor.body ?? "");
                  toast.success(t("chat.copied"));
                  setActionsFor(null);
                }}
              >
                <Copy /> {t("chat.copy")}
              </Button>
            )}
            {actionsFor?.image_path && !actionsFor.deleted_at && (
              <Button
                variant="secondary"
                disabled={addStickers.isPending}
                onClick={async () => {
                  const path = actionsFor.image_path!;
                  setActionsFor(null);
                  const { data, error } = await db().storage.from(RECEIPTS_BUCKET).download(path);
                  if (error || !data) return toast.error(error ?? new Error("download failed"));
                  addStickers.mutate([new File([data], path.split("/").pop() ?? "photo.jpg", { type: data.type })], {
                    onSuccess: ({ added }) => (added ? toast.success(t("stickers.saved")) : toast.error(t("stickers.notImages"))),
                    onError: (e) => toast.error(e),
                  });
                }}
              >
                <Sticker /> {t("stickers.saveAsSticker")}
              </Button>
            )}
            {actionsFor?.sticker && !actionsFor.deleted_at && !isBuiltin(actionsFor.sticker) && !inPack.has(actionsFor.sticker) && (
              <Button
                variant="secondary"
                onClick={() => {
                  const path = actionsFor.sticker!;
                  setActionsFor(null);
                  keepSticker.mutate(path, { onSuccess: () => toast.success(t("stickers.saved")), onError: (e) => toast.error(e) });
                }}
              >
                <Sticker /> {t("stickers.addToMine")}
              </Button>
            )}
            {actionsFor?.sender === userId && !actionsFor.deleted_at && !actionsFor.sticker && !actionsFor.call_status && (
              <Button
                variant="secondary"
                onClick={() => {
                  const m = actionsFor;
                  setActionsFor(null);
                  setEditing({
                    id: m.id,
                    body: m.body ?? "",
                    needsText: !m.image_path && !m.grocery_id && !m.todo_id,
                  });
                }}
              >
                <Pencil /> {t("chat.edit")}
              </Button>
            )}
            <Button
              variant="secondary"
              onClick={() => {
                const m = actionsFor;
                setActionsFor(null);
                if (!m) return;
                hideChatMessage(m.id);
                setHidden(hiddenChatIds());
              }}
            >
              <EyeOff /> {t("chat.deleteForMe")}
            </Button>
            {actionsFor?.sender === userId && !actionsFor.deleted_at && !actionsFor.call_status && (
              <Button
                variant="destructive"
                onClick={() => {
                  const m = actionsFor;
                  setActionsFor(null);
                  if (m && confirm(t("chat.confirmUnsend"))) del.mutate(m, { onError: (e) => toast.error(e) });
                }}
              >
                <Trash2 /> {t("chat.unsend")}
              </Button>
            )}
          </div>
        </DialogContent>
      </Dialog>

      <Dialog open={!!editing} onOpenChange={(o) => !o && setEditing(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t("chat.editTitle")}</DialogTitle>
          </DialogHeader>
          <form
            className="grid gap-3"
            onSubmit={(e) => {
              e.preventDefault();
              if (!editing || (editing.needsText && !editing.body.trim())) return;
              edit.mutate({ id: editing.id, body: editing.body }, { onError: (err) => toast.error(err) });
              setEditing(null);
            }}
          >
            <Textarea
              autoFocus
              rows={3}
              maxLength={4000}
              placeholder={t("chat.placeholder")}
              value={editing?.body ?? ""}
              onChange={(e) => setEditing((x) => (x ? { ...x, body: e.target.value } : x))}
            />
            <div className="flex justify-end gap-2">
              <Button type="button" variant="ghost" onClick={() => setEditing(null)}>
                {t("common.cancel")}
              </Button>
              <Button type="submit" disabled={!!editing?.needsText && !editing.body.trim()}>
                {t("common.save")}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
