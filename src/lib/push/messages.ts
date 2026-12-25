/** Notification texts, in the language each device chose (Arabic default). */

export type PushLocale = "ar" | "en";

export interface PushPayload {
  title: string;
  body: string;
  /** Page to open when the notification is tapped. */
  url: string;
  /** Notifications with the same tag replace each other instead of piling up. */
  tag?: string;
  /** Number for the Home Screen app icon (the service worker sets it). */
  badge?: number;
  /** Attention call: the service worker keeps one notification per call. */
  callId?: string;
  /** Vibration for phones that let web apps choose it (Android). */
  vibrate?: number[];
  /** Drop the service worker's saved pages, so the next open loads the new version. */
  fresh?: boolean;
}

/** What a chat message says, without its files. */
export interface ChatText {
  body: string | null;
  hasImage: boolean;
  hasSticker?: boolean;
  refLabel: string | null;
  needsApproval: boolean;
}

const chatText = (l: PushLocale, m: ChatText) => {
  const parts: string[] = [];
  if (m.needsApproval) parts.push(l === "ar" ? "يسأل: مناسب؟" : "asks: is this OK?");
  if (m.body) parts.push(m.body.slice(0, 160));
  else if (m.hasImage) parts.push(l === "ar" ? "📷 صورة" : "📷 Photo");
  else if (m.hasSticker) parts.push(l === "ar" ? "💟 ملصق" : "💟 Sticker");
  if (m.refLabel) parts.push(`🔗 ${m.refLabel}`);
  return parts.join(" · ");
};

const list = (items: string[], locale: PushLocale) => {
  const shown = items.slice(0, 4);
  const more = items.length - shown.length;
  const joined = shown.join(locale === "ar" ? "، " : ", ");
  if (more <= 0) return joined;
  return locale === "ar" ? `${joined} و${more} أخرى` : `${joined} and ${more} more`;
};

/** "today", "tomorrow", "in 3 days" (Arabic counts take their proper form). */
export const inDays = (l: PushLocale, days: number) => {
  if (l === "en") return days === 0 ? "today" : days === 1 ? "tomorrow" : `in ${days} days`;
  if (days === 0) return "اليوم";
  if (days === 1) return "غداً";
  if (days === 2) return "بعد يومين";
  return days <= 10 ? `بعد ${days} أيام` : `بعد ${days} يوماً`;
};

export const messages = {
  groceryAdded: (l: PushLocale, who: string, names: string[]): PushPayload => ({
    title: l === "ar" ? `🛒 ${who} أضاف للمقاضي` : `🛒 ${who} added to groceries`,
    body: list(names, l),
    url: "/groceries",
    tag: "groceries",
  }),
  shoppingStarted: (l: PushLocale, who: string): PushPayload => ({
    title: l === "ar" ? `🛒 ${who} يتسوق الحين` : `🛒 ${who} is shopping now`,
    body: l === "ar" ? "تبي شي؟ أضفه للقائمة الحين ويشوفه مباشرة." : "Need anything? Add it to the list now and it shows up right away.",
    url: "/groceries",
    tag: "shopping",
  }),
  todoAssigned: (l: PushLocale, who: string, title: string, forAnyone: boolean): PushPayload => ({
    title:
      l === "ar"
        ? forAnyone
          ? `📝 مهمة جديدة من ${who}`
          : `📝 ${who} أسند لك مهمة`
        : forAnyone
          ? `📝 New to-do from ${who}`
          : `📝 ${who} gave you a to-do`,
    body: title,
    url: "/todos",
  }),
  todoDone: (l: PushLocale, who: string, title: string): PushPayload => ({
    title: l === "ar" ? `✅ ${who} أنجز مهمة` : `✅ ${who} finished a to-do`,
    body: title,
    url: "/todos",
  }),
  todoDue: (l: PushLocale, titles: string[], overdue: boolean): PushPayload => ({
    title:
      l === "ar"
        ? overdue
          ? "⏰ مهام متأخرة"
          : "⏰ مهام اليوم"
        : overdue
          ? "⏰ Overdue to-dos"
          : "⏰ To-dos due today",
    body: list(titles, l),
    url: "/todos",
    tag: "todos-due",
  }),
  todoUpcoming: (l: PushLocale, items: { title: string; days: number }[]): PushPayload => ({
    title: l === "ar" ? "📅 مهام قادمة" : "📅 To-dos coming up",
    body: list(
      items.map((t) => `${t.title} (${inDays(l, t.days)})`),
      l,
    ),
    url: "/todos",
    tag: "todos-upcoming",
  }),
  warrantyEnding: (l: PushLocale, product: string, days: number): PushPayload => ({
    title: l === "ar" ? "🛡️ ضمان قارب على الانتهاء" : "🛡️ Warranty ending soon",
    body: l === "ar" ? `ضمان ${product} ينتهي ${inDays(l, days)}` : `${product}'s warranty ends ${inDays(l, days)}`,
    url: "/warranties",
  }),
  billDue: (l: PushLocale, name: string, days: number, amount: string | null): PushPayload => ({
    title: l === "ar" ? "🧾 فاتورة مستحقة" : "🧾 Bill due",
    body: (l === "ar" ? `${name} مستحقة ${inDays(l, days)}` : `${name} is due ${inDays(l, days)}`) + (amount ? ` · ${amount}` : ""),
    url: "/bills",
  }),
  documentExpiring: (l: PushLocale, title: string, holder: string | null, days: number): PushPayload => {
    const name = holder ? `${title} (${holder})` : title;
    return {
      title: l === "ar" ? "🪪 مستند يحتاج تجديد" : "🪪 Document to renew",
      body: l === "ar" ? `${name} ينتهي ${inDays(l, days)}` : `${name} expires ${inDays(l, days)}`,
      url: "/documents",
    };
  },
  maintenanceDue: (l: PushLocale, titles: string[]): PushPayload => ({
    title: l === "ar" ? "🔧 صيانة اليوم" : "🔧 Home upkeep due",
    body: list(titles, l),
    url: "/maintenance",
    tag: "maintenance-due",
  }),
  maintenanceSoon: (l: PushLocale, title: string, days: number): PushPayload => ({
    title: l === "ar" ? "🔧 صيانة قادمة" : "🔧 Home upkeep coming up",
    body: l === "ar" ? `${title} ${inDays(l, days)}` : `${title} is due ${inDays(l, days)}`,
    url: "/maintenance",
  }),
  pantryExpiring: (l: PushLocale, names: string[], days: number): PushPayload => ({
    title:
      l === "ar"
        ? days === 0
          ? "🥛 أصناف تنتهي اليوم"
          : "🥛 أصناف تنتهي قريباً"
        : days === 0
          ? "🥛 Use these today"
          : "🥛 Use these soon",
    body: l === "ar" ? `${list(names, l)} تنتهي صلاحيتها ${inDays(l, days)}` : `${list(names, l)} expire ${inDays(l, days)}`,
    url: "/pantry",
    tag: `pantry-expiring-${days}`,
  }),
  chatMessage: (l: PushLocale, who: string, m: ChatText): PushPayload => ({
    title: `💬 ${who}`,
    body: chatText(l, m),
    url: "/chat",
    tag: "chat",
  }),
  /** Sent again and again while a call rings. No tag: each one has to alert. */
  chatCall: (l: PushLocale, who: string, callId: string, about: ChatText | null): PushPayload => ({
    title: l === "ar" ? `📞 ${who} يتصل بك` : `📞 ${who} is calling you`,
    body: (about && chatText(l, about)) || (l === "ar" ? "اضغط للرد في الدردشة" : "Tap to answer in the chat"),
    url: `/chat?call=${callId}`,
    callId,
    vibrate: [500, 200, 500, 200, 500],
  }),
  chatCallMissed: (l: PushLocale, who: string, callId: string, about: ChatText | null): PushPayload => ({
    title: l === "ar" ? `📵 مكالمة فائتة من ${who}` : `📵 Missed call from ${who}`,
    body: (about && chatText(l, about)) || (l === "ar" ? "افتح الدردشة" : "Open the chat"),
    url: "/chat",
    callId,
  }),
  /** The one line kept in the notifications center. */
  chatCalled: (l: PushLocale, who: string, about: ChatText | null): PushPayload => ({
    title: l === "ar" ? `📞 مكالمة من ${who}` : `📞 Call from ${who}`,
    body: about ? chatText(l, about) : "",
    url: "/chat",
  }),
  chatApproval: (l: PushLocale, who: string, approved: boolean, about: string | null): PushPayload => ({
    title:
      l === "ar"
        ? approved
          ? `✅ ${who} وافق`
          : `❌ ${who} ما وافق`
        : approved
          ? `✅ ${who} said it's OK`
          : `❌ ${who} said not this one`,
    body: about ? about.slice(0, 160) : l === "ar" ? "على الصورة اللي أرسلتها" : "On the photo you sent",
    url: "/chat",
    tag: "chat",
  }),
  newVersion: (l: PushLocale, version: string, notes: string): PushPayload => ({
    title: l === "ar" ? `✨ إصدار جديد ${version}` : `✨ New version ${version}`,
    body: notes,
    url: "/notifications",
    tag: "app-update",
    fresh: true,
  }),
  test: (l: PushLocale): PushPayload => ({
    title: l === "ar" ? "🔔 الإشعارات تعمل" : "🔔 Notifications are on",
    body: l === "ar" ? "هذا إشعار اختبار من بيتنا." : "This is a test notification from Our Home.",
    url: "/settings",
    tag: "test",
  }),
};
