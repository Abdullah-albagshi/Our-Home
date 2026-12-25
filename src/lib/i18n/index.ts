import i18n from "i18next";
import { initReactI18next } from "react-i18next";
import ar from "./ar.json";
import en from "./en.json";
import { formatDMY } from "@/lib/dates";

export type AppLocale = "en" | "ar";
export const LOCALES: AppLocale[] = ["en", "ar"];
export const LOCALE_STORAGE_KEY = "locale";

export function deviceLocale(): AppLocale {
  if (typeof navigator === "undefined") return "ar";
  return navigator.language?.toLowerCase().startsWith("ar") ? "ar" : "en";
}

/** Sets <html lang/dir> so Tailwind's logical utilities (ms-, pe-, start-…) flip for Arabic. */
export function applyDir(locale: AppLocale) {
  if (typeof document === "undefined") return;
  document.documentElement.lang = locale;
  document.documentElement.dir = locale === "ar" ? "rtl" : "ltr";
}

// Initialised synchronously with Arabic so the server render and first client render match;
// the saved/device locale is applied right after mount (see Providers).
if (!i18n.isInitialized) {
  void i18n.use(initReactI18next).init({
    resources: { en: { translation: en }, ar: { translation: ar } },
    lng: "ar",
    fallbackLng: "en",
    interpolation: { escapeValue: false },
  });
}

export async function setAppLocale(locale: AppLocale) {
  await i18n.changeLanguage(locale);
  applyDir(locale);
  localStorage.setItem(LOCALE_STORAGE_KEY, locale);
}

export function savedLocale(): AppLocale {
  const saved = typeof localStorage !== "undefined" ? localStorage.getItem(LOCALE_STORAGE_KEY) : null;
  return saved === "ar" || saved === "en" ? saved : deviceLocale();
}

/** Official Saudi riyal sign. Rendered with the bundled Riyal font until devices ship it. */
export const RIYAL = "\u20C1";

/** Locale-aware formatting. Latin digits in both languages keep prices easy to compare. */
export function formatters(locale: AppLocale) {
  const tag = locale === "ar" ? "ar-SA-u-nu-latn-ca-gregory" : "en-SA";
  const clock = new Intl.DateTimeFormat(tag, { hour: "numeric", minute: "2-digit" });
  return {
    money: (n: number, currency = "SAR") => {
      if (currency !== "SAR") {
        return new Intl.NumberFormat(tag, { style: "currency", currency, maximumFractionDigits: 2 }).format(n);
      }
      // Official Saudi riyal sign (U+20C1), drawn by the bundled Riyal font (see globals.css).
      // Arabic puts it after the amount, English before, like other currency signs.
      const amount = new Intl.NumberFormat(tag, { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(n);
      return locale === "ar" ? `${amount}\u00A0${RIYAL}` : `${RIYAL}\u00A0${amount}`;
    },
    /** dd/mm/yyyy in both languages. */
    date: (value: string | Date) => formatDMY(value),
    /** "Sunday, 20/12/2026" (Arabic: "الأحد، 20/12/2026"), for day headings. */
    dayDate: (value: string | Date) => {
      const d = typeof value === "string" ? new Date(/^\d{4}-\d{2}-\d{2}$/.test(value) ? value + "T00:00:00" : value) : value;
      const weekday = new Intl.DateTimeFormat(tag, { weekday: "long" }).format(d);
      return `${weekday}${locale === "ar" ? "، " : ", "}${formatDMY(d)}`;
    },
    /** When something was added: "Today, 8:05 PM", "Yesterday, 8:05 PM" or "19/12/2026, 8:05 PM". */
    when: (value: string | Date) => {
      const d = new Date(value);
      const time = clock.format(d);
      const t = i18n.getFixedT(locale);
      const day = formatDMY(d);
      const now = new Date();
      const yesterday = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1);
      if (day === formatDMY(now)) return t("when.today", { time });
      if (day === formatDMY(yesterday)) return t("when.yesterday", { time });
      return t("when.on", { date: day, time });
    },
  };
}

export default i18n;
