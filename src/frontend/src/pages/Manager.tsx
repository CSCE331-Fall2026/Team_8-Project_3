import { useCallback, useEffect, useState } from "react";
import { AlertCircle, CheckCircle2, Eye, EyeOff, RefreshCw } from "lucide-react";
import { AddMenuItemForm } from "../components/AddMenuItemForm";
import { ManagerReports } from "../components/ManagerReports";
import { RestockInventory } from "../components/RestockInventory";
import { CollapsibleCard } from "../components/CollapsibleCard";
import { Button } from "../components/ui/button";
import { Card, CardContent } from "../components/ui/card";
import { useTranslation } from "react-i18next";
import type { TFunction } from "i18next";
import { apiFetch } from "../lib/api";
import i18n from "../lib/i18n";
import { useMenuText } from "../lib/useMenuText";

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

function formatPaymentMethod(order: Order, t: TFunction) {
  const paymentMethod = t(`paymentMethod.${order.paymentMethod.toLowerCase()}`, {
    defaultValue: order.paymentMethod.replaceAll("_", " "),
  });
  if ((order.rewardsSpent ?? 0) <= 0) return paymentMethod;
  return order.orderTotal > 0
    ? t("manager.withRewards", { method: paymentMethod })
    : t("manager.rewards");
}

function Manager() {
  const { t } = useTranslation();
  const { price, itemName } = useMenuText();
  const [menuItems, setMenuItems] = useState<MenuItem[]>([]);
  const [prices, setPrices] = useState<Record<number, string>>({});
  const [orders, setOrders] = useState<Order[]>([]);
  const [orderCount, setOrderCount] = useState(10);
  const [error, setError] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [togglingId, setTogglingId] = useState<number | null>(null);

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
      setError(i18n.t("manager.menuLoadFailed"));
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
      setError(i18n.t("manager.ordersLoadFailed"));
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
    setStatusMessage(i18n.t("manager.refreshed"));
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
      setError(t("manager.invalidPrice", { name: itemName(menuItem.menuItemName) }));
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
        t("manager.savedPrice", { price: price(premiumCharge), name: itemName(menuItem.menuItemName) }),
      );
    } catch (e) {
      console.error("Request failed:", e);
      setError(t("manager.priceUpdateFailed", { name: itemName(menuItem.menuItemName) }));
    }
  };

  // Inactive items stay in GET /menu for the manager; the order screens filter them out
  const handleToggleActive = async (menuItem: MenuItem) => {
    const name = itemName(menuItem.menuItemName);
    const nextActive = !menuItem.isActive;
    setError(null);
    setStatusMessage(null);
    setTogglingId(menuItem.menuItemId);
    try {
      const res = await apiFetch(
        `/menu/${menuItem.menuItemId}`,
        {
          method: "PUT",
          body: JSON.stringify({ isActive: nextActive }),
        },
        { role: "manager" },
      );
      if (!res.ok) throw new Error(`${res.status} ${res.statusText}`);
      setMenuItems((prev) =>
        prev.map((row) =>
          row.menuItemId === menuItem.menuItemId ? { ...row, isActive: nextActive } : row,
        ),
      );
      setStatusMessage(t(nextActive ? "manager.activated" : "manager.deactivated", { name }));
    } catch (e) {
      console.error("Request failed:", e);
      setError(t("manager.activeUpdateFailed", { name }));
    } finally {
      setTogglingId(null);
    }
  };

  const totalSales = orders.reduce((total, order) => total + order.orderTotal, 0);

  return (
    <main id="main-content" tabIndex={-1} className="min-h-full w-full bg-background p-4">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-foreground">{t("manager.title")}</h1>
          <p className="text-sm text-muted-foreground">
            {t("manager.subtitle")}
          </p>
        </div>
        <Button variant="outline" onClick={refreshAll} disabled={isRefreshing}>
          <RefreshCw className={isRefreshing ? "animate-spin" : ""} aria-hidden="true" />
          {t("manager.refresh")}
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
          {t("manager.salesOverview")}
        </h2>
        <Card>
          <CardContent className="pt-0">
            <p className="text-sm font-medium text-muted-foreground">{t("manager.recentOrders")}</p>
            <p className="mt-1 text-2xl font-bold text-foreground">{orders.length}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-0">
            <p className="text-sm font-medium text-muted-foreground">{t("manager.recentSales")}</p>
            <p className="mt-1 text-2xl font-bold text-foreground">{price(totalSales)}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-0">
            <p className="text-sm font-medium text-muted-foreground">{t("manager.pricedItems")}</p>
            <p className="mt-1 text-2xl font-bold text-foreground">{menuItems.length}</p>
          </CardContent>
        </Card>
      </section>

      <div className="mb-6">
        <ManagerReports />
      </div>

      <CollapsibleCard
        title={t("manager.managementTitle")}
        description={t("manager.managementDescription")}
        headingLevel="h2"
        defaultOpen
      >
        <div className="grid gap-4">
          <AddMenuItemForm
            onCreated={(name) => {
              setError(null);
              setStatusMessage(t("addItem.created", { name }));
              void fetchMenuItems();
            }}
          />
            <CollapsibleCard
              title={t("manager.pricesTitle")}
              description={t("manager.pricesDescription")}
              headingLevel="h3"
              defaultOpen
            >
            <div className="grid gap-6">
            <section aria-labelledby="menu-items-heading" className="grid gap-3">
              <div>
                <h4 id="menu-items-heading" className="text-base font-semibold text-foreground">
                  {t("manager.menuItemsHeading")}
                </h4>
                <p className="text-sm text-muted-foreground">{t("manager.menuItemsDescription")}</p>
              </div>
            {menuItems.length > 0 ? (
              <ul className="grid gap-2">
                {menuItems.map((menuItem) => (
                  <li
                    key={menuItem.menuItemId}
                    className={`flex flex-wrap items-center gap-3 rounded-lg border p-3 ${
                      menuItem.isActive ? "border-border" : "border-dashed border-border bg-muted/40"
                    }`}
                  >
                    <div className="min-w-0 flex-1">
                      <label
                        htmlFor={`price-${menuItem.menuItemId}`}
                        className={`block truncate text-base font-medium ${
                          menuItem.isActive ? "text-foreground" : "text-muted-foreground"
                        }`}
                      >
                        {itemName(menuItem.menuItemName)}
                      </label>
                      {!menuItem.isActive && (
                        <span className="text-sm text-muted-foreground">{t("manager.hiddenBadge")}</span>
                      )}
                    </div>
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
                        aria-label={t("manager.priceInputLabel", { name: itemName(menuItem.menuItemName) })}
                      />
                    </div>
                    <Button
                      size="sm"
                      aria-label={t("manager.savePriceFor", { name: itemName(menuItem.menuItemName) })}
                      onClick={() => handleSavePrice(menuItem)}
                    >
                      {t("manager.save")}
                    </Button>
                    <Button
                      size="sm"
                      variant={menuItem.isActive ? "outline" : "secondary"}
                      aria-pressed={menuItem.isActive}
                      aria-label={t("manager.availabilityFor", { name: itemName(menuItem.menuItemName) })}
                      disabled={togglingId === menuItem.menuItemId}
                      onClick={() => handleToggleActive(menuItem)}
                    >
                      {menuItem.isActive ? <Eye aria-hidden="true" /> : <EyeOff aria-hidden="true" />}
                      {menuItem.isActive ? t("manager.active") : t("manager.inactive")}
                    </Button>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="py-8 text-center text-base text-muted-foreground">
                {t("manager.noMenuItems")}
              </p>
            )}
            </section>
            <RestockInventory />
            </div>
            </CollapsibleCard>

            <CollapsibleCard
              title={t("manager.historyTitle")}
              description={t("manager.historyDescription")}
              headingLevel="h3"
              defaultOpen
            >
            <div>
              <div className="mb-3 flex flex-wrap items-center gap-2">
                <label htmlFor="order-count" className="text-sm font-medium text-foreground">
                  {t("manager.orderCount")}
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
                  {t("manager.refreshOrders")}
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
                            {t("manager.orderNumber", { id: order.orderId })}
                          </h4>
                          <time
                            dateTime={createdAt.dateTime}
                            className="text-sm text-muted-foreground"
                          >
                            {createdAt.label}
                          </time>
                        </div>
                        <div>
                          <p className="text-base capitalize text-foreground">
                            {t(`orderStatus.${order.orderStatus.toLowerCase()}`, { defaultValue: order.orderStatus })}
                          </p>
                          <p className="text-sm capitalize text-muted-foreground">
                            {formatPaymentMethod(order, t)}
                          </p>
                        </div>
                        <p className="text-base font-semibold text-foreground sm:text-right">
                          {price(order.orderTotal)}
                        </p>
                      </li>
                    );
                  })}
                </ul>
              ) : (
                <p className="py-8 text-center text-base text-muted-foreground">
                  {t("manager.noOrders")}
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
