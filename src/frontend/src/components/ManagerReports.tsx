import { BarChart3, PackageSearch, RefreshCw, ShoppingCart } from "lucide-react";
import { useState } from "react";
import { apiFetch } from "../lib/api";
import { Button } from "./ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "./ui/card";

export type StorageType = "pantry" | "freezer" | "refrigerator";

export interface ReportDateRange {
  startDate: string;
  endDate: string;
}

export interface SalesReportRow {
  itemName: string;
  quantitySold: number;
  salesTotal: number;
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

const today = () => new Date().toISOString().slice(0, 10);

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
    <label className="grid gap-1 text-xs text-muted-foreground" htmlFor={id}>
      Storage type
      <select
        id={id}
        className="h-9 rounded-lg border bg-background px-3 text-sm text-foreground outline-none focus:border-ring focus:ring-3 focus:ring-ring/30"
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
      <label className="grid gap-1 text-xs text-muted-foreground" htmlFor={`${prefix}-start`}>
        From
        <input
          id={`${prefix}-start`}
          type="date"
          className="h-9 rounded-lg border bg-background px-3 text-sm text-foreground outline-none focus:border-ring focus:ring-3 focus:ring-ring/30"
          value={startDate}
          onChange={(event) => onStartDateChange(event.target.value)}
        />
      </label>
      <label className="grid gap-1 text-xs text-muted-foreground" htmlFor={`${prefix}-end`}>
        To
        <input
          id={`${prefix}-end`}
          type="date"
          className="h-9 rounded-lg border bg-background px-3 text-sm text-foreground outline-none focus:border-ring focus:ring-3 focus:ring-ring/30"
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
    <div className="flex min-h-40 flex-col items-center justify-center rounded-lg border border-dashed bg-muted/20 p-5 text-center">
      <div className="mb-2 text-muted-foreground">{icon}</div>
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
  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <ShoppingCart className="size-5" />
          Sales Report
        </CardTitle>
        <CardDescription>Sales by item over a selected time window</CardDescription>
      </CardHeader>
      <CardContent className="grid gap-4">
        <div className="grid gap-3 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
          <DateRangeFields
            prefix="sales-report"
            startDate={startDate}
            endDate={endDate}
            onStartDateChange={onStartDateChange}
            onEndDateChange={onEndDateChange}
          />
          <Button onClick={onGenerate} disabled={loading || !startDate || !endDate}>
            {loading ? "Generating..." : "Generate"}
          </Button>
        </div>
        {rows.length === 0 ? (
          <EmptyReport icon={<ShoppingCart className="size-6" />}>
            Item, quantity sold, and sales total data will appear here.
          </EmptyReport>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b text-muted-foreground">
                <tr>
                  <th className="py-2 pr-4 font-medium">Item</th>
                  <th className="py-2 pr-4 text-right font-medium">Quantity</th>
                  <th className="py-2 text-right font-medium">Sales</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((row) => (
                  <tr key={row.itemName} className="border-b last:border-0">
                    <td className="py-2 pr-4">{row.itemName}</td>
                    <td className="py-2 pr-4 text-right">{row.quantitySold}</td>
                    <td className="py-2 text-right">${row.salesTotal.toFixed(2)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </CardContent>
    </Card>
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
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <BarChart3 className="size-5" />
          Product Usage Chart
        </CardTitle>
        <CardDescription>
          Inventory usage by storage type over a selected time window
        </CardDescription>
      </CardHeader>
      <CardContent className="grid gap-4">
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
          <Button onClick={onGenerate} disabled={loading || !startDate || !endDate}>
            {loading ? "Generating..." : "Generate"}
          </Button>
        </div>
        {rows.length === 0 ? (
          <EmptyReport icon={<BarChart3 className="size-6" />}>
            Usage bars and a pantry/freezer/refrigerator breakdown will appear here.
          </EmptyReport>
        ) : (
          <div className="grid gap-4 lg:grid-cols-2">
            <div className="grid content-center gap-3 rounded-lg border p-4">
              {rows.map((row) => (
                <div key={`${row.storageType}-${row.itemName}`}>
                  <div className="mb-1 flex justify-between gap-3 text-sm">
                    <span className="truncate">{row.itemName}</span>
                    <span className="text-muted-foreground">
                      {row.quantityUsed} {row.unit}
                    </span>
                  </div>
                  <div className="h-2 overflow-hidden rounded-full bg-muted">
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
                <thead className="border-b text-muted-foreground">
                  <tr>
                    <th className="py-2 pr-3 font-medium">Item</th>
                    <th className="py-2 pr-3 font-medium">Storage</th>
                    <th className="py-2 text-right font-medium">Used</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((row) => (
                    <tr key={`${row.storageType}-${row.itemName}`} className="border-b last:border-0">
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
      </CardContent>
    </Card>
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
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <PackageSearch className="size-5" />
          Restock Report
        </CardTitle>
        <CardDescription>
          Items below minimum stock, grouped by storage and shelf life
        </CardDescription>
      </CardHeader>
      <CardContent className="grid gap-4">
        <div className="flex flex-wrap items-end gap-3">
          <StorageFilter
            id="restock-storage"
            value={storageType}
            onChange={onStorageTypeChange}
          />
          <Button onClick={onGenerate} disabled={loading}>
            {loading ? "Generating..." : "Generate"}
          </Button>
        </div>
        {rows.length === 0 ? (
          <EmptyReport icon={<PackageSearch className="size-6" />}>
            Low-stock items, minimum thresholds, and shelf-life details will appear here.
          </EmptyReport>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-180 text-left text-sm">
              <thead className="border-b text-muted-foreground">
                <tr>
                  <th className="py-2 pr-3 font-medium">Item</th>
                  <th className="py-2 pr-3 font-medium">Storage</th>
                  <th className="py-2 pr-3 text-right font-medium">In stock</th>
                  <th className="py-2 pr-3 text-right font-medium">Minimum</th>
                  <th className="py-2 pr-3 font-medium">Shelf life</th>
                  <th className="py-2 text-right font-medium">Expires</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((row) => (
                  <tr key={`${row.storageType}-${row.itemName}`} className="border-b last:border-0">
                    <td className="py-2 pr-3">{row.itemName}</td>
                    <td className="py-2 pr-3">{formatStorageType(row.storageType)}</td>
                    <td className="py-2 pr-3 text-right text-destructive">
                      {row.quantityInStock} {row.unit}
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
      </CardContent>
    </Card>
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
  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <RefreshCw className="size-5" />
          X-Report
        </CardTitle>
        <CardDescription>
          Sales per hour for the current day of operation; rerunning does not change data
        </CardDescription>
      </CardHeader>
      <CardContent className="grid gap-4">
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg bg-muted/40 p-3">
          <span className="text-sm text-muted-foreground">Operating date: {today()}</span>
          <Button
            variant="secondary"
            onClick={onGenerate}
            disabled={loading}
          >
            {loading ? "Running..." : "Run X-Report"}
          </Button>
        </div>
        {rows.length === 0 ? (
          <EmptyReport icon={<BarChart3 className="size-6" />}>
            Hourly order counts and sales totals will appear here.
          </EmptyReport>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b text-muted-foreground">
                <tr>
                  <th className="py-2 pr-3 font-medium">Hour</th>
                  <th className="py-2 pr-3 text-right font-medium">Orders</th>
                  <th className="py-2 text-right font-medium">Sales</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((row) => (
                  <tr key={row.hour} className="border-b last:border-0">
                    <td className="py-2 pr-3">{row.hour}</td>
                    <td className="py-2 pr-3 text-right">{row.orderCount}</td>
                    <td className="py-2 text-right">${row.salesTotal.toFixed(2)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </CardContent>
    </Card>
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

  const requestReport = async <T,>(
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
  };

  const generateSales = async () => {
    try {
      const params = new URLSearchParams({ start: salesStart, end: salesEnd });
      const rows = await requestReport<Array<Omit<SalesReportRow, "salesTotal"> & {
        premiumRevenue: number;
      }>>(
        "sales",
        `/reports/sales?${params}`,
      );
      setSalesRows(rows.map((row) => ({
        itemName: row.itemName,
        quantitySold: row.quantitySold,
        salesTotal: row.premiumRevenue,
      })));
    } catch (error) {
      console.error("Sales report request failed:", error);
      setReportError(error instanceof Error ? error.message : "Failed to load sales report");
    }
  };

  const generateUsage = async () => {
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
  };

  const generateRestock = async () => {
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
  };

  const generateXReport = async () => {
    try {
      setHourlySalesRows(await requestReport<HourlySalesRow[]>("x", "/reports/x"));
    } catch (error) {
      console.error("X-report request failed:", error);
      setReportError(error instanceof Error ? error.message : "Failed to load X-report");
    }
  };

  return (
    <section aria-labelledby="manager-reports-heading" className="mt-4 grid gap-4">
      <div>
        <h2 id="manager-reports-heading" className="text-xl font-semibold">
          Reports
        </h2>
        <p className="text-sm text-muted-foreground">
          Select report criteria, then generate the report.
        </p>
      </div>
      {reportError && (
        <div className="rounded-lg border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive">
          {reportError}
        </div>
      )}
      <div className="grid gap-4 xl:grid-cols-2">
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
      </div>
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
    </section>
  );
}
