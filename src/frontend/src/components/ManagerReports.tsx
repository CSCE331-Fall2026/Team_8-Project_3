import { BarChart3, PackageSearch, RefreshCw, ShoppingCart } from "lucide-react";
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

function formatStorageType(storageType: string) {
  return storageType.charAt(0).toUpperCase() + storageType.slice(1);
}

function StorageFilter({
  id,
}: {
  id: string;
}) {
  return (
    <label className="grid gap-1 text-xs text-muted-foreground" htmlFor={id}>
      Storage type
      <select
        id={id}
        className="h-9 rounded-lg border bg-background px-3 text-sm text-foreground outline-none focus:border-ring focus:ring-3 focus:ring-ring/30"
        defaultValue="all"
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
}: {
  prefix: string;
}) {
  return (
    <>
      <label className="grid gap-1 text-xs text-muted-foreground" htmlFor={`${prefix}-start`}>
        From
        <input
          id={`${prefix}-start`}
          type="date"
          className="h-9 rounded-lg border bg-background px-3 text-sm text-foreground outline-none focus:border-ring focus:ring-3 focus:ring-ring/30"
          defaultValue={today()}
        />
      </label>
      <label className="grid gap-1 text-xs text-muted-foreground" htmlFor={`${prefix}-end`}>
        To
        <input
          id={`${prefix}-end`}
          type="date"
          className="h-9 rounded-lg border bg-background px-3 text-sm text-foreground outline-none focus:border-ring focus:ring-3 focus:ring-ring/30"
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
    <div className="flex min-h-40 flex-col items-center justify-center rounded-lg border border-dashed bg-muted/20 p-5 text-center">
      <div className="mb-2 text-muted-foreground">{icon}</div>
      <p className="text-sm text-muted-foreground">{children}</p>
    </div>
  );
}

function SalesReport({
  rows,
}: {
  rows: SalesReportRow[];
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
          <DateRangeFields prefix="sales-report" />
          <Button disabled title="Connect a report data source to enable this action">
            Generate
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
}: {
  rows: ProductUsageRow[];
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
          <DateRangeFields prefix="usage-report" />
          <StorageFilter id="usage-storage" />
          <Button disabled title="Connect a report data source to enable this action">
            Generate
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
}: {
  rows: RestockReportRow[];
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
          <StorageFilter id="restock-storage" />
          <Button disabled title="Connect a report data source to enable this action">
            Generate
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
}: {
  rows: HourlySalesRow[];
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
            disabled
            title="Connect a report data source to enable this action"
          >
            Run X-Report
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

export function ManagerReports({
  salesRows = [],
  productUsageRows = [],
  restockRows = [],
  hourlySalesRows = [],
}: ManagerReportsProps) {
  return (
    <section aria-labelledby="manager-reports-heading" className="mt-4 grid gap-4">
      <div>
        <h2 id="manager-reports-heading" className="text-xl font-semibold">
          Reports
        </h2>
        <p className="text-sm text-muted-foreground">
          Select report criteria and connect the display areas to report data.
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
