import { useCallback, useEffect, useState } from "react";
import { AlertCircle, CheckCircle2, RefreshCw } from "lucide-react";
import {
  ManagerReports,
  type HourlySalesRow,
  type ProductUsageRow,
  type RestockReportRow,
  type SalesReportRow,
} from "../components/ManagerReports";
import { Button } from "../components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "../components/ui/card";
import { apiFetch } from "../lib/api";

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

interface Order {
  orderId: number;
  orderStatus: string;
  createdAt: string;
  updatedAt: string;
  paymentMethod: string;
  orderTotal: number;
}

// Connect report data here when the reporting API is ready.
const salesReportRows: SalesReportRow[] = [];
const productUsageRows: ProductUsageRow[] = [];
const restockReportRows: RestockReportRow[] = [];
const hourlySalesRows: HourlySalesRow[] = [];

function Manager() {
  const [ingredients, setIngredients] = useState<Ingredient[]>([]);
  const [prices, setPrices] = useState<Record<number, string>>({});
  const [orders, setOrders] = useState<Order[]>([]);
  const [orderCount, setOrderCount] = useState(10);
  const [error, setError] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [isRefreshing, setIsRefreshing] = useState(false);

  const fetchIngredients = useCallback(async () => {
    try {
      const res = await apiFetch("/ingredients", {}, { role: "manager" });
      if (!res.ok) throw new Error(`${res.status} ${res.statusText}`);
      const data: Ingredient[] = await res.json();
      setIngredients(data);
      const initialPrices: Record<number, string> = {};
      data.forEach((ingredient) => {
        initialPrices[ingredient.ingredientId] = String(ingredient.ingredientCost);
      });
      setPrices(initialPrices);
    } catch (e) {
      console.error("Request failed:", e);
      setError("Failed to load ingredients");
    }
  }, []);

  const fetchOrders = useCallback(async () => {
    try {
      const res = await apiFetch(`/orders?n=${orderCount}`, {}, { role: "manager" });
      if (!res.ok) throw new Error(`${res.status} ${res.statusText}`);
      const data = await res.json();
      setOrders(data);
    } catch (e) {
      console.error("Request failed:", e);
      setError("Failed to load orders");
    }
  }, [orderCount]);

  useEffect(() => {
    void fetchIngredients();
    void fetchOrders();
  }, [fetchIngredients, fetchOrders]);

  const refreshAll = useCallback(async () => {
    setIsRefreshing(true);
    setError(null);
    setStatusMessage(null);
    await Promise.all([fetchIngredients(), fetchOrders()]);
    setIsRefreshing(false);
    setStatusMessage("Dashboard data refreshed.");
  }, [fetchIngredients, fetchOrders]);

  // Alt + R refreshes manager dashboard data
  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.altKey && !event.ctrlKey && !event.metaKey && event.key.toLowerCase() === "r") {
        event.preventDefault();
        void refreshAll();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [refreshAll]);

  const handlePriceChange = (ingredientId: number, value: string) => {
    setPrices((prev) => ({ ...prev, [ingredientId]: value }));
  };

  const handleSavePrice = async (ingredient: Ingredient) => {
    const newCost = Number(prices[ingredient.ingredientId]);
    if (Number.isNaN(newCost) || newCost < 0) {
      setError(`Invalid price for ${ingredient.ingredientName}`);
      return;
    }
    setError(null);
    setStatusMessage(null);
    try {
      const res = await apiFetch(
        `/ingredients/${ingredient.ingredientId}`,
        {
          method: "PUT",
          body: JSON.stringify({ ingredientCost: newCost }),
        },
        { role: "manager" },
      );
      if (!res.ok) throw new Error(`${res.status} ${res.statusText}`);
      await fetchIngredients();
      setStatusMessage(
        `Saved price of $${newCost.toFixed(2)} for ${ingredient.ingredientName}.`,
      );
    } catch (e) {
      console.error("Request failed:", e);
      setError(`Failed to update price for ${ingredient.ingredientName}`);
    }
  };

  const totalSales = orders.reduce((total, order) => total + order.orderTotal, 0);

  return (
    <main id="main-content" tabIndex={-1} className="min-h-full w-full bg-background p-4">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-foreground">Manager Dashboard</h1>
          <p className="text-sm text-muted-foreground">
            Prices, recent orders, and sales overview
          </p>
        </div>
        <Button variant="outline" onClick={refreshAll} disabled={isRefreshing}>
          <RefreshCw className={isRefreshing ? "animate-spin" : ""} aria-hidden="true" />
          Refresh
        </Button>
      </div>

      {error && (
        <div
          role="alert"
          aria-live="assertive"
          className="mb-4 flex items-center gap-2 rounded-lg border border-destructive/40 bg-destructive/10 p-3 text-sm font-medium text-destructive"
        >
          <AlertCircle className="size-4 shrink-0" aria-hidden="true" />
          <span>Error: {error}</span>
        </div>
      )}

      {statusMessage && (
        <div
          role="status"
          aria-live="polite"
          className="mb-4 flex items-center gap-2 rounded-lg border border-green-700/40 bg-green-50 p-3 text-sm font-medium text-green-900"
        >
          <CheckCircle2 className="size-4 shrink-0" aria-hidden="true" />
          <span>{statusMessage}</span>
        </div>
      )}

      <section aria-labelledby="manager-overview-heading" className="mb-4 grid gap-4 sm:grid-cols-3">
        <h2 id="manager-overview-heading" className="sr-only">
          Sales overview
        </h2>
        <Card>
          <CardContent className="pt-0">
            <p className="text-sm font-medium text-muted-foreground">Recent orders</p>
            <p className="mt-1 text-2xl font-bold text-foreground">{orders.length}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-0">
            <p className="text-sm font-medium text-muted-foreground">Recent sales</p>
            <p className="mt-1 text-2xl font-bold text-foreground">${totalSales.toFixed(2)}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-0">
            <p className="text-sm font-medium text-muted-foreground">Priced items</p>
            <p className="mt-1 text-2xl font-bold text-foreground">{ingredients.length}</p>
          </CardContent>
        </Card>
      </section>

      <div className="grid gap-4 xl:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)]">
        <Card>
          <CardHeader>
            <CardTitle as="h2">Item Prices</CardTitle>
            <CardDescription>Update ingredient costs</CardDescription>
          </CardHeader>
          <CardContent>
            <ul className="grid gap-2">
              {ingredients.map((ingredient) => (
                <li
                  key={ingredient.ingredientId}
                  className="flex flex-wrap items-center gap-3 rounded-lg border border-border p-3"
                >
                  <label
                    htmlFor={`price-${ingredient.ingredientId}`}
                    className="min-w-0 flex-1 truncate text-base font-medium text-foreground"
                  >
                    {ingredient.ingredientName}
                  </label>
                  <div className="flex items-center gap-1.5">
                    <span className="text-sm font-medium text-muted-foreground" aria-hidden="true">
                      $
                    </span>
                    <input
                      id={`price-${ingredient.ingredientId}`}
                      className="h-10 w-24 rounded-lg border border-input bg-background px-2.5 text-base text-foreground outline-none focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-ring"
                      type="number"
                      min="0"
                      step="0.01"
                      value={prices[ingredient.ingredientId] ?? ""}
                      onChange={(event) =>
                        handlePriceChange(ingredient.ingredientId, event.target.value)
                      }
                      aria-label={`${ingredient.ingredientName} price in dollars`}
                    />
                  </div>
                  <Button
                    size="sm"
                    aria-label={`Save price for ${ingredient.ingredientName}`}
                    onClick={() => handleSavePrice(ingredient)}
                  >
                    Save
                  </Button>
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle as="h2">Orders</CardTitle>
            <CardDescription>Review the latest customer orders</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="mb-3 flex flex-wrap items-center gap-2">
              <label htmlFor="order-count" className="text-sm font-medium text-foreground">
                Number of recent orders
              </label>
              <input
                id="order-count"
                className="h-10 w-20 rounded-lg border border-input bg-background px-2.5 text-base text-foreground outline-none focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-ring"
                type="number"
                min="1"
                value={orderCount}
                onChange={(event) => setOrderCount(Math.max(1, Number(event.target.value)))}
              />
              <Button className="ml-auto" variant="secondary" size="sm" onClick={fetchOrders}>
                Refresh Orders
              </Button>
            </div>

            {orders.length > 0 ? (
              <ul className="grid gap-2">
                {orders.map((order) => (
                  <li
                    key={order.orderId}
                    className="grid gap-2 rounded-lg border border-border p-3 sm:grid-cols-[auto_1fr_auto] sm:items-center"
                  >
                    <div>
                      <h3 className="text-base font-semibold text-foreground">
                        Order #{order.orderId}
                      </h3>
                      <p className="text-sm text-muted-foreground">{order.createdAt}</p>
                    </div>
                    <div>
                      <p className="text-base capitalize text-foreground">{order.orderStatus}</p>
                      <p className="text-sm capitalize text-muted-foreground">
                        {order.paymentMethod.replaceAll("_", " ")}
                      </p>
                    </div>
                    <p className="text-base font-semibold text-foreground sm:text-right">
                      ${order.orderTotal.toFixed(2)}
                    </p>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="py-8 text-center text-base text-muted-foreground">
                No orders to show.
              </p>
            )}
          </CardContent>
        </Card>
      </div>

      <ManagerReports
        salesRows={salesReportRows}
        productUsageRows={productUsageRows}
        restockRows={restockReportRows}
        hourlySalesRows={hourlySalesRows}
      />
    </main>
  );
}

export default Manager;
