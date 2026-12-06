import type { BackendModule, ResourceKey } from "i18next";
import en from "../locales/en.json";
import { TranslationError, translateTexts } from "./translate";

type Flat = Record<string, string>;

// en.json is the only hand-written language. Every other language is translated from it by the
// backend's translation service, then cached in localStorage so later visits load instantly.
const CACHE_PREFIX = "i18n-translations:";

function flatten(value: unknown, prefix = "", out: Flat = {}): Flat {
    if (typeof value === "string") {
        out[prefix] = value;
    } else if (value && typeof value === "object") {
        for (const [key, child] of Object.entries(value)) {
            flatten(child, prefix ? `${prefix}.${key}` : key, out);
        }
    }
    return out;
}

function unflatten(flat: Flat) {
    const root: Record<string, unknown> = {};
    for (const [path, text] of Object.entries(flat)) {
        const keys = path.split(".");
        let node = root;
        for (const key of keys.slice(0, -1)) {
            node = (node[key] ??= {}) as Record<string, unknown>;
        }
        node[keys[keys.length - 1]] = text;
    }
    return root as ResourceKey;
}

const englishFlat = flatten(en);

// Changes to en.json change this, which makes browsers drop their cached translations
const EN_VERSION = (() => {
    const text = JSON.stringify(englishFlat);
    let hash = 0;
    for (let i = 0; i < text.length; i++) hash = (hash * 31 + text.charCodeAt(i)) | 0;
    return String(hash);
})();

// en.json only has _one/_other plurals. Languages with more plural forms (Russian's _few, Arabic's
// _zero, ...) would otherwise fall back to English for those counts, so they reuse the _other text.
function addPluralForms(flat: Flat, language: string) {
    let categories: string[];
    try {
        categories = new Intl.PluralRules(language).resolvedOptions().pluralCategories;
    } catch {
        return;
    }
    for (const key of Object.keys(flat)) {
        if (!key.endsWith("_other")) continue;
        const base = key.slice(0, -"_other".length);
        for (const category of categories) {
            flat[`${base}_${category}`] ??= flat[key];
        }
    }
}

function readCache(language: string): ResourceKey | null {
    try {
        const cached = JSON.parse(localStorage.getItem(CACHE_PREFIX + language) ?? "null");
        return cached?.version === EN_VERSION ? cached.resources : null;
    } catch {
        return null;
    }
}

function writeCache(language: string, resources: ResourceKey) {
    try {
        localStorage.setItem(CACHE_PREFIX + language, JSON.stringify({ version: EN_VERSION, resources }));
    } catch {
        // Storage full or blocked: the backend's cache still makes the next load fast
    }
}

async function loadLanguage(language: string): Promise<ResourceKey> {
    const cached = readCache(language);
    if (cached) return cached;

    const keys = Object.keys(englishFlat);
    let translated: string[];
    try {
        translated = await translateTexts(language, keys.map((key) => englishFlat[key]));
    } catch (error) {
        // "es-MX" from the browser isn't one of the service's languages, but "es" is
        if (error instanceof TranslationError && error.status === 400 && language.includes("-")) {
            return loadLanguage(language.split("-")[0]);
        }
        throw error;
    }

    const flat: Flat = Object.fromEntries(keys.map((key, index) => [key, translated[index]]));
    addPluralForms(flat, language);
    const resources = unflatten(flat);
    writeCache(language, resources);
    return resources;
}

export const translationBackend: BackendModule = {
    type: "backend",
    init() {},
    read(language, _namespace, callback) {
        if (language === "en" || language.startsWith("en-")) {
            callback(null, en);
            return;
        }
        // On failure i18next keeps showing English (the fallback language)
        loadLanguage(language).then(
            (resources) => callback(null, resources),
            (error: Error) => callback(error, null),
        );
    },
};
