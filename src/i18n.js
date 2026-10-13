import i18n from "i18next";
import { initReactI18next } from "react-i18next";
import en from "./locales/en/translation.json";
import vi from "./locales/vi/translation.json";
import zhCN from "./locales/zh-CN/translation.json";

const LANGUAGE_STORAGE_KEY = "app-language";

function getInitialLanguage() {
  try {
    const savedLanguage = window.localStorage.getItem(LANGUAGE_STORAGE_KEY);
    if (savedLanguage === "vn") {
      window.localStorage.setItem(LANGUAGE_STORAGE_KEY, "vi");
      return "vi";
    }
    if (
      savedLanguage === "en" ||
      savedLanguage === "vi" ||
      savedLanguage === "zh-CN"
    ) {
      return savedLanguage;
    }
  } catch (error) {
    console.error("Could not read saved app language:", error);
  }

  const browserLanguage = navigator.language || "";
  if (/^zh(?:-|$)/i.test(browserLanguage)) return "zh-CN";
  if (/^vi(?:-|$)/i.test(browserLanguage)) return "vi";
  return "en";
}

i18n.use(initReactI18next).init({
  resources: {
    en: { translation: en },
    vi: { translation: vi },
    "zh-CN": { translation: zhCN },
  },
  lng: getInitialLanguage(),
  fallbackLng: "en",
  interpolation: { escapeValue: false },
  returnNull: false,
});

i18n.on("languageChanged", (language) => {
  document.documentElement.lang = language;
  try {
    window.localStorage.setItem(
      LANGUAGE_STORAGE_KEY,
      ["en", "vi", "zh-CN"].includes(language) ? language : "en",
    );
  } catch (error) {
    console.error("Could not save app language:", error);
  }
});
document.documentElement.lang = i18n.resolvedLanguage || i18n.language;

export const getLocale = () => {
  if (i18n.resolvedLanguage === "zh-CN") return "zh-CN";
  if (i18n.resolvedLanguage === "vi") return "vi-VN";
  return "en-US";
};

export { useTranslation } from "react-i18next";
export default i18n;
