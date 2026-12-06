import { useTranslation } from "react-i18next";
import { useDynamicText } from "./dynamicText";

// Meal sizes are English labels in the code (used for prices and combo ids); these map them to translation keys
const SIZE_KEYS: Record<string, string> = {
    Bowl: "bowl",
    Plate: "plate",
    "Bigger Plate": "biggerPlate",
    "Single Item": "singleItem",
    Drink: "drink",
};

// "-US" keeps dollar formatting ("$12.99") in every language, since prices are always USD.
// Codes that already have a region ("zh-TW") can't take a second one, so they're used as-is.
function usdLocale(language: string) {
    try {
        return Intl.getCanonicalLocales(`${language}-US`)[0];
    } catch {
        return language;
    }
}

export function useMenuText() {
    const { t, i18n } = useTranslation();
    const dynamicText = useDynamicText();
    const locale = usdLocale(i18n.resolvedLanguage ?? "en");
    const currency = new Intl.NumberFormat(locale, { style: "currency", currency: "USD" });

    return {
        price: (amount: number) => currency.format(amount),
        points: (amount: number) => amount.toLocaleString(locale),
        // Menu names come from the database, so they go through the translation service on demand
        itemName: dynamicText,
        sizeName: (size: string) =>
            SIZE_KEYS[size] ? t(`sizes.${SIZE_KEYS[size]}.label`) : size,
        sizeDetail: (size: string) =>
            SIZE_KEYS[size] ? t(`sizes.${SIZE_KEYS[size]}.detail`) : "",
        // Ingredient names and units also come from the database
        ingredientName: dynamicText,
        unitName: dynamicText,
        // The three storage types are fixed, so they're keys in en.json
        storageName: (storage: string) => t(`storage.${storage}`, { defaultValue: storage }),
    };
}
