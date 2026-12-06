import { useTranslation } from "react-i18next";

// Meal sizes are English labels in the code (used for prices and combo ids); these map them to translation keys
const SIZE_KEYS: Record<string, string> = {
    Bowl: "bowl",
    Plate: "plate",
    "Bigger Plate": "biggerPlate",
    "Single Item": "singleItem",
    Drink: "drink",
};

export function useMenuText() {
    const { t, i18n } = useTranslation();
    // "-US" keeps dollar formatting ("$12.99") in every language, since prices are always USD
    const locale = `${i18n.resolvedLanguage ?? "en"}-US`;
    const currency = new Intl.NumberFormat(locale, { style: "currency", currency: "USD" });

    return {
        price: (amount: number) => currency.format(amount),
        points: (amount: number) => amount.toLocaleString(locale),
        // Menu names come from the database; anything not in the JSON shows as-is
        itemName: (name: string) => t(`menu.${name}`, { defaultValue: name }),
        sizeName: (size: string) =>
            SIZE_KEYS[size] ? t(`sizes.${SIZE_KEYS[size]}.label`) : size,
        sizeDetail: (size: string) =>
            SIZE_KEYS[size] ? t(`sizes.${SIZE_KEYS[size]}.detail`) : "",
        // Ingredient names, storage types and units also come from the database
        ingredientName: (name: string) => t(`ingredients.${name}`, { defaultValue: name }),
        storageName: (storage: string) => t(`storage.${storage}`, { defaultValue: storage }),
        unitName: (unit: string) => t(`units.${unit}`, { defaultValue: unit }),
    };
}
