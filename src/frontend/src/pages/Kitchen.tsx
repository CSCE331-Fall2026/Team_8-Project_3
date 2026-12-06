import { useCallback, useEffect, useState } from "react";
import { AlertCircle, AlertTriangle, RefreshCw } from "lucide-react";
import { Button } from "../components/ui/button";
import { Card, CardAction, CardContent, CardHeader, CardTitle } from "../components/ui/card";
import { useTranslation } from "react-i18next";
import { apiFetch } from "../lib/api";
import i18n from "../lib/i18n";
import { useMenuText } from "../lib/useMenuText";

type SortOption = "name" | "expiry" | "storage";

interface Ingredient {
  ingredientId: number;
  ingredientName: string;
  quantityInStock: number;
  storageType: string;
  ingredientCost: number;
  expiryDate: string;
  minQtyOnHand: number;
  measurementUnits: string;
  shelfLifeDays: number;
}

function Kitchen() {
  const { t } = useTranslation();
  const { ingredientName, storageName, unitName } = useMenuText();
  const [ingredients, setIngredients] = useState<Ingredient[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [sortBy, setSortBy] = useState<SortOption>("name");

  const fetchIngredients = useCallback(async () => {
    setIsLoading(true);
    setError(null);

    try {
      const res = await apiFetch("/ingredients", {}, { role: "kitchen" });
      if (!res.ok) throw new Error(`${res.status} ${res.statusText}`);
      const data = await res.json();
      setIngredients(data);
    } catch (e) {
      console.error("Request failed:", e);
      setError(i18n.t("kitchen.loadFailed"));
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void fetchIngredients();
  }, [fetchIngredients]);

  // Alt + R refreshes kitchen inventory
  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.altKey && !event.ctrlKey && !event.metaKey && event.key.toLowerCase() === "r") {
        event.preventDefault();
        void fetchIngredients();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [fetchIngredients]);

  // Names and storage types sort by the text shown, so the order follows the selected language
  const locale = i18n.resolvedLanguage;
  const byName = (a: Ingredient, b: Ingredient) =>
    ingredientName(a.ingredientName).localeCompare(ingredientName(b.ingredientName), locale);
  const sortedIngredients = [...ingredients].sort((a, b) => {
    if (sortBy === "expiry") {
      // Expiry text has the same format for every row, so comparing it as text sorts by date; missing dates go last
      if (!a.expiryDate || !b.expiryDate) {
        return a.expiryDate ? -1 : b.expiryDate ? 1 : byName(a, b);
      }
      return a.expiryDate.localeCompare(b.expiryDate) || byName(a, b);
    }
    if (sortBy === "storage") {
      return (
        storageName(a.storageType).localeCompare(storageName(b.storageType), locale) || byName(a, b)
      );
    }
    return byName(a, b);
  });

  const lowStockCount = ingredients.filter(
    (ingredient) => ingredient.quantityInStock <= ingredient.minQtyOnHand,
  ).length;

  return (
    <main id="main-content" tabIndex={-1} className="min-h-full w-full bg-background p-4">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-foreground">{t("kitchen.title")}</h1>
          <p className="text-sm text-muted-foreground">
            {t("kitchen.subtitle")}
          </p>
        </div>
        <Button variant="outline" onClick={fetchIngredients} disabled={isLoading}>
          <RefreshCw className={isLoading ? "animate-spin" : ""} aria-hidden="true" />
          {t("kitchen.refresh")}
        </Button>
      </div>

      {error && (
        <div
          role="alert"
          aria-live="assertive"
          className="mb-4 flex items-center gap-2 rounded-lg border border-destructive/40 bg-destructive/10 p-3 text-sm font-medium text-destructive"
        >
          <AlertCircle className="size-4 shrink-0" aria-hidden="true" />
          <span>{t("errors.prefix", { message: error })}</span>
        </div>
      )}

      <section aria-labelledby="kitchen-summary-heading" className="mb-4 grid gap-4 sm:grid-cols-2">
        <h2 id="kitchen-summary-heading" className="sr-only">
          {t("kitchen.summary")}
        </h2>
        <Card>
          <CardContent className="pt-0">
            <p className="text-sm font-medium text-muted-foreground">{t("kitchen.totalIngredients")}</p>
            <p className="mt-1 text-2xl font-bold text-foreground">{ingredients.length}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-0">
            <p className="text-sm font-medium text-muted-foreground">{t("kitchen.lowStockItems")}</p>
            <p
              className={`mt-1 flex items-center gap-2 text-2xl font-bold ${
                lowStockCount ? "text-destructive" : "text-foreground"
              }`}
            >
              {lowStockCount > 0 && (
                <AlertTriangle className="size-6 shrink-0" aria-hidden="true" />
              )}
              <span>{lowStockCount}</span>
              {lowStockCount > 0 && (
                <span className="rounded-full border border-destructive/40 bg-destructive/10 px-2.5 py-0.5 text-sm font-semibold text-destructive">
                  {t("kitchen.restockNeeded")}
                </span>
              )}
            </p>
          </CardContent>
        </Card>
      </section>

      <Card>
        <CardHeader>
          <CardTitle as="h2">{t("kitchen.inventory")}</CardTitle>
          <CardAction>
            <label className="flex items-center gap-2 text-sm font-medium text-foreground">
              {t("kitchen.sortBy")}
              <select
                className="min-h-10 rounded-lg border border-input bg-background px-3 text-base text-foreground outline-none focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-ring"
                value={sortBy}
                onChange={(event) => setSortBy(event.target.value as SortOption)}
              >
                <option value="name">{t("kitchen.sortName")}</option>
                <option value="expiry">{t("kitchen.sortExpiry")}</option>
                <option value="storage">{t("kitchen.sortStorage")}</option>
              </select>
            </label>
          </CardAction>
        </CardHeader>
        <CardContent>
          {ingredients.length > 0 && (
            <ul className="grid gap-2">
              {sortedIngredients.map((ingredient) => {
                const isLowStock = ingredient.quantityInStock <= ingredient.minQtyOnHand;

                return (
                  <li
                    key={ingredient.ingredientId}
                    className={`grid gap-3 rounded-lg border p-3 md:grid-cols-[1.4fr_repeat(4,minmax(0,1fr))] md:items-center ${
                      isLowStock ? "border-destructive/60 bg-destructive/5" : "border-border"
                    }`}
                  >
                    <div>
                      <h3 className="text-base font-semibold text-foreground">
                        {ingredientName(ingredient.ingredientName)}
                      </h3>
                      <p className="text-sm capitalize text-muted-foreground">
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
                          {ingredient.quantityInStock} {unitName(ingredient.measurementUnits)}
                        </span>
                        {isLowStock && (
                          <span className="inline-flex items-center gap-1 rounded-full border border-destructive/40 bg-destructive/10 px-2 py-0.5 text-sm font-semibold text-destructive">
                            <AlertTriangle className="size-3.5" aria-hidden="true" />
                            {t("kitchen.lowStock")}
                          </span>
                        )}
                      </p>
                    </div>
                    <div>
                      <p className="text-sm text-muted-foreground">{t("kitchen.minimum")}</p>
                      <p className="text-base text-foreground">
                        {ingredient.minQtyOnHand} {unitName(ingredient.measurementUnits)}
                      </p>
                    </div>
                    <div>
                      <p className="text-sm text-muted-foreground">{t("kitchen.expires")}</p>
                      <p className="text-base text-foreground">{ingredient.expiryDate}</p>
                    </div>
                    <div>
                      <p className="text-sm text-muted-foreground">{t("kitchen.shelfLife")}</p>
                      <p className="text-base text-foreground">{t("kitchen.days", { count: ingredient.shelfLifeDays })}</p>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
          {!isLoading && ingredients.length === 0 && !error && (
            <p className="py-8 text-center text-base text-muted-foreground">
              {t("kitchen.noItems")}
            </p>
          )}
          {isLoading && ingredients.length === 0 && (
            <p
              role="status"
              aria-live="polite"
              className="py-8 text-center text-base text-muted-foreground"
            >
              {t("kitchen.loading")}
            </p>
          )}
        </CardContent>
      </Card>
    </main>
  );
}

export default Kitchen;
