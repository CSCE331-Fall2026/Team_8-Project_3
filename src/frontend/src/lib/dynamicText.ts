import { useSyncExternalStore } from "react";
import { useTranslation } from "react-i18next";
import { TranslationError, translateTexts } from "./translate";

// Text from the database (menu items, ingredients, units) isn't in en.json, so it's translated
// on demand: texts seen while rendering are collected for a moment, sent to the translation
// service in one batch, and components re-render when the translations arrive. Until then
// (or if the request fails) the English text is shown.
const STORAGE_PREFIX = "i18n-dynamic:";
const BATCH_DELAY_MS = 30;

// language -> English text -> translation
const caches = new Map<string, Map<string, string>>();
// language -> texts already sent (or failed), so each is requested once per page load
const requested = new Map<string, Set<string>>();
// language -> texts waiting for the next batch
const queued = new Map<string, Set<string>>();
let flushTimer: ReturnType<typeof setTimeout> | undefined;

let version = 0;
const listeners = new Set<() => void>();

function cacheFor(language: string) {
    let cache = caches.get(language);
    if (!cache) {
        cache = new Map();
        try {
            const stored = JSON.parse(localStorage.getItem(STORAGE_PREFIX + language) ?? "{}");
            for (const [text, translation] of Object.entries(stored)) cache.set(text, String(translation));
        } catch {
            // Nothing stored or storage blocked
        }
        caches.set(language, cache);
    }
    return cache;
}

function saveCache(language: string) {
    try {
        localStorage.setItem(STORAGE_PREFIX + language, JSON.stringify(Object.fromEntries(cacheFor(language))));
    } catch {
        // Storage full or blocked: the backend's cache still makes the next request fast
    }
}

// "es-MX" from the browser isn't one of the service's languages, but "es" is
async function translateWithFallback(language: string, texts: string[]): Promise<string[]> {
    try {
        return await translateTexts(language, texts);
    } catch (error) {
        if (error instanceof TranslationError && error.status === 400 && language.includes("-")) {
            return translateTexts(language.split("-")[0], texts);
        }
        throw error;
    }
}

async function flush() {
    flushTimer = undefined;
    const batches = [...queued];
    queued.clear();
    for (const [language, set] of batches) {
        const texts = [...set];
        try {
            const translations = await translateWithFallback(language, texts);
            const cache = cacheFor(language);
            texts.forEach((text, index) => cache.set(text, translations[index]));
            saveCache(language);
            version++;
            listeners.forEach((listener) => listener());
        } catch (error) {
            // These stay in `requested`, so they show in English until the page reloads
            console.error("Translation failed:", error);
        }
    }
}

function translateDynamic(language: string, text: string) {
    if (!text || language === "en" || language.startsWith("en-")) return text;
    const cached = cacheFor(language).get(text);
    if (cached !== undefined) return cached;

    let sent = requested.get(language);
    if (!sent) requested.set(language, (sent = new Set()));
    if (!sent.has(text)) {
        sent.add(text);
        let batch = queued.get(language);
        if (!batch) queued.set(language, (batch = new Set()));
        batch.add(text);
        flushTimer ??= setTimeout(flush, BATCH_DELAY_MS);
    }
    return text;
}

const subscribe = (listener: () => void) => {
    listeners.add(listener);
    return () => {
        listeners.delete(listener);
    };
};
const getVersion = () => version;

// Returns a function that translates database text into the current language.
// The component re-renders when a translation it asked for arrives.
export function useDynamicText() {
    const { i18n } = useTranslation();
    useSyncExternalStore(subscribe, getVersion);
    const language = i18n.resolvedLanguage ?? "en";
    return (text: string) => translateDynamic(language, text);
}
