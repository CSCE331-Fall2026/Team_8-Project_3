import { useEffect, useRef, useState } from "react";
import { Languages, LoaderCircle } from "lucide-react";
import { useTranslation } from "react-i18next";
import { API_URL } from "../lib/api";

interface Language {
    code: string;
    label: string;
}

// Arrowing through a closed <select> fires a change per option on Windows and in Firefox.
// Waiting for the choice to settle avoids translating every language passed on the way.
const CHANGE_DELAY_MS = 600;

// Each language is listed by its own name ("Español", "日本語") so speakers can find it
function nativeName(code: string, fallback: string) {
    try {
        const name = new Intl.DisplayNames([code], { type: "language" }).of(code);
        if (name && name !== code) return name.charAt(0).toLocaleUpperCase(code) + name.slice(1);
    } catch {
        // Unknown to this browser: use the service's English name
    }
    return fallback;
}

const canonical = (code: string) => {
    try {
        return Intl.getCanonicalLocales(code)[0];
    } catch {
        return code;
    }
};

const ENGLISH: Language = { code: "en", label: "English" };

// The service lists some languages under an old and a new code ("iw" and "he" are both Hebrew);
// only one is kept, preferring the current code
function toOptions(languages: { code: string; name: string }[]) {
    const byCanonical = new Map<string, { code: string; name: string }>();
    for (const language of languages) {
        const key = canonical(language.code);
        if (!byCanonical.has(key) || language.code === key) byCanonical.set(key, language);
    }
    return [...byCanonical.values()]
        .map((language) => ({ code: language.code, label: nativeName(language.code, language.name) }))
        .sort((a, b) => a.label.localeCompare(b.label));
}

// Fetched once per page load and shared by every switcher
let languagesRequest: Promise<Language[]> | null = null;
function loadLanguages() {
    languagesRequest ??= fetch(`${API_URL}/translate/languages`)
        .then((res) => {
            if (!res.ok) throw new Error(`${res.status} ${res.statusText}`);
            return res.json();
        })
        .then(toOptions)
        .catch((error) => {
            console.error("Request failed:", error);
            languagesRequest = null; // try again next time a switcher mounts
            return [ENGLISH];
        });
    return languagesRequest;
}

export function LanguageSwitcher() {
    const { t, i18n } = useTranslation();
    const current = i18n.resolvedLanguage ?? "en";
    const [languages, setLanguages] = useState<Language[]>(() =>
        current === "en" ? [ENGLISH] : [ENGLISH, { code: current, label: nativeName(current, current) }],
    );
    const [pending, setPending] = useState<string | null>(null);
    const [failed, setFailed] = useState(false);
    const timer = useRef<ReturnType<typeof setTimeout>>(undefined);

    useEffect(() => {
        let active = true;
        loadLanguages().then((list) => {
            if (active) setLanguages(list);
        });
        return () => {
            active = false;
            clearTimeout(timer.current);
        };
    }, []);

    // The browser may report "en-US" or "es-MX"; those select their base language
    const codes = languages.map((language) => language.code);
    const base = current.split("-")[0];
    const selected = codes.includes(current) ? current : codes.includes(base) ? base : "en";

    const handleChange = (code: string) => {
        setFailed(false);
        setPending(code);
        clearTimeout(timer.current);
        timer.current = setTimeout(async () => {
            const previous = i18n.resolvedLanguage ?? "en";
            await i18n.changeLanguage(code);
            // If the translation request failed, i18next falls back to English; go back to the old language instead
            if (code !== "en" && !i18n.hasResourceBundle(code, "translation")) {
                await i18n.changeLanguage(previous);
                setFailed(true);
            }
            setPending(null);
        }, CHANGE_DELAY_MS);
    };

    return (
        <div className="flex items-center gap-2">
            <label className="flex items-center gap-1.5 text-sm text-muted-foreground">
                {pending ? (
                    <LoaderCircle aria-hidden="true" className="size-4 animate-spin" />
                ) : (
                    <Languages aria-hidden="true" className="size-4" />
                )}
                <span className="sr-only">{t("common.language")}</span>
                <select
                    value={pending ?? selected}
                    aria-busy={pending !== null}
                    onChange={(event) => handleChange(event.target.value)}
                    className="h-8 max-w-44 rounded-lg border border-border bg-background px-2 text-sm text-foreground outline-none focus:border-ring focus:ring-3 focus:ring-ring/30"
                >
                    {languages.map((language) => (
                        <option key={language.code} value={language.code} lang={language.code}>
                            {language.label}
                        </option>
                    ))}
                </select>
            </label>
            <span role="status" aria-live="polite" className="sr-only">
                {pending ? t("common.languageLoading") : ""}
            </span>
            {failed && (
                <span role="alert" className="text-sm font-medium text-destructive">
                    {t("common.languageFailed")}
                </span>
            )}
        </div>
    );
}
