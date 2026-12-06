import { useEffect, useState, type FormEvent } from "react";
import { AlertCircle, AlertTriangle, CheckCircle2, PackagePlus } from "lucide-react";
import { useTranslation } from "react-i18next";
import { apiFetch } from "../lib/api";
import i18n from "../lib/i18n";
import { useMenuText } from "../lib/useMenuText";
import { CollapsibleCard } from "./CollapsibleCard";
import { Button } from "./ui/button";

interface Ingredient {
  ingredientId: number;
  ingredientName: string;
  quantityInStock: number;
  storageType: string;
  expiryDate: string | null;
  minQtyOnHand: number;
  measurementUnits: string;
}

const fieldClass =
  "min-h-10 w-24 rounded-lg border border-input bg-background px-3 py-1.5 text-base text-foreground outline-none focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-ring";

// The backend sends expiry as timestamp text ("2026-12-20 14:03:22-06"); only the date part is shown
const datePart = (value: string | null) => (value ? value.slice(0, 10) : "");

export function RestockInventory() {
  const { t } = useTranslation();
  const { ingredientName, storageName, unitName } = useMenuText();
  const [ingredients, setIngredients] = useState<Ingredient[]>([]);
  // ingredientId -> amount typed into that row
  const [amounts, setAmounts] = useState<Record<number, string>>({});
  const [savingId, setSavingId] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  useEffect(() => {
    (async () => {
      try {
        const res = await apiFetch("/ingredients", {}, { role: "manager" });
        if (!res.ok) throw new Error(`${res.status} ${res.statusText}`);
        setIngredients(await res.json());
      } catch (e) {
        console.error("Request failed:", e);
        // i18n.t keeps this mount-only effect free of dependencies
        setError(i18n.t("restockInventory.loadFailed"));
      }
    })();
  }, []);

  const handleRestock = async (event: FormEvent, ingredient: Ingredient) => {
    event.preventDefault();
    setError(null);
    setStatusMessage(null);

    const label = ingredientName(ingredient.ingredientName);
    const amount = Number(amounts[ingredient.ingredientId]);
    if (!(amount > 0)) {
      setError(t("restockInventory.invalidAmount"));
      return;
    }

    setSavingId(ingredient.ingredientId);
    try {
      const res = await apiFetch(
        `/ingredients/${ingredient.ingredientId}/restock`,
        { method: "POST", body: JSON.stringify({ quantity: amount }) },
        { role: "manager" },
      );
      if (!res.ok) throw new Error((await res.text()) || `${res.status} ${res.statusText}`);
      const updated: Ingredient = await res.json();
      setIngredients((prev) =>
        prev.map((row) => (row.ingredientId === updated.ingredientId ? updated : row)),
      );
      setAmounts((prev) => ({ ...prev, [ingredient.ingredientId]: "" }));
      setStatusMessage(
        t("restockInventory.restocked", {
          amount,
          unit: unitName(ingredient.measurementUnits),
          name: label,
          date: datePart(updated.expiryDate),
        }),
      );
    } catch (e) {
      console.error("Request failed:", e);
      setError(
        e instanceof Error && e.message
          ? e.message
          : t("restockInventory.restockFailed", { name: label }),
      );
    } finally {
      setSavingId(null);
    }
  };

  return (
    <CollapsibleCard
      title={t("restockInventory.title")}
      description={t("restockInventory.description")}
      headingLevel="h2"
    >
      <div className="grid gap-3">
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
        {statusMessage && (
          <p
            role="status"
            aria-live="polite"
            className="flex items-center gap-2 rounded-lg border border-green-700/40 bg-green-50 p-3 text-sm font-medium text-green-900"
          >
            <CheckCircle2 className="size-4 shrink-0" aria-hidden="true" />
            <span>{statusMessage}</span>
          </p>
        )}

        {ingredients.length === 0 ? (
          <p className="py-8 text-center text-base text-muted-foreground">
            {t("restockInventory.noItems")}
          </p>
        ) : (
          <ul className="grid gap-2">
            {ingredients.map((ingredient) => {
              const label = ingredientName(ingredient.ingredientName);
              const unit = unitName(ingredient.measurementUnits);
              const isLowStock = ingredient.quantityInStock <= ingredient.minQtyOnHand;
              const isSaving = savingId === ingredient.ingredientId;
              return (
                <li
                  key={ingredient.ingredientId}
                  className={`grid gap-3 rounded-lg border p-3 md:grid-cols-[1.4fr_1fr_1fr_1fr_auto] md:items-center ${
                    isLowStock ? "border-destructive/60 bg-destructive/5" : "border-border"
                  }`}
                >
                  <div>
                    <h3 className="text-base font-semibold text-foreground">{label}</h3>
                    <p className="text-sm text-muted-foreground">
                      {storageName(ingredient.storageType)}
                    </p>
                  </div>
                  <div>
                    <p className="text-sm text-muted-foreground">{t("kitchen.inStock")}</p>
                    <p
                      className={`flex flex-wrap items-center gap-1.5 text-base font-semibold ${
                        isLowStock ? "text-destructive" : "text-foreground"
                      }`}
                    >
                      <span>
                        {ingredient.quantityInStock} {unit}
                      </span>
                      {isLowStock && (
                        <span className="inline-flex items-center gap-1 text-sm">
                          <AlertTriangle className="size-3.5" aria-hidden="true" />
                          {t("kitchen.lowStock")}
                        </span>
                      )}
                    </p>
                  </div>
                  <div>
                    <p className="text-sm text-muted-foreground">{t("kitchen.minimum")}</p>
                    <p className="text-base text-foreground">
                      {ingredient.minQtyOnHand} {unit}
                    </p>
                  </div>
                  <div>
                    <p className="text-sm text-muted-foreground">{t("kitchen.expires")}</p>
                    <p className="text-base text-foreground">{datePart(ingredient.expiryDate)}</p>
                  </div>
                  <form
                    className="flex items-center gap-2"
                    onSubmit={(event) => handleRestock(event, ingredient)}
                  >
                    <input
                      className={fieldClass}
                      type="number"
                      min="0"
                      step="any"
                      value={amounts[ingredient.ingredientId] ?? ""}
                      aria-label={t("restockInventory.amountFor", { name: label, unit })}
                      onChange={(event) =>
                        setAmounts((prev) => ({
                          ...prev,
                          [ingredient.ingredientId]: event.target.value,
                        }))
                      }
                    />
                    <Button type="submit" size="sm" disabled={isSaving}>
                      <PackagePlus aria-hidden="true" />
                      {isSaving ? t("restockInventory.restocking") : t("restockInventory.restock")}
                    </Button>
                  </form>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </CollapsibleCard>
  );
}
