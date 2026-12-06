import { useCallback, useEffect, useState } from "react";
import { AlertCircle, CheckCircle2, RefreshCw } from "lucide-react";
import { ManagerReports } from "../components/ManagerReports";
import { CollapsibleCard } from "../components/CollapsibleCard";
import { Button } from "../components/ui/button";
import { Card, CardContent } from "../components/ui/card";
import { apiFetch } from "../lib/api";

interface MenuItem {
  menuItemId: number;
  menuItemName: string;
  premiumCharge: number;
  isActive: boolean;
  menuItemType: string;
}

interface Order {
  orderId: number;
  orderStatus: string;
  createdAt: string;
  updatedAt: string;
  paymentMethod: string;
  orderTotal: number;
  rewardsSpent?: number;
}

const orderDateFormatter = new Intl.DateTimeFormat("en-US", {
  month: "short",
  day: "numeric",
  year: "numeric",
  hour: "numeric",
  minute: "2-digit",
  timeZone: "America/Chicago",
  timeZoneName: "short",
});

function formatOrderDateTime(timestamp: string) {
  const normalizedTimestamp = timestamp
    .replace(" ", "T")
    .replace(/(\.\d{3})\d+/, "$1")
    .replace(/([+-]\d{2})$/, "$1:00");
  const date = new Date(normalizedTimestamp);
  if (Number.isNaN(date.getTime())) {
    return { label: timestamp, dateTime: undefined };
  }
  return {
    label: orderDateFormatter.format(date),
    dateTime: date.toISOString(),
  };
}

function formatPaymentMethod(order: Order) {
  const paymentMethod = order.paymentMethod.replaceAll("_", " ");
  if ((order.rewardsSpent ?? 0) <= 0) return paymentMethod;
  return order.orderTotal > 0 ? `${paymentMethod} + Rewards` : "Rewards";
}

function Manager() {
  const [menuItems, setMenuItems] = useState<MenuItem[]>([]);
  const [prices, setPrices] = useState<Record<number, string>>({});
  const [orders, setOrders] = useState<Order[]>([]);
  const [orderCount, setOrderCount] = useState(10);
  const [error, setError] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [isRefreshing, setIsRefreshing] = useState(false);

  const fetchMenuItems = useCallback(async () => {
    try {
      const res = await apiFetch("/menu", {}, { role: "manager" });
      if (!res.ok) throw new Error(`${res.status} ${res.statusText}`);
      const data: MenuItem[] = await res.json();
      setMenuItems(data);
      const initialPrices: Record<number, string> = {};
      data.forEach((menuItem) => {
        initialPrices[menuItem.menuItemId] = String(menuItem.premiumCharge);
      });
      setPrices(initialPrices);
    } catch (e) {
      console.error("Request failed:", e);
      setError("Failed to load menu items");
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
    void fetchMenuItems();
    void fetchOrders();
  }, [fetchMenuItems, fetchOrders]);

  const refreshAll = useCallback(async () => {
    setIsRefreshing(true);
    setError(null);
    setStatusMessage(null);
    await Promise.all([fetchMenuItems(), fetchOrders()]);
    setIsRefreshing(false);
    setStatusMessage("Dashboard data refreshed.");
  }, [fetchMenuItems, fetchOrders]);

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

  const handlePriceChange = (menuItemId: number, value: string) => {
    setPrices((prev) => ({ ...prev, [menuItemId]: value }));
  };

  const handleSavePrice = async (menuItem: MenuItem) => {
    const premiumCharge = Number(prices[menuItem.menuItemId]);
    if (Number.isNaN(premiumCharge) || premiumCharge < 0) {
      setError(`Invalid price for ${menuItem.menuItemName}`);
      return;
    }
    setError(null);
    setStatusMessage(null);
    try {
      const res = await apiFetch(
        `/menu/${menuItem.menuItemId}`,
        {
          method: "PUT",
          body: JSON.stringify({ premiumCharge }),
        },
        { role: "manager" },
      );
      if (!res.ok) throw new Error(`${res.status} ${res.statusText}`);
      await fetchMenuItems();
      setStatusMessage(
        `Saved premium charge of $${premiumCharge.toFixed(2)} for ${menuItem.menuItemName}.`,
      );
    } catch (e) {
      console.error("Request failed:", e);
      setError(`Failed to update price for ${menuItem.menuItemName}`);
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
            <p className="mt-1 text-2xl font-bold text-foreground">{menuItems.length}</p>
          </CardContent>
        </Card>
      </section>

      <div className="mb-6">
        <ManagerReports />
      </div>

      <CollapsibleCard
        title="Menu and Order Management"
        description="Manage menu item prices and review recent orders"
        headingLevel="h2"
        defaultOpen
      >
        <div className="grid gap-4 xl:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)]">
          <CollapsibleCard
            title="Menu Item Prices"
            description="Update menu item premium charges"
            headingLevel="h3"
            defaultOpen
          >
          {menuItems.length > 0 ? (
            <ul className="grid gap-2">
              {menuItems.map((menuItem) => (
                <li
                  key={menuItem.menuItemId}
                  className="flex flex-wrap items-center gap-3 rounded-lg border border-border p-3"
                >
                  <label
                    htmlFor={`price-${menuItem.menuItemId}`}
                    className="min-w-0 flex-1 truncate text-base font-medium text-foreground"
                  >
                    {menuItem.menuItemName}
                  </label>
                  <div className="flex items-center gap-1.5">
                    <span className="text-sm font-medium text-muted-foreground" aria-hidden="true">
                      $
                    </span>
                    <input
                      id={`price-${menuItem.menuItemId}`}
                      className="h-10 w-24 rounded-lg border border-input bg-background px-2.5 text-base text-foreground outline-none focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-ring"
                      type="number"
                      min="0"
                      step="0.01"
                      value={prices[menuItem.menuItemId] ?? ""}
                      onChange={(event) =>
                        handlePriceChange(menuItem.menuItemId, event.target.value)
                      }
                      aria-label={`${menuItem.menuItemName} premium charge in dollars`}
                    />
                  </div>
                  <Button
                    size="sm"
                    aria-label={`Save premium charge for ${menuItem.menuItemName}`}
                    onClick={() => handleSavePrice(menuItem)}
                  >
                    Save
                  </Button>
                </li>
              ))}
            </ul>
          ) : (
            <p className="py-8 text-center text-base text-muted-foreground">
              No menu items to show.
            </p>
          )}
          </CollapsibleCard>

          <CollapsibleCard
            title="Order History"
            description="Review the latest customer orders"
            headingLevel="h3"
            defaultOpen
          >
          <div>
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
                {orders.map((order) => {
                  const createdAt = formatOrderDateTime(order.createdAt);
                  return (
                    <li
                      key={order.orderId}
                      className="grid gap-2 rounded-lg border border-border p-3 sm:grid-cols-[auto_1fr_auto] sm:items-center"
                    >
                      <div>
                        <h4 className="text-base font-semibold text-foreground">
                          Order #{order.orderId}
                        </h4>
                        <time
                          dateTime={createdAt.dateTime}
                          className="text-sm text-muted-foreground"
                        >
                          {createdAt.label}
                        </time>
                      </div>
                      <div>
                        <p className="text-base capitalize text-foreground">{order.orderStatus}</p>
                        <p className="text-sm capitalize text-muted-foreground">
                          {formatPaymentMethod(order)}
                        </p>
                      </div>
                      <p className="text-base font-semibold text-foreground sm:text-right">
                        ${order.orderTotal.toFixed(2)}
                      </p>
                    </li>
                  );
                })}
              </ul>
            ) : (
              <p className="py-8 text-center text-base text-muted-foreground">
                No orders to show.
              </p>
            )}
          </div>
          </CollapsibleCard>
        </div>
      </CollapsibleCard>
    </main>
  );
}

export default Manager;
