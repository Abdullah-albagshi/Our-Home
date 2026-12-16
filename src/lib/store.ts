import { create } from "zustand";
import { savedLocale, setAppLocale, type AppLocale } from "./i18n";
import { applyTheme, savedTheme, THEME_STORAGE_KEY, type ThemeId } from "./themes";

interface AppState {
  locale: AppLocale;
  theme: ThemeId;
  setTheme: (t: ThemeId) => void;
  hydrate: () => void;
  setLocale: (l: AppLocale) => Promise<void>;
}

export const useAppStore = create<AppState>((set) => ({
  locale: "ar",
  theme: "warm",
  setTheme: (theme) => {
    applyTheme(theme);
    localStorage.setItem(THEME_STORAGE_KEY, theme);
    set({ theme });
  },
  hydrate: () => {
    const locale = savedLocale();
    void setAppLocale(locale);
    const theme = savedTheme();
    applyTheme(theme);
    set({ locale, theme });
  },
  setLocale: async (locale) => {
    await setAppLocale(locale);
    set({ locale });
  },
}));
