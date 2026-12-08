import i18n from "i18next";
import { initReactI18next } from "react-i18next";
import en from "../locales/en.json";
import fr from "../locales/fr.json";

export const locales = ["fr", "en"] as const;
export type Locale = (typeof locales)[number];

export const localeNames: Record<Locale, string> = {
  fr: "Français",
  en: "English",
};

const STORAGE_KEY = "locale";

const initialLocale = (): Locale => {
  let stored: string | null = null;
  try {
    stored = localStorage.getItem(STORAGE_KEY);
  } catch {
    // Storage blocked: fall back on the browser language
  }
  const candidate = stored ?? navigator.language.split("-")[0];
  return locales.includes(candidate as Locale) ? (candidate as Locale) : locales[0];
};

i18n.use(initReactI18next).init({
  resources: {
    fr: { translation: fr },
    en: { translation: en },
  },
  lng: initialLocale(),
  fallbackLng: locales[0],
  supportedLngs: locales,
  interpolation: { escapeValue: false },
});

const applyLocale = (locale: string) => {
  document.documentElement.lang = locale;
  try {
    localStorage.setItem(STORAGE_KEY, locale);
  } catch {
    // Storage blocked: the choice still applies for this visit
  }
};

applyLocale(i18n.language);
i18n.on("languageChanged", applyLocale);

export default i18n;
