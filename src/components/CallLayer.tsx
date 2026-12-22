"use client";

import { Clock, MessageCircle, PhoneOff } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { toast as sonner } from "sonner";
import { Avatar } from "@/components/Avatar";
import { useUserId } from "@/lib/auth";
import { closeCallNotifications, useEndCall } from "@/lib/calls";
import { useChatMessages } from "@/lib/chat";
import { callSubject, isRinging, RING_MS } from "@/lib/chat-types";
import { useMembers } from "@/lib/queries";
import { armRingtone, startRing } from "@/lib/ringtone";
import { haptic, toast } from "@/lib/toast";

/** The call a tapped "calling you" notification points at (/chat?call=<id>). */
const callFromUrl = () => (typeof window === "undefined" ? null : new URLSearchParams(window.location.search).get("call"));

/**
 * Full-screen attention call, over any page: "Sara is calling you" on the phone being
 * called, "Calling Sara…" on the caller's. Mounted once in AppShell.
 */
export function CallLayer() {
  const { t } = useTranslation();
  const router = useRouter();
  const userId = useUserId();
  const members = useMembers();
  const messages = useChatMessages().data;
  const { mutate: endCall } = useEndCall();
  const [ringingId, setRingingId] = useState<string | null>(null);
  // Opening the notification is an answer, so that call never shows as ringing here.
  const [handled, setHandled] = useState<string | null>(callFromUrl);
  // My own call, until its outcome has been shown.
  const watching = useRef<string | null>(null);

  useEffect(armRingtone, []);

  useEffect(() => {
    const id = callFromUrl();
    if (!id) return;
    window.history.replaceState(window.history.state, "", window.location.pathname);
    void closeCallNotifications();
    endCall({ id, result: "answered" });
  }, [endCall]);

  // The newest call still marked as ringing; timers then decide if it really is.
  const candidate = useMemo(
    () => messages?.findLast((m) => m.call_status === "ringing" && !m.deleted_at && m.id !== handled),
    [messages, handled],
  );
  const candidateId = candidate?.id;
  const startedAt = candidate?.created_at;
  const outgoing = !!candidate && candidate.sender === userId;

  useEffect(() => {
    if (!candidateId || !startedAt) return;
    const check = () => setRingingId(isRinging("ringing", startedAt, Date.now()) ? candidateId : null);
    const left = Date.parse(startedAt) + RING_MS - Date.now();
    const first = setTimeout(check, 0);
    const last = setTimeout(
      () => {
        check();
        // Nobody answered. The reply also tells us if they did and the update never reached this phone.
        if (outgoing) endCall({ id: candidateId, result: "missed" });
      },
      Math.max(0, left) + 50,
    );
    document.addEventListener("visibilitychange", check);
    return () => {
      clearTimeout(first);
      clearTimeout(last);
      document.removeEventListener("visibilitychange", check);
    };
  }, [candidateId, startedAt, outgoing, endCall]);

  const call = candidate && ringingId === candidate.id ? candidate : null;
  const callId = call?.id;

  useEffect(() => {
    if (!callId) return;
    if (outgoing) watching.current = callId;
    return startRing(outgoing ? "outgoing" : "incoming");
  }, [callId, outgoing]);

  const others = (members.data ?? []).filter((m) => m.user_id !== userId);
  const otherName = others.length === 1 ? others[0].display_name : t("call.everyone");

  // Tell the caller how it ended.
  useEffect(() => {
    if (!watching.current) return;
    const mine = messages?.find((m) => m.id === watching.current);
    if (!mine || mine.call_status === "ringing") return;
    watching.current = null;
    if (mine.call_status === "answered") toast.success(t("call.answeredToast", { name: otherName }));
    else if (mine.call_status === "declined") sonner(t("call.laterToast", { name: otherName }), { icon: "🕒" });
    else sonner(t("call.noAnswerToast", { name: otherName }));
  }, [messages, otherName, t]);

  if (!call) return null;

  const end = (result: "answered" | "declined" | "missed") => {
    haptic();
    if (outgoing) watching.current = null;
    setHandled(call.id);
    if (!outgoing) void closeCallNotifications();
    endCall({ id: call.id, result }, { onError: (e) => toast.error(e) });
    if (result === "answered") router.push("/chat");
  };

  const caller = members.data?.find((m) => m.user_id === call.sender);
  const person = outgoing ? (others.length === 1 ? others[0] : undefined) : caller;
  const name = outgoing ? otherName : (caller?.display_name ?? "");
  const subject = callSubject(messages ?? [], call);
  const subjectText =
    subject && (subject.body || (subject.image_path ? t("chat.photo") : subject.sticker ? t("chat.sticker") : subject.ref_label));

  return (
    <div
      role="alertdialog"
      aria-modal="true"
      aria-label={t(outgoing ? "call.calling" : "call.incoming", { name })}
      className="fixed inset-0 z-[60] flex flex-col items-center justify-between bg-background px-6 pt-[calc(env(safe-area-inset-top)+4rem)] pb-[calc(env(safe-area-inset-bottom)+3rem)] text-center"
    >
      <div className="flex w-full max-w-sm flex-col items-center gap-6">
        <span className="relative m-6 flex">
          <span aria-hidden className="absolute inset-0 rounded-full bg-primary/25 motion-safe:animate-ping" />
          <Avatar name={name} path={person?.avatar_path} className="relative size-32 text-4xl ring-4 ring-card" />
        </span>
        <div className="grid justify-items-center gap-1">
          <p dir="auto" className="text-3xl font-semibold">
            {name}
          </p>
          <p className="text-muted-foreground">{t(outgoing ? "call.ringing" : "call.wantsYou")}</p>
        </div>
        {subjectText && (
          <p dir="auto" className="line-clamp-4 max-w-full rounded-2xl border bg-card px-4 py-3 break-words shadow-xs">
            {subjectText}
          </p>
        )}
      </div>
      {outgoing ? (
        <CallButton label={t("call.hangUp")} className="bg-destructive" onClick={() => end("missed")}>
          <PhoneOff className="size-7" />
        </CallButton>
      ) : (
        <div className="flex w-full max-w-xs justify-between">
          <CallButton label={t("call.later")} className="bg-destructive" onClick={() => end("declined")}>
            <Clock className="size-7" />
          </CallButton>
          <CallButton label={t("call.answer")} className="bg-green-600" onClick={() => end("answered")}>
            <MessageCircle className="size-7" />
          </CallButton>
        </div>
      )}
    </div>
  );
}

function CallButton({
  label,
  className,
  onClick,
  children,
}: {
  label: string;
  className: string;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button type="button" onClick={onClick} className="grid w-28 justify-items-center gap-2 text-sm font-medium active:scale-95">
      <span className={`flex size-18 items-center justify-center rounded-full text-white shadow-lg ${className}`}>{children}</span>
      {label}
    </button>
  );
}
