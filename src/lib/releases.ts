/**
 * What's new in each app version, newest first. When a version that is listed here goes
 * live, everyone gets one notification with its text (see src/lib/push/release.ts).
 * The version is the one in package.json; releases.test.ts checks that they match.
 */
export interface Release {
  version: string;
  ar: string;
  en: string;
}

export const RELEASES: Release[] = [
  {
    version: "1.6.0",
    ar: "مقارنة الأسعار: ابحث عن أي منتج، حتى لو ما كان في قائمتك، وشوف أرخص سعر بين المتاجر. وأضفنا نينجا، مع روابط سريعة للبحث في أمازون ونون.",
    en: "Compare prices: search for anything, even if it isn't on your list, and see the cheapest price across stores. Ninja is added too, with quick links to search Amazon and noon.",
  },
  {
    version: "1.5.0",
    ar: "حدد يوم الراتب ليبدأ منه شهر المصاريف في الميزانيات والتقرير والتقويم. تجده في تقويم المصاريف أو الإعدادات.",
    en: "Set your salary day, and your spending month starts from it in budgets, the report and the calendar. Find it in the Money calendar or Settings.",
  },
  {
    version: "1.4.0",
    ar: "تقويم المصاريف: شاهد فواتيرك واشتراكاتك ومصروف كل يوم في شهر واحد، وأضف نتفليكس وشاهد وغيرهما بضغطة.",
    en: "Money calendar: see your bills, subscriptions and each day's spending on one month, and add Netflix, Shahid and others in a tap.",
  },
  {
    version: "1.3.0",
    ar: "دليل التطبيق: جولة خطوة بخطوة تشرح لك كل شيء، مع خطوات إضافة التطبيق للشاشة الرئيسية حسب جوالك. افتحه من المزيد ← دليل التطبيق.",
    en: "App guide: a step-by-step tour of everything the app does, plus how to add it to your Home Screen on your phone. Open it from More → App guide.",
  },
  {
    version: "1.2.0",
    ar: "مكالمات التنبيه: اضغط زر الهاتف في الدردشة ليرن جوال الطرف الآخر حتى يرد.",
    en: "Attention calls: tap the phone button in the chat to ring the other person until they answer.",
  },
  {
    version: "1.1.0",
    ar: "صار التطبيق يرسل لك إشعاراً مع كل إصدار جديد، وفيه أهم التغييرات.",
    en: "The app now sends you a notification for each new version, with what changed.",
  },
];

export function findRelease(version: string | undefined): Release | undefined {
  return RELEASES.find((r) => r.version === version);
}
