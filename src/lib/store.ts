import { create } from "zustand";
import { savedLocale, setAppLocale, type AppLocale } from "./i18n";

interface AppState {
  locale: AppLocale;
  hydrate: () => void;
  setLocale: (l: AppLocale) => Promise<void>;
}

export const useAppStore = create<AppState>((set) => ({
  locale: "ar",
  hydrate: () => {
    const locale = savedLocale();
    void setAppLocale(locale);
    set({ locale });
  },
  setLocale: async (locale) => {
    await setAppLocale(locale);
    set({ locale });
  },
}));
