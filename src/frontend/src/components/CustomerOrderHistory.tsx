import { useEffect, useState } from "react";
import { AlertCircle, History, Receipt } from "lucide-react";
import { useTranslation } from "react-i18next";
import { apiFetch } from "../lib/api";
import i18n from "../lib/i18n";
import { useMenuText } from "../lib/useMenuText";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "./ui/card";

interface OrderLine {
  comboName: string;
  quantity: number;
  paidWithRewards: boolean;
  items: string[];
}

interface CustomerOrder {
  orderId: number;
  createdAt: string;
  orderStatus: string;
  orderTotal: number;
  rewardsEarned: number;
  rewardsSpent: number;
  lines: OrderLine[];
}

// The backend sends timestamps as text ("2026-12-05 14:03:22-06"); only the date part is shown
const datePart = (value: string) => value.slice(0, 10);

export function CustomerOrderHistory({ currentPoints }: { currentPoints: number }) {
  const { t } = useTranslation();
  const { price, points, itemName } = useMenuText();
  const [orders, setOrders] = useState<CustomerOrder[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    (async () => {
      try {
        const res = await apiFetch("/orders/mine?n=20", {}, { role: "customer" });
        if (!res.ok) throw new Error(`${res.status} ${res.statusText}`);
        setOrders(await res.json());
      } catch (e) {
        console.error("Request failed:", e);
        // i18n.t keeps this mount-only effect free of dependencies
        setError(i18n.t("history.loadFailed"));
      } finally {
        setIsLoading(false);
      }
    })();
  }, []);

  const comboName = (name: string) => t(`comboNames.${name}`, { defaultValue: name });

  // "Orange Chicken, Orange Chicken, Chow Mein" -> "2× Orange Chicken, Chow Mein"
  const summarizeItems = (names: string[]) => {
    const counts = new Map<string, number>();
    for (const name of names) counts.set(name, (counts.get(name) ?? 0) + 1);
    return [...counts]
      .map(([name, count]) =>
        count > 1
          ? t("history.lineQuantity", { count, name: itemName(name) })
          : itemName(name),
      )
      .join(", ");
  };

  // Orders are newest first, so each order's balance is the current balance minus
  // the net points of every newer order
  const balancesAfter = orders.reduce<number[]>((balances, _order, index) => {
    const newer = orders[index - 1];
    balances.push(
      index === 0 ? currentPoints : balances[index - 1] - (newer.rewardsEarned - newer.rewardsSpent),
    );
    return balances;
  }, []);
  const pointsRows = orders
    .map((order, index) => ({ ...order, balanceAfter: balancesAfter[index] }))
    .filter((row) => row.rewardsEarned > 0 || row.rewardsSpent > 0);

  const status = isLoading ? (
    <p role="status" aria-live="polite" className="py-4 text-base text-muted-foreground">
      {t("history.loading")}
    </p>
  ) : error ? (
    <p
      role="alert"
      aria-live="assertive"
      className="flex items-center gap-2 rounded-lg border border-destructive/40 bg-destructive/10 p-3 text-sm font-medium text-destructive"
    >
      <AlertCircle className="size-4 shrink-0" aria-hidden="true" />
      <span>{t("errors.prefix", { message: error })}</span>
    </p>
  ) : null;

  return (
    <>
      <Card>
        <CardHeader>
          <CardTitle as="h2" className="flex items-center gap-2">
            <Receipt className="size-5" aria-hidden="true" />
            {t("history.pastOrders")}
          </CardTitle>
          <CardDescription>{t("history.pastOrdersDescription")}</CardDescription>
        </CardHeader>
        <CardContent>
          {status ??
            (orders.length === 0 ? (
              <p className="py-4 text-base text-muted-foreground">{t("history.noOrders")}</p>
            ) : (
              <ul className="grid gap-2">
                {orders.map((order) => (
                  <li key={order.orderId} className="grid gap-1.5 rounded-lg border border-border p-3">
                    <div className="flex flex-wrap items-baseline justify-between gap-2">
                      <h3 className="text-base font-semibold text-foreground">
                        {t("history.orderHeading", { id: order.orderId })}
                      </h3>
                      <span className="text-base font-semibold text-foreground">
                        {price(order.orderTotal)}
                      </span>
                    </div>
                    <p className="text-sm text-muted-foreground">
                      <time dateTime={datePart(order.createdAt)}>{datePart(order.createdAt)}</time>
                      {" · "}
                      {t(`orderStatus.${order.orderStatus.toLowerCase()}`, {
                        defaultValue: order.orderStatus,
                      })}
                    </p>
                    <ul className="grid gap-0.5 text-sm text-foreground">
                      {order.lines.map((line, index) => {
                        const name =
                          line.quantity > 1
                            ? t("history.lineQuantity", {
                                count: line.quantity,
                                name: comboName(line.comboName),
                              })
                            : comboName(line.comboName);
                        return (
                          <li key={index}>
                            <span className="font-medium">{name}</span>
                            {line.paidWithRewards && (
                              <span className="text-muted-foreground">
                                {" "}
                                ({t("history.paidWithPoints")})
                              </span>
                            )}
                            {line.items.length > 0 && <>: {summarizeItems(line.items)}</>}
                          </li>
                        );
                      })}
                    </ul>
                    {(order.rewardsEarned > 0 || order.rewardsSpent > 0) && (
                      <p className="flex flex-wrap gap-x-2 text-sm font-medium">
                        {order.rewardsEarned > 0 && (
                          <span className="text-green-800">
                            {t("history.pointsEarned", { count: order.rewardsEarned })}
                          </span>
                        )}
                        {order.rewardsEarned > 0 && order.rewardsSpent > 0 && (
                          <span aria-hidden="true" className="text-muted-foreground">·</span>
                        )}
                        {order.rewardsSpent > 0 && (
                          <span className="text-destructive">
                            {t("history.pointsUsed", { count: order.rewardsSpent })}
                          </span>
                        )}
                      </p>
                    )}
                  </li>
                ))}
              </ul>
            ))}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle as="h2" className="flex items-center gap-2">
            <History className="size-5" aria-hidden="true" />
            {t("history.pointsHistory")}
          </CardTitle>
          <CardDescription>{t("history.pointsHistoryDescription")}</CardDescription>
        </CardHeader>
        <CardContent>
          {status ??
            (pointsRows.length === 0 ? (
              <p className="py-4 text-base text-muted-foreground">{t("history.noPointsHistory")}</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <caption className="sr-only">{t("history.tableCaption")}</caption>
                  <thead className="border-b border-border text-foreground">
                    <tr>
                      <th scope="col" className="py-2 pr-3 font-semibold">{t("history.date")}</th>
                      <th scope="col" className="py-2 pr-3 font-semibold">{t("history.order")}</th>
                      <th scope="col" className="py-2 pr-3 text-right font-semibold">{t("history.earned")}</th>
                      <th scope="col" className="py-2 pr-3 text-right font-semibold">{t("history.used")}</th>
                      <th scope="col" className="py-2 text-right font-semibold">{t("history.balance")}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {pointsRows.map((row) => (
                      <tr key={row.orderId} className="border-b border-border last:border-0">
                        <td className="py-2 pr-3">{datePart(row.createdAt)}</td>
                        <th scope="row" className="py-2 pr-3 font-normal">
                          {t("history.orderHeading", { id: row.orderId })}
                        </th>
                        <td className="py-2 pr-3 text-right text-green-800">
                          {row.rewardsEarned > 0 ? `+${points(row.rewardsEarned)}` : ""}
                        </td>
                        <td className="py-2 pr-3 text-right text-destructive">
                          {row.rewardsSpent > 0 ? `−${points(row.rewardsSpent)}` : ""}
                        </td>
                        <td className="py-2 text-right font-semibold">{points(row.balanceAfter)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ))}
        </CardContent>
      </Card>
    </>
  );
}
