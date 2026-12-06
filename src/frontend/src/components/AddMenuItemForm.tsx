import { useEffect, useState, type FormEvent } from "react";
import { AlertCircle, Plus } from "lucide-react";
import { useTranslation } from "react-i18next";
import { apiFetch } from "../lib/api";
import i18n from "../lib/i18n";
import { useMenuText } from "../lib/useMenuText";
import { CollapsibleCard } from "./CollapsibleCard";
import { Button } from "./ui/button";

interface Ingredient {
  ingredientId: number;
  ingredientName: string;
  measurementUnits: string;
}

// The backend's MenuItemType values
const MENU_ITEM_TYPES = ["ENTREE", "SIDE", "APPETIZER", "DRINK"] as const;
type MenuItemType = (typeof MENU_ITEM_TYPES)[number];

const fieldClass =
  "min-h-10 rounded-lg border border-input bg-background px-3 py-1.5 text-base text-foreground outline-none focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-ring";

export function AddMenuItemForm({ onCreated }: { onCreated: (name: string) => void }) {
  const { t } = useTranslation();
  const { ingredientName, unitName } = useMenuText();
  const [ingredients, setIngredients] = useState<Ingredient[]>([]);
  const [name, setName] = useState("");
  const [type, setType] = useState<MenuItemType>("ENTREE");
  const [premiumCharge, setPremiumCharge] = useState("0");
  // ingredientId -> quantity as typed; an ingredient is in the recipe while it has an entry
  const [recipe, setRecipe] = useState<Record<number, string>>({});
  const [error, setError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    (async () => {
      try {
        const res = await apiFetch("/ingredients", {}, { role: "manager" });
        if (!res.ok) throw new Error(`${res.status} ${res.statusText}`);
        setIngredients(await res.json());
      } catch (e) {
        console.error("Request failed:", e);
        // i18n.t keeps this mount-only effect free of dependencies
        setError(i18n.t("addItem.ingredientsLoadFailed"));
      }
    })();
  }, []);

  const toggleIngredient = (ingredientId: number) => {
    setRecipe((prev) => {
      const next = { ...prev };
      if (ingredientId in next) {
        delete next[ingredientId];
      } else {
        next[ingredientId] = "1";
      }
      return next;
    });
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);

    const lines = Object.entries(recipe).map(([ingredientId, quantity]) => ({
      ingredientId: Number(ingredientId),
      quantity: Number(quantity),
    }));
    if (lines.length === 0) {
      setError(t("addItem.needIngredient"));
      return;
    }
    if (lines.some((line) => !(line.quantity > 0))) {
      setError(t("addItem.invalidQuantity"));
      return;
    }

    setIsSaving(true);
    try {
      const res = await apiFetch(
        "/menu",
        {
          method: "POST",
          body: JSON.stringify({
            menuItemName: name.trim(),
            menuItemType: type,
            premiumCharge: Number(premiumCharge) || 0,
            ingredients: lines,
          }),
        },
        { role: "manager" },
      );
      if (!res.ok) throw new Error((await res.text()) || `${res.status} ${res.statusText}`);
      const created = await res.json();
      setName("");
      setType("ENTREE");
      setPremiumCharge("0");
      setRecipe({});
      onCreated(created.menuItemName);
    } catch (e) {
      setError(e instanceof Error ? e.message : t("addItem.saveFailed"));
    } finally {
      setIsSaving(false);
    }
  };

  const selectedCount = Object.keys(recipe).length;
  // Alphabetical by the name shown, so the order follows the selected language
  const sortedIngredients = [...ingredients].sort((a, b) =>
    ingredientName(a.ingredientName).localeCompare(
      ingredientName(b.ingredientName),
      i18n.resolvedLanguage,
    ),
  );

  return (
    <CollapsibleCard
      title={t("addItem.title")}
      description={t("addItem.description")}
      headingLevel="h3"
    >
      <form onSubmit={handleSubmit} className="grid gap-4">
        <div className="grid gap-3 sm:grid-cols-[2fr_1fr_1fr]">
          <label className="grid gap-1 text-sm font-medium text-foreground">
            {t("addItem.name")}
            <input
              className={fieldClass}
              value={name}
              required
              maxLength={50}
              onChange={(e) => setName(e.target.value)}
            />
          </label>
          <label className="grid gap-1 text-sm font-medium text-foreground">
            {t("addItem.type")}
            <select
              className={fieldClass}
              value={type}
              onChange={(e) => setType(e.target.value as MenuItemType)}
            >
              {MENU_ITEM_TYPES.map((option) => (
                <option key={option} value={option}>
                  {t(`menuTypes.${option}`)}
                </option>
              ))}
            </select>
          </label>
          <label className="grid gap-1 text-sm font-medium text-foreground">
            {t("addItem.premiumCharge")}
            <input
              className={fieldClass}
              type="number"
              min="0"
              step="0.01"
              value={premiumCharge}
              onChange={(e) => setPremiumCharge(e.target.value)}
            />
          </label>
        </div>

        <fieldset className="grid gap-2">
          <legend className="text-sm font-medium text-foreground">{t("addItem.ingredients")}</legend>
          <p className="text-sm text-muted-foreground">
            {t("addItem.ingredientsHint", { count: selectedCount })}
          </p>
          {ingredients.length === 0 ? (
            <p className="text-sm text-muted-foreground">{t("addItem.noIngredients")}</p>
          ) : (
            <ul className="grid max-h-80 gap-2 overflow-y-auto rounded-lg border border-border p-2 sm:grid-cols-2">
              {sortedIngredients.map((ingredient) => {
                const checked = ingredient.ingredientId in recipe;
                const label = ingredientName(ingredient.ingredientName);
                const unit = unitName(ingredient.measurementUnits);
                return (
                  <li
                    key={ingredient.ingredientId}
                    className="flex min-h-11 items-center justify-between gap-2 rounded-md px-2"
                  >
                    <label className="flex items-center gap-2 text-base text-foreground">
                      <input
                        type="checkbox"
                        className="size-4"
                        checked={checked}
                        onChange={() => toggleIngredient(ingredient.ingredientId)}
                      />
                      {label}
                    </label>
                    {checked && (
                      <span className="flex items-center gap-1.5">
                        <input
                          className={`${fieldClass} w-20`}
                          type="number"
                          min="0"
                          step="0.25"
                          value={recipe[ingredient.ingredientId]}
                          aria-label={t("addItem.quantityFor", { name: label, unit })}
                          onChange={(e) =>
                            setRecipe((prev) => ({
                              ...prev,
                              [ingredient.ingredientId]: e.target.value,
                            }))
                          }
                        />
                        <span className="text-sm text-muted-foreground">{unit}</span>
                      </span>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </fieldset>

        {error && (
          <p
            role="alert"
            aria-live="assertive"
            className="flex items-center gap-2 rounded-lg border border-destructive/40 bg-destructive/10 p-3 text-sm font-medium text-destructive"
          >
            <AlertCircle className="size-4 shrink-0" aria-hidden="true" />
            <span>{t("errors.prefix", { message: error })}</span>
          </p>
        )}

        <div>
          <Button type="submit" disabled={isSaving}>
            <Plus aria-hidden="true" />
            {isSaving ? t("addItem.submitting") : t("addItem.submit")}
          </Button>
        </div>
      </form>
    </CollapsibleCard>
  );
}
