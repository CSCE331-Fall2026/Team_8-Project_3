import {
  AlertTriangle,
  BarChart3,
  PackageSearch,
  RefreshCw,
  ShoppingCart,
} from "lucide-react";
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

interface ManagerReportsProps {
  salesRows?: SalesReportRow[];
  productUsageRows?: ProductUsageRow[];
  restockRows?: RestockReportRow[];
  hourlySalesRows?: HourlySalesRow[];
}

const storageTypes: Array<StorageType | "all"> = [
  "all",
  "pantry",
  "freezer",
  "refrigerator",
];

const today = () => new Date().toISOString().slice(0, 10);

const fieldClass =
  "h-10 rounded-lg border border-input bg-background px-3 text-sm text-foreground outline-none focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-ring";

function formatStorageType(storageType: string) {
  return storageType.charAt(0).toUpperCase() + storageType.slice(1);
}

function StorageFilter({ id }: { id: string }) {
  return (
    <label className="grid gap-1 text-sm font-medium text-foreground" htmlFor={id}>
      Storage type
      <select id={id} className={fieldClass} defaultValue="all">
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

function DateRangeFields({ prefix }: { prefix: string }) {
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
          defaultValue={today()}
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
          defaultValue={today()}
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

function SalesReport({ rows }: { rows: SalesReportRow[] }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle as="h3" className="flex items-center gap-2">
          <ShoppingCart className="size-5" aria-hidden="true" />
          Sales Report
        </CardTitle>
        <CardDescription>Sales by item over a selected time window</CardDescription>
      </CardHeader>
      <CardContent className="grid gap-4">
        <div className="grid gap-3 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
          <DateRangeFields prefix="sales-report" />
          <Button disabled aria-describedby="reports-connect-note">
            Generate
          </Button>
        </div>
        {rows.length === 0 ? (
          <EmptyReport icon={<ShoppingCart className="size-6" aria-hidden="true" />}>
            Item, quantity sold, and sales total data will appear here.
          </EmptyReport>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <caption className="sr-only">Sales by menu item</caption>
              <thead className="border-b border-border text-foreground">
                <tr>
                  <th scope="col" className="py-2 pr-4 font-semibold">
                    Item
                  </th>
                  <th scope="col" className="py-2 pr-4 text-right font-semibold">
                    Quantity
                  </th>
                  <th scope="col" className="py-2 text-right font-semibold">
                    Sales
                  </th>
                </tr>
              </thead>
              <tbody>
                {rows.map((row) => (
                  <tr key={row.itemName} className="border-b border-border last:border-0">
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

function ProductUsage({ rows }: { rows: ProductUsageRow[] }) {
  const maximumUsage = Math.max(...rows.map((row) => row.quantityUsed), 1);

  return (
    <Card>
      <CardHeader>
        <CardTitle as="h3" className="flex items-center gap-2">
          <BarChart3 className="size-5" aria-hidden="true" />
          Product Usage Chart
        </CardTitle>
        <CardDescription>
          Inventory usage by storage type over a selected time window
        </CardDescription>
      </CardHeader>
      <CardContent className="grid gap-4">
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-[1fr_1fr_1.2fr_auto] lg:items-end">
          <DateRangeFields prefix="usage-report" />
          <StorageFilter id="usage-storage" />
          <Button disabled aria-describedby="reports-connect-note">
            Generate
          </Button>
        </div>
        {rows.length === 0 ? (
          <EmptyReport icon={<BarChart3 className="size-6" aria-hidden="true" />}>
            Usage bars and a pantry/freezer/refrigerator breakdown will appear here.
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
      </CardContent>
    </Card>
  );
}

function RestockReport({ rows }: { rows: RestockReportRow[] }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle as="h3" className="flex items-center gap-2">
          <PackageSearch className="size-5" aria-hidden="true" />
          Restock Report
        </CardTitle>
        <CardDescription>
          Items below minimum stock, grouped by storage and shelf life
        </CardDescription>
      </CardHeader>
      <CardContent className="grid gap-4">
        <div className="flex flex-wrap items-end gap-3">
          <StorageFilter id="restock-storage" />
          <Button disabled aria-describedby="reports-connect-note">
            Generate
          </Button>
        </div>
        {rows.length === 0 ? (
          <EmptyReport icon={<PackageSearch className="size-6" aria-hidden="true" />}>
            Low-stock items, minimum thresholds, and shelf-life details will appear here.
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
      </CardContent>
    </Card>
  );
}

function XReport({ rows }: { rows: HourlySalesRow[] }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle as="h3" className="flex items-center gap-2">
          <RefreshCw className="size-5" aria-hidden="true" />
          X-Report
        </CardTitle>
        <CardDescription>
          Sales per hour for the current day of operation; rerunning does not change data
        </CardDescription>
      </CardHeader>
      <CardContent className="grid gap-4">
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border bg-muted/40 p-3">
          <span className="text-sm font-medium text-foreground">Operating date: {today()}</span>
          <Button variant="secondary" disabled aria-describedby="reports-connect-note">
            Run X-Report
          </Button>
        </div>
        {rows.length === 0 ? (
          <EmptyReport icon={<BarChart3 className="size-6" aria-hidden="true" />}>
            Hourly order counts and sales totals will appear here.
          </EmptyReport>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <caption className="sr-only">Hourly sales X-Report</caption>
              <thead className="border-b border-border text-foreground">
                <tr>
                  <th scope="col" className="py-2 pr-3 font-semibold">
                    Hour
                  </th>
                  <th scope="col" className="py-2 pr-3 text-right font-semibold">
                    Orders
                  </th>
                  <th scope="col" className="py-2 text-right font-semibold">
                    Sales
                  </th>
                </tr>
              </thead>
              <tbody>
                {rows.map((row) => (
                  <tr key={row.hour} className="border-b border-border last:border-0">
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

export function ManagerReports({
  salesRows = [],
  productUsageRows = [],
  restockRows = [],
  hourlySalesRows = [],
}: ManagerReportsProps) {
  return (
    <section aria-labelledby="manager-reports-heading" className="mt-6 grid gap-4">
      <div>
        <h2 id="manager-reports-heading" className="text-xl font-bold text-foreground">
          Reports
        </h2>
        <p id="reports-connect-note" className="text-sm text-muted-foreground">
          Report generation actions will be enabled once the reporting API data source is connected.
        </p>
      </div>
      <div className="grid gap-4 xl:grid-cols-2">
        <SalesReport rows={salesRows} />
        <XReport rows={hourlySalesRows} />
      </div>
      <ProductUsage rows={productUsageRows} />
      <RestockReport rows={restockRows} />
    </section>
  );
}
