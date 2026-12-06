import {
  AlertCircle,
  AlertTriangle,
  BarChart3,
  PackageSearch,
  RefreshCw,
} from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { apiFetch } from "../lib/api";
import { CollapsibleCard } from "./CollapsibleCard";
import { Button } from "./ui/button";

export type StorageType = "pantry" | "freezer" | "refrigerator";

export interface ReportDateRange {
  startDate: string;
  endDate: string;
}

export interface SalesReportRow {
  categoryName: string;
  quantitySold: number;
}

export interface ProductUsageRow {
  itemName: string;
  storageType: StorageType;
  quantityUsed: number;
  unit: string;
}

export interface RestockReportRow {
  itemName: string;
  storageType: StorageType;
  quantityInStock: number;
  minimumThreshold: number;
  unit: string;
  shelfLifeDays: number;
  expiresOn?: string;
}

export interface HourlySalesRow {
  hour: string;
  orderCount: number;
  salesTotal: number;
}

const storageTypes: Array<StorageType | "all"> = [
  "all",
  "pantry",
  "freezer",
  "refrigerator",
];

const today = () => {
  const dateParts = new Intl.DateTimeFormat("en-US", {
    timeZone: "America/Chicago",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date());
  const part = (type: string) => dateParts.find((datePart) => datePart.type === type)?.value ?? "";
  return `${part("year")}-${part("month")}-${part("day")}`;
};

const fieldClass =
  "min-h-10 rounded-lg border border-input bg-background px-3 py-1.5 text-base text-foreground outline-none focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-ring";

function formatStorageType(storageType: string) {
  return storageType.charAt(0).toUpperCase() + storageType.slice(1);
}

function StorageFilter({
  id,
  value,
  onChange,
}: {
  id: string;
  value: StorageType | "all";
  onChange: (value: StorageType | "all") => void;
}) {
  return (
    <label className="grid gap-1 text-sm font-medium text-foreground" htmlFor={id}>
      Storage type
      <select
        id={id}
        className={fieldClass}
        value={value}
        onChange={(event) => onChange(event.target.value as StorageType | "all")}
      >
        {storageTypes.map((storageType) => (
          <option key={storageType} value={storageType}>
            {storageType === "all"
              ? "All storage types"
              : formatStorageType(storageType)}
          </option>
        ))}
      </select>
    </label>
  );
}

function DateRangeFields({
  prefix,
  startDate,
  endDate,
  onStartDateChange,
  onEndDateChange,
}: {
  prefix: string;
  startDate: string;
  endDate: string;
  onStartDateChange: (value: string) => void;
  onEndDateChange: (value: string) => void;
}) {
  return (
    <>
      <label
        className="grid gap-1 text-sm font-medium text-foreground"
        htmlFor={`${prefix}-start`}
      >
        From
        <input
          id={`${prefix}-start`}
          type="date"
          className={fieldClass}
          value={startDate}
          onChange={(event) => onStartDateChange(event.target.value)}
        />
      </label>
      <label
        className="grid gap-1 text-sm font-medium text-foreground"
        htmlFor={`${prefix}-end`}
      >
        To
        <input
          id={`${prefix}-end`}
          type="date"
          className={fieldClass}
          value={endDate}
          onChange={(event) => onEndDateChange(event.target.value)}
        />
      </label>
    </>
  );
}

function EmptyReport({
  icon,
  children,
}: {
  icon: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <div className="flex min-h-40 flex-col items-center justify-center rounded-lg border border-dashed border-border bg-muted/30 p-5 text-center">
      <div className="mb-2 text-muted-foreground" aria-hidden="true">
        {icon}
      </div>
      <p className="text-sm text-muted-foreground">{children}</p>
    </div>
  );
}

function SalesReport({
  rows,
  startDate,
  endDate,
  loading,
  onStartDateChange,
  onEndDateChange,
  onGenerate,
}: {
  rows: SalesReportRow[];
  startDate: string;
  endDate: string;
  loading: boolean;
  onStartDateChange: (value: string) => void;
  onEndDateChange: (value: string) => void;
  onGenerate: () => void;
}) {
  const categories = ["Bowl", "Plate", "Bigger Plate", "Single", "Soda"] as const;
  const quantities = new Map(rows.map((row) => [row.categoryName, row.quantitySold]));
  const chartData = categories.map((categoryName) => ({
    categoryName,
    quantitySold: quantities.get(categoryName) ?? 0,
  }));
  const maximumQuantity = Math.max(0, ...chartData.map((row) => row.quantitySold));
  const axisMaximum = Math.max(4, Math.ceil(maximumQuantity / 4) * 4);
  const chart = { width: 640, height: 336, left: 68, right: 20, top: 28, bottom: 64 };
  const plotWidth = chart.width - chart.left - chart.right;
  const plotHeight = chart.height - chart.top - chart.bottom;
  const categoryWidth = plotWidth / chartData.length;
  const barWidth = categoryWidth * 0.56;
  const yFor = (value: number) =>
    chart.top + plotHeight - (value / axisMaximum) * plotHeight;
  const salesSummary = chartData
    .map((row) => `${row.categoryName}: ${row.quantitySold}`)
    .join(", ");

  return (
    <CollapsibleCard
      title="Sales Report"
      description="Items sold by category over a selected time window"
      headingLevel="h3"
      defaultOpen
    >
      <div className="grid gap-4">
        <div className="grid gap-3 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
          <DateRangeFields
            prefix="sales-report"
            startDate={startDate}
            endDate={endDate}
            onStartDateChange={onStartDateChange}
            onEndDateChange={onEndDateChange}
          />
          <Button type="button" onClick={onGenerate} disabled={loading || !startDate || !endDate}>
            {loading ? "Generating..." : "Generate"}
          </Button>
        </div>
        {loading ? (
          <p
            role="status"
            aria-live="polite"
            className="py-8 text-center text-base text-muted-foreground"
          >
            Loading sales report...
          </p>
        ) : (
          <div className="grid gap-2">
            <p className="mb-3 text-sm font-medium text-muted-foreground">
              Number of items sold
            </p>
            {maximumQuantity === 0 && (
              <p className="text-sm text-muted-foreground">
                No matching paid sales were found for this date range.
              </p>
            )}
            <div className="overflow-x-auto">
              <svg
                role="img"
                aria-label={`Bar chart of items sold by category (${salesSummary})`}
                viewBox={`0 0 ${chart.width} ${chart.height}`}
                className="h-auto min-w-[32rem] w-full text-muted-foreground"
              >
                <title>Items sold by category</title>
                <desc>
                  Bar chart of items sold by category from {startDate} to {endDate}: {salesSummary}.
                </desc>
                {Array.from({ length: 5 }, (_, index) => {
                  const value = (axisMaximum / 4) * index;
                  const y = yFor(value);
                  return (
                    <g key={value}>
                      <line
                        x1={chart.left}
                        x2={chart.width - chart.right}
                        y1={y}
                        y2={y}
                        stroke="currentColor"
                        strokeOpacity="0.3"
                      />
                      <text
                        x={chart.left - 10}
                        y={y + 5}
                        textAnchor="end"
                        className="fill-current text-sm"
                      >
                        {value}
                      </text>
                    </g>
                  );
                })}
                <line
                  x1={chart.left}
                  x2={chart.left}
                  y1={chart.top}
                  y2={chart.top + plotHeight}
                  stroke="currentColor"
                />
                <line
                  x1={chart.left}
                  x2={chart.width - chart.right}
                  y1={chart.top + plotHeight}
                  y2={chart.top + plotHeight}
                  stroke="currentColor"
                />
                <text
                  x="18"
                  y={chart.top + plotHeight / 2}
                  textAnchor="middle"
                  transform={`rotate(-90 18 ${chart.top + plotHeight / 2})`}
                  className="fill-current text-sm"
                >
                  Number of items sold
                </text>
                {chartData.map((row, index) => {
                  const x = chart.left + categoryWidth * index + (categoryWidth - barWidth) / 2;
                  const y = yFor(row.quantitySold);
                  return (
                    <g key={row.categoryName}>
                      <rect
                        x={x}
                        y={y}
                        width={barWidth}
                        height={chart.top + plotHeight - y}
                        rx="4"
                        fill="var(--primary)"
                      >
                        <title>
                          {row.categoryName}: {row.quantitySold} items sold
                        </title>
                      </rect>
                      <text
                        x={x + barWidth / 2}
                        y={Math.max(16, y - 6)}
                        textAnchor="middle"
                        className="fill-foreground text-sm font-semibold"
                      >
                        {row.quantitySold}
                      </text>
                      <text
                        x={x + barWidth / 2}
                        y={chart.height - 24}
                        textAnchor="middle"
                        className="fill-current text-sm"
                      >
                        {row.categoryName}
                      </text>
                    </g>
                  );
                })}
              </svg>
            </div>
            <table className="sr-only">
              <caption>
                Sales report data from {startDate} to {endDate}
              </caption>
              <thead>
                <tr>
                  <th scope="col">Category</th>
                  <th scope="col">Items sold</th>
                </tr>
              </thead>
              <tbody>
                {chartData.map((row) => (
                  <tr key={row.categoryName}>
                    <td>{row.categoryName}</td>
                    <td>{row.quantitySold}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </CollapsibleCard>
  );
}

function ProductUsage({
  rows,
  startDate,
  endDate,
  storageType,
  loading,
  onStartDateChange,
  onEndDateChange,
  onStorageTypeChange,
  onGenerate,
}: {
  rows: ProductUsageRow[];
  startDate: string;
  endDate: string;
  storageType: StorageType | "all";
  loading: boolean;
  onStartDateChange: (value: string) => void;
  onEndDateChange: (value: string) => void;
  onStorageTypeChange: (value: StorageType | "all") => void;
  onGenerate: () => void;
}) {
  const maximumUsage = Math.max(...rows.map((row) => row.quantityUsed), 1);

  return (
    <CollapsibleCard
      title="Product Usage Chart"
      description="Inventory usage by storage type over a selected time window"
      headingLevel="h3"
      defaultOpen
    >
      <div className="grid gap-4">
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-[1fr_1fr_1.2fr_auto] lg:items-end">
          <DateRangeFields
            prefix="usage-report"
            startDate={startDate}
            endDate={endDate}
            onStartDateChange={onStartDateChange}
            onEndDateChange={onEndDateChange}
          />
          <StorageFilter
            id="usage-storage"
            value={storageType}
            onChange={onStorageTypeChange}
          />
          <Button type="button" onClick={onGenerate} disabled={loading || !startDate || !endDate}>
            {loading ? "Generating..." : "Generate"}
          </Button>
        </div>
        {loading ? (
          <p
            role="status"
            aria-live="polite"
            className="py-8 text-center text-base text-muted-foreground"
          >
            Loading product usage...
          </p>
        ) : rows.length === 0 ? (
          <EmptyReport icon={<BarChart3 className="size-6" aria-hidden="true" />}>
            No ingredient usage was found for this date range and storage type.
          </EmptyReport>
        ) : (
          <div className="grid gap-4 lg:grid-cols-2">
            <div
              className="grid content-center gap-3 rounded-lg border border-border p-4"
              aria-hidden="true"
            >
              {rows.map((row) => (
                <div key={`${row.storageType}-${row.itemName}`}>
                  <div className="mb-1 flex justify-between gap-3 text-sm">
                    <span className="truncate font-medium">{row.itemName}</span>
                    <span className="text-muted-foreground">
                      {row.quantityUsed} {row.unit}
                    </span>
                  </div>
                  <div className="h-2.5 overflow-hidden rounded-full border border-border bg-muted">
                    <div
                      className="h-full rounded-full bg-primary"
                      style={{ width: `${(row.quantityUsed / maximumUsage) * 100}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <caption className="sr-only">Product usage breakdown by storage type</caption>
                <thead className="border-b border-border text-foreground">
                  <tr>
                    <th scope="col" className="py-2 pr-3 font-semibold">
                      Item
                    </th>
                    <th scope="col" className="py-2 pr-3 font-semibold">
                      Storage
                    </th>
                    <th scope="col" className="py-2 text-right font-semibold">
                      Used
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((row) => (
                    <tr
                      key={`${row.storageType}-${row.itemName}`}
                      className="border-b border-border last:border-0"
                    >
                      <td className="py-2 pr-3">{row.itemName}</td>
                      <td className="py-2 pr-3">{formatStorageType(row.storageType)}</td>
                      <td className="py-2 text-right">
                        {row.quantityUsed} {row.unit}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>
    </CollapsibleCard>
  );
}

function RestockReport({
  rows,
  storageType,
  loading,
  onStorageTypeChange,
  onGenerate,
}: {
  rows: RestockReportRow[];
  storageType: StorageType | "all";
  loading: boolean;
  onStorageTypeChange: (value: StorageType | "all") => void;
  onGenerate: () => void;
}) {
  return (
    <CollapsibleCard
      title="Restock Report"
      description="Items below minimum stock, grouped by storage and shelf life"
      headingLevel="h3"
      defaultOpen
    >
      <div className="grid gap-4">
        <div className="flex flex-wrap items-end gap-3">
          <StorageFilter
            id="restock-storage"
            value={storageType}
            onChange={onStorageTypeChange}
          />
          <Button type="button" onClick={onGenerate} disabled={loading}>
            {loading ? "Generating..." : "Generate"}
          </Button>
        </div>
        {loading ? (
          <p
            role="status"
            aria-live="polite"
            className="py-8 text-center text-base text-muted-foreground"
          >
            Loading restock report...
          </p>
        ) : rows.length === 0 ? (
          <EmptyReport icon={<PackageSearch className="size-6" aria-hidden="true" />}>
            No low-stock or soon-to-expire items were found for this storage type.
          </EmptyReport>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-180 text-left text-sm">
              <caption className="sr-only">Ingredients requiring restock</caption>
              <thead className="border-b border-border text-foreground">
                <tr>
                  <th scope="col" className="py-2 pr-3 font-semibold">
                    Item
                  </th>
                  <th scope="col" className="py-2 pr-3 font-semibold">
                    Storage
                  </th>
                  <th scope="col" className="py-2 pr-3 text-right font-semibold">
                    In stock
                  </th>
                  <th scope="col" className="py-2 pr-3 text-right font-semibold">
                    Minimum
                  </th>
                  <th scope="col" className="py-2 pr-3 font-semibold">
                    Shelf life
                  </th>
                  <th scope="col" className="py-2 text-right font-semibold">
                    Expires
                  </th>
                </tr>
              </thead>
              <tbody>
                {rows.map((row) => (
                  <tr
                    key={`${row.storageType}-${row.itemName}`}
                    className="border-b border-border last:border-0"
                  >
                    <td className="py-2 pr-3 font-medium">{row.itemName}</td>
                    <td className="py-2 pr-3">{formatStorageType(row.storageType)}</td>
                    <td className="py-2 pr-3 text-right font-semibold text-destructive">
                      <span className="inline-flex items-center gap-1">
                        <AlertTriangle className="size-3.5" aria-hidden="true" />
                        {row.quantityInStock} {row.unit} (Low)
                      </span>
                    </td>
                    <td className="py-2 pr-3 text-right">
                      {row.minimumThreshold} {row.unit}
                    </td>
                    <td className="py-2 pr-3">{row.shelfLifeDays} days</td>
                    <td className="py-2 text-right">{row.expiresOn ?? "Not set"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </CollapsibleCard>
  );
}

function XReport({
  rows,
  loading,
  onGenerate,
}: {
  rows: HourlySalesRow[];
  loading: boolean;
  onGenerate: () => void;
}) {
  const salesByHour = new Map(rows.map((row) => [row.hour, row]));
  const hourlyData = Array.from({ length: 24 }, (_, hour) => {
    const label = `${String(hour).padStart(2, "0")}:00`;
    const row = salesByHour.get(label);
    return {
      hour: label,
      orderCount: row?.orderCount ?? 0,
      salesTotal: row?.salesTotal ?? 0,
    };
  });
  const maxSales = Math.max(1, ...hourlyData.map((row) => row.salesTotal));
  const totalDaySales = hourlyData.reduce((sum, row) => sum + row.salesTotal, 0);
  const totalDayOrders = hourlyData.reduce((sum, row) => sum + row.orderCount, 0);
  const activeHours = hourlyData.filter((row) => row.orderCount > 0 || row.salesTotal > 0);
  const chart = { width: 720, height: 296, left: 82, right: 20, top: 18, bottom: 46 };
  const plotWidth = chart.width - chart.left - chart.right;
  const plotHeight = chart.height - chart.top - chart.bottom;
  const xFor = (index: number) =>
    chart.left + (index / (hourlyData.length - 1)) * plotWidth;
  const yFor = (value: number) =>
    chart.top + plotHeight - (value / maxSales) * plotHeight;
  const linePoints = hourlyData
    .map((row, index) => `${xFor(index)},${yFor(row.salesTotal)}`)
    .join(" ");
  const formatHour = (hour: number) =>
    `${hour % 12 || 12} ${hour < 12 ? "AM" : "PM"}`;

  return (
    <CollapsibleCard
      title="X-Report"
      description="Sales per hour for the current day of operation; rerunning does not change data"
      headingLevel="h3"
      defaultOpen
    >
      <div className="grid gap-4">
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border bg-muted/40 p-3">
          <span className="text-sm font-medium text-foreground">Operating date: {today()}</span>
          <Button
            type="button"
            variant="secondary"
            onClick={onGenerate}
            disabled={loading}
          >
            {loading ? "Running..." : "Run X-Report"}
          </Button>
        </div>
        {loading ? (
          <p
            role="status"
            aria-live="polite"
            className="py-8 text-center text-base text-muted-foreground"
          >
            Loading X-report...
          </p>
        ) : rows.length === 0 ? (
          <EmptyReport icon={<BarChart3 className="size-6" aria-hidden="true" />}>
            No paid orders were found for the current operating date.
          </EmptyReport>
        ) : (
          <div className="grid gap-2">
            <p className="text-sm text-muted-foreground">
              Total today: <strong className="text-foreground">${totalDaySales.toFixed(2)}</strong>{" "}
              across <strong className="text-foreground">{totalDayOrders}</strong> paid{" "}
              {totalDayOrders === 1 ? "order" : "orders"}.
            </p>
            <div className="overflow-x-auto">
              <svg
                role="img"
                aria-label={`Line chart of hourly sales for ${today()}: $${totalDaySales.toFixed(2)} total across ${totalDayOrders} orders`}
                viewBox={`0 0 ${chart.width} ${chart.height}`}
                className="h-auto min-w-[36rem] w-full text-muted-foreground"
              >
                <title>Hourly sales</title>
                <desc>
                  Sales totals for every hour from midnight through 11 PM on {today()}. Total sales
                  are ${totalDaySales.toFixed(2)} across {totalDayOrders} paid orders.
                </desc>
                {Array.from({ length: 5 }, (_, index) => {
                  const value = (maxSales * index) / 4;
                  const y = yFor(value);
                  return (
                    <g key={index}>
                      <line
                        x1={chart.left}
                        x2={chart.width - chart.right}
                        y1={y}
                        y2={y}
                        stroke="currentColor"
                        strokeOpacity="0.3"
                      />
                      <text
                        x={chart.left - 8}
                        y={y + 5}
                        textAnchor="end"
                        className="fill-current text-sm"
                      >
                        ${value.toFixed(2)}
                      </text>
                    </g>
                  );
                })}
                <line
                  x1={chart.left}
                  x2={chart.width - chart.right}
                  y1={chart.top + plotHeight}
                  y2={chart.top + plotHeight}
                  stroke="currentColor"
                />
                <polyline
                  points={linePoints}
                  fill="none"
                  stroke="var(--primary)"
                  strokeWidth="3"
                  strokeLinejoin="round"
                  strokeLinecap="round"
                />
                {hourlyData.map((row, index) => (
                  <circle
                    key={row.hour}
                    cx={xFor(index)}
                    cy={yFor(row.salesTotal)}
                    r="4"
                    fill="var(--primary)"
                  >
                    <title>
                      {row.hour}: ${row.salesTotal.toFixed(2)}, {row.orderCount} orders
                    </title>
                  </circle>
                ))}
                {[0, 6, 12, 18, 23].map((hour) => (
                  <text
                    key={hour}
                    x={xFor(hour)}
                    y={chart.height - 12}
                    textAnchor="middle"
                    className="fill-current text-sm"
                  >
                    {formatHour(hour)}
                  </text>
                ))}
              </svg>
            </div>
            <table className="sr-only">
              <caption>Hourly sales breakdown for {today()}</caption>
              <thead>
                <tr>
                  <th scope="col">Hour</th>
                  <th scope="col">Orders</th>
                  <th scope="col">Sales total</th>
                </tr>
              </thead>
              <tbody>
                {activeHours.map((row) => (
                  <tr key={row.hour}>
                    <td>{row.hour}</td>
                    <td>{row.orderCount}</td>
                    <td>${row.salesTotal.toFixed(2)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </CollapsibleCard>
  );
}

export function ManagerReports() {
  const currentDate = today();
  const [salesRows, setSalesRows] = useState<SalesReportRow[]>([]);
  const [salesStart, setSalesStart] = useState(currentDate);
  const [salesEnd, setSalesEnd] = useState(currentDate);
  const [usageRows, setUsageRows] = useState<ProductUsageRow[]>([]);
  const [usageStart, setUsageStart] = useState(currentDate);
  const [usageEnd, setUsageEnd] = useState(currentDate);
  const [usageStorage, setUsageStorage] = useState<StorageType | "all">("all");
  const [restockRows, setRestockRows] = useState<RestockReportRow[]>([]);
  const [restockStorage, setRestockStorage] = useState<StorageType | "all">("all");
  const [hourlySalesRows, setHourlySalesRows] = useState<HourlySalesRow[]>([]);
  const [loading, setLoading] = useState({
    sales: false,
    usage: false,
    restock: false,
    x: false,
  });
  const [reportError, setReportError] = useState<string | null>(null);

  const requestReport = useCallback(async <T,>(
    key: keyof typeof loading,
    path: string,
  ): Promise<T> => {
    setLoading((current) => ({ ...current, [key]: true }));
    setReportError(null);
    try {
      const response = await apiFetch(path, {}, { role: "manager" });
      if (!response.ok) {
        const message = await response.text();
        throw new Error(message || `${response.status} ${response.statusText}`);
      }
      return await response.json() as T;
    } finally {
      setLoading((current) => ({ ...current, [key]: false }));
    }
  }, []);

  const generateSales = useCallback(async () => {
    try {
      const params = new URLSearchParams({ start: salesStart, end: salesEnd });
      setSalesRows(await requestReport<SalesReportRow[]>(
        "sales",
        `/reports/sales?${params}`,
      ));
    } catch (error) {
      console.error("Sales report request failed:", error);
      setReportError(error instanceof Error ? error.message : "Failed to load sales report");
    }
  }, [requestReport, salesEnd, salesStart]);

  const generateUsage = useCallback(async () => {
    try {
      const params = new URLSearchParams({
        start: usageStart,
        end: usageEnd,
        storageType: usageStorage,
      });
      setUsageRows(await requestReport<ProductUsageRow[]>(
        "usage",
        `/reports/product-usage?${params}`,
      ));
    } catch (error) {
      console.error("Product usage report request failed:", error);
      setReportError(error instanceof Error ? error.message : "Failed to load product usage report");
    }
  }, [requestReport, usageEnd, usageStart, usageStorage]);

  const generateRestock = useCallback(async () => {
    try {
      const params = new URLSearchParams({ storageType: restockStorage });
      setRestockRows(await requestReport<RestockReportRow[]>(
        "restock",
        `/reports/restock?${params}`,
      ));
    } catch (error) {
      console.error("Restock report request failed:", error);
      setReportError(error instanceof Error ? error.message : "Failed to load restock report");
    }
  }, [requestReport, restockStorage]);

  const generateXReport = useCallback(async () => {
    try {
      setHourlySalesRows(await requestReport<HourlySalesRow[]>("x", "/reports/x"));
    } catch (error) {
      console.error("X-report request failed:", error);
      setReportError(error instanceof Error ? error.message : "Failed to load X-report");
    }
  }, [requestReport]);

  const generateAllReports = useCallback(async () => {
    await Promise.all([
      generateSales(),
      generateUsage(),
      generateRestock(),
      generateXReport(),
    ]);
  }, [generateRestock, generateSales, generateUsage, generateXReport]);

  useEffect(() => {
    void generateSales();
  }, [generateSales]);

  useEffect(() => {
    void generateUsage();
  }, [generateUsage]);

  useEffect(() => {
    void generateRestock();
  }, [generateRestock]);

  useEffect(() => {
    void generateXReport();
  }, [generateXReport]);

  return (
    <CollapsibleCard
      title="Reports"
      description="Review sales, usage, restock, and hourly sales reports"
      headingLevel="h2"
      defaultOpen
    >
      <div className="grid gap-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-sm text-muted-foreground">
            Reports load automatically and refresh when their criteria change.
          </p>
          <Button
            type="button"
            variant="outline"
            onClick={() => void generateAllReports()}
            disabled={Object.values(loading).some(Boolean)}
          >
            <RefreshCw
              className={Object.values(loading).some(Boolean) ? "animate-spin" : ""}
              aria-hidden="true"
            />
            Refresh reports
          </Button>
        </div>
        {reportError && (
          <div
            role="alert"
            aria-live="assertive"
            className="flex items-center gap-2 rounded-lg border border-destructive/40 bg-destructive/10 p-3 text-sm font-medium text-destructive"
          >
            <AlertCircle className="size-4 shrink-0" aria-hidden="true" />
            <span>Error: {reportError}</span>
          </div>
        )}
        <div className="grid gap-4 lg:grid-cols-2">
          <SalesReport
            rows={salesRows}
            startDate={salesStart}
            endDate={salesEnd}
            loading={loading.sales}
            onStartDateChange={setSalesStart}
            onEndDateChange={setSalesEnd}
            onGenerate={generateSales}
          />
          <XReport
            rows={hourlySalesRows}
            loading={loading.x}
            onGenerate={generateXReport}
          />
          <ProductUsage
            rows={usageRows}
            startDate={usageStart}
            endDate={usageEnd}
            storageType={usageStorage}
            loading={loading.usage}
            onStartDateChange={setUsageStart}
            onEndDateChange={setUsageEnd}
            onStorageTypeChange={setUsageStorage}
            onGenerate={generateUsage}
          />
          <RestockReport
            rows={restockRows}
            storageType={restockStorage}
            loading={loading.restock}
            onStorageTypeChange={setRestockStorage}
            onGenerate={generateRestock}
          />
        </div>
      </div>
    </CollapsibleCard>
  );
}
