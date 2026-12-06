import i18n from "i18next";
import { initReactI18next } from "react-i18next";
import LanguageDetector from "i18next-browser-languagedetector";
import { translationBackend } from "./translationBackend";

// Only English is bundled; other languages come from the translation service through translationBackend
i18n
    .use(translationBackend)
    .use(LanguageDetector)
    .use(initReactI18next)
    .init({
        fallbackLng: "en",
        // Load just the chosen language ("es-MX"), not also its base ("es");
        // translationBackend falls back to the base when the service doesn't know the full code
        load: "currentOnly",
        detection: {
            order: ["localStorage", "navigator"],
            caches: ["localStorage"],
        },
        // React already escapes output
        interpolation: { escapeValue: false },
    });

// Screen readers use <html lang> to pick a pronunciation; dir flips the layout for Arabic, Hebrew, ...
i18n.on("languageChanged", (language) => {
    document.documentElement.lang = language;
    document.documentElement.dir = i18n.dir(language);
});
export default i18n;
