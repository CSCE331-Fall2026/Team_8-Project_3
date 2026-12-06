import i18n from "i18next";
import { initReactI18next } from "react-i18next";
import LanguageDetector from "i18next-browser-languagedetector";

import en from "../locales/en.json";
import es from "../locales/es.json";

export const LANGUAGES = [
    { code: "en", label: "English" },
    { code: "es", label: "Español" },
] as const;

i18n
    .use(LanguageDetector)
    .use(initReactI18next)
    .init({
        resources: {
            en: { translation: en },
            es: { translation: es },
        },
        supportedLngs: LANGUAGES.map((language) => language.code),
        fallbackLng: "en",
        // "es-MX" from the browser becomes "es"
        nonExplicitSupportedLngs: true,
        detection: {
            order: ["localStorage", "navigator"],
            caches: ["localStorage"],
        },
        // React already escapes output
        interpolation: { escapeValue: false },
    });

// Screen readers use <html lang> to pick a pronunciation
i18n.on("languageChanged", (language) => {
    document.documentElement.lang = language;
});
export default i18n;