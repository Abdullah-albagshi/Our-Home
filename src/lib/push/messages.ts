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
}

const list = (items: string[], locale: PushLocale) => {
  const shown = items.slice(0, 4);
  const more = items.length - shown.length;
  const joined = shown.join(locale === "ar" ? "، " : ", ");
  if (more <= 0) return joined;
  return locale === "ar" ? `${joined} و${more} أخرى` : `${joined} and ${more} more`;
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
  warrantyEnding: (l: PushLocale, product: string, days: number): PushPayload => ({
    title: l === "ar" ? "🛡️ ضمان قارب على الانتهاء" : "🛡️ Warranty ending soon",
    body:
      l === "ar"
        ? days === 0
          ? `ضمان ${product} ينتهي اليوم`
          : days === 1
            ? `ضمان ${product} ينتهي غداً`
            : `ضمان ${product} ينتهي بعد ${days} يوماً`
        : days === 0
          ? `${product}'s warranty ends today`
          : days === 1
            ? `${product}'s warranty ends tomorrow`
            : `${product}'s warranty ends in ${days} days`,
    url: "/warranties",
  }),
  billDue: (l: PushLocale, name: string, days: number, amount: string | null): PushPayload => ({
    title: l === "ar" ? "🧾 فاتورة مستحقة" : "🧾 Bill due",
    body:
      (l === "ar"
        ? days === 0
          ? `${name} مستحقة اليوم`
          : `${name} مستحقة بعد ${days} أيام`
        : days === 0
          ? `${name} is due today`
          : `${name} is due in ${days} days`) + (amount ? ` · ${amount}` : ""),
    url: "/bills",
  }),
  documentExpiring: (l: PushLocale, title: string, holder: string | null, days: number): PushPayload => {
    const name = holder ? `${title} (${holder})` : title;
    return {
      title: l === "ar" ? "🪪 مستند يحتاج تجديد" : "🪪 Document to renew",
      body:
        l === "ar"
          ? days === 0
            ? `${name} ينتهي اليوم`
            : days === 1
              ? `${name} ينتهي غداً`
              : `${name} ينتهي بعد ${days} يوماً`
          : days === 0
            ? `${name} expires today`
            : days === 1
              ? `${name} expires tomorrow`
              : `${name} expires in ${days} days`,
      url: "/documents",
    };
  },
  maintenanceDue: (l: PushLocale, titles: string[]): PushPayload => ({
    title: l === "ar" ? "🔧 صيانة اليوم" : "🔧 Home upkeep due",
    body: list(titles, l),
    url: "/maintenance",
    tag: "maintenance-due",
  }),
  pantryExpiring: (l: PushLocale, names: string[], today: boolean): PushPayload => ({
    title:
      l === "ar"
        ? today
          ? "🥛 أصناف تنتهي اليوم"
          : "🥛 أصناف تنتهي قريباً"
        : today
          ? "🥛 Use these today"
          : "🥛 Use these soon",
    body: l === "ar" ? `${list(names, l)} ${today ? "تنتهي صلاحيتها اليوم" : "تنتهي خلال يومين"}` : `${list(names, l)} ${today ? "expire today" : "expire in 2 days"}`,
    url: "/pantry",
    tag: "pantry-expiring",
  }),
  chatMessage: (
    l: PushLocale,
    who: string,
    m: { body: string | null; hasImage: boolean; refLabel: string | null; needsApproval: boolean },
  ): PushPayload => {
    const parts: string[] = [];
    if (m.needsApproval) parts.push(l === "ar" ? "يسأل: مناسب؟" : "asks: is this OK?");
    if (m.body) parts.push(m.body.slice(0, 160));
    else if (m.hasImage) parts.push(l === "ar" ? "📷 صورة" : "📷 Photo");
    if (m.refLabel) parts.push(`🔗 ${m.refLabel}`);
    return { title: `💬 ${who}`, body: parts.join(" · "), url: "/chat", tag: "chat" };
  },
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
  test: (l: PushLocale): PushPayload => ({
    title: l === "ar" ? "🔔 الإشعارات تعمل" : "🔔 Notifications are on",
    body: l === "ar" ? "هذا إشعار تجريبي من بيتنا." : "This is a test notification from Our Home.",
    url: "/settings",
    tag: "test",
  }),
};
