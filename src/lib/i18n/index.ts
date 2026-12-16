import i18n from "i18next";
import { initReactI18next } from "react-i18next";
import ar from "./ar.json";
import en from "./en.json";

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

/** Locale-aware formatting. Latin digits in both languages keep prices easy to compare. */
export function formatters(locale: AppLocale) {
  const tag = locale === "ar" ? "ar-SA-u-nu-latn-ca-gregory" : "en-SA";
  return {
    money: (n: number, currency = "SAR") =>
      new Intl.NumberFormat(tag, { style: "currency", currency, maximumFractionDigits: 2 }).format(n),
    date: (iso: string) =>
      new Intl.DateTimeFormat(tag, { dateStyle: "medium" }).format(new Date(iso + "T00:00:00")),
  };
}

export default i18n;
