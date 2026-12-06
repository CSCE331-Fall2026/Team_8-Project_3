import { Languages } from "lucide-react";
import { useTranslation } from "react-i18next";
import { LANGUAGES } from "../lib/i18n";

export function LanguageSwitcher() {
    const { t, i18n } = useTranslation();

    return (
        <label className="flex items-center gap-1.5 text-sm text-muted-foreground">
            <Languages aria-hidden="true" className="size-4" />
            <span className="sr-only">{t("common.language")}</span>
            <select
                value={i18n.resolvedLanguage}
                onChange={(event) => i18n.changeLanguage(event.target.value)}
                className="h-8 rounded-lg border border-border bg-background px-2 text-sm text-foreground outline-none focus:border-ring focus:ring-3 focus:ring-ring/30"
            >
                {LANGUAGES.map((language) => (
                    <option key={language.code} value={language.code} lang={language.code}>
                        {language.label}
                    </option>
                ))}
            </select>
        </label>
    );
}