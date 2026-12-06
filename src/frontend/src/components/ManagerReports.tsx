import {
  AlertCircle,
  AlertTriangle,
  BarChart3,
  PackageSearch,
  RefreshCw,
} from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { Trans, useTranslation } from "react-i18next";
import { apiFetch } from "../lib/api";
import i18n from "../lib/i18n";
import { useMenuText } from "../lib/useMenuText";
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

function StorageFilter({
  id,
  value,
  onChange,
}: {
  id: string;
  value: StorageType | "all";
  onChange: (value: StorageType | "all") => void;
}) {
  const { t } = useTranslation();
  const { storageName } = useMenuText();
  return (
    <label className="grid gap-1 text-sm font-medium text-foreground" htmlFor={id}>
      {t("reports.storageType")}
      <select
        id={id}
        className={fieldClass}
        value={value}
        onChange={(event) => onChange(event.target.value as StorageType | "all")}
      >
        {storageTypes.map((storageType) => (
          <option key={storageType} value={storageType}>
            {storageType === "all"
              ? t("reports.allStorageTypes")
              : storageName(storageType)}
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
  const { t } = useTranslation();
  return (
    <>
      <label
        className="grid gap-1 text-sm font-medium text-foreground"
        htmlFor={`${prefix}-start`}
      >
        {t("reports.from")}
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
        {t("reports.to")}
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
  const { t } = useTranslation();
  // Category names come from the backend and stay in English for matching; only the labels are translated
  const categories = ["Bowl", "Plate", "Bigger Plate", "Single", "Soda"] as const;
  const categoryName = (name: string) => t(`reports.categories.${name}`, { defaultValue: name });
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
    .map((row) => `${categoryName(row.categoryName)}: ${row.quantitySold}`)
    .join(", ");

  return (
    <CollapsibleCard
      title={t("reports.sales.title")}
      description={t("reports.sales.description")}
      headingLevel="h3"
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
            {loading ? t("reports.generating") : t("reports.generate")}
          </Button>
        </div>
        {loading ? (
          <p
            role="status"
            aria-live="polite"
            className="py-8 text-center text-base text-muted-foreground"
          >
            {t("reports.sales.loading")}
          </p>
        ) : (
          <div className="grid gap-2">
            <p className="mb-3 text-sm font-medium text-muted-foreground">
              {t("reports.sales.axisLabel")}
            </p>
            {maximumQuantity === 0 && (
              <p className="text-sm text-muted-foreground">
                {t("reports.sales.empty")}
              </p>
            )}
            <div className="overflow-x-auto">
              <svg
                role="img"
                aria-label={t("reports.sales.chartLabel", { summary: salesSummary })}
                viewBox={`0 0 ${chart.width} ${chart.height}`}
                className="h-auto min-w-[32rem] w-full text-muted-foreground"
              >
                <title>{t("reports.sales.chartTitle")}</title>
                <desc>
                  {t("reports.sales.chartDesc", { start: startDate, end: endDate, summary: salesSummary })}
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
                  {t("reports.sales.axisLabel")}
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
                          {t("reports.sales.barTooltip", { category: categoryName(row.categoryName), count: row.quantitySold })}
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
                        {categoryName(row.categoryName)}
                      </text>
                    </g>
                  );
                })}
              </svg>
            </div>
            <div className="sr-only">
              <table>
                <caption>
                  {t("reports.sales.tableCaption", { start: startDate, end: endDate })}
                </caption>
                <thead>
                  <tr>
                    <th scope="col">{t("reports.sales.category")}</th>
                    <th scope="col">{t("reports.sales.itemsSold")}</th>
                  </tr>
                </thead>
                <tbody>
                  {chartData.map((row) => (
                    <tr key={row.categoryName}>
                      <td>{categoryName(row.categoryName)}</td>
                      <td>{row.quantitySold}</td>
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
  const { t } = useTranslation();
  const { ingredientName, storageName, unitName } = useMenuText();
  const maximumUsage = Math.max(...rows.map((row) => row.quantityUsed), 1);

  return (
    <CollapsibleCard
      title={t("reports.usage.title")}
      description={t("reports.usage.description")}
      headingLevel="h3"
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
            {loading ? t("reports.generating") : t("reports.generate")}
          </Button>
        </div>
        {loading ? (
          <p
            role="status"
            aria-live="polite"
            className="py-8 text-center text-base text-muted-foreground"
          >
            {t("reports.usage.loading")}
          </p>
        ) : rows.length === 0 ? (
          <EmptyReport icon={<BarChart3 className="size-6" aria-hidden="true" />}>
            {t("reports.usage.empty")}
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
                    <span className="truncate font-medium">{ingredientName(row.itemName)}</span>
                    <span className="text-muted-foreground">
                      {row.quantityUsed} {unitName(row.unit)}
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
                <caption className="sr-only">{t("reports.usage.tableCaption")}</caption>
                <thead className="border-b border-border text-foreground">
                  <tr>
                    <th scope="col" className="py-2 pr-3 font-semibold">
                      {t("reports.item")}
                    </th>
                    <th scope="col" className="py-2 pr-3 font-semibold">
                      {t("reports.storage")}
                    </th>
                    <th scope="col" className="py-2 text-right font-semibold">
                      {t("reports.used")}
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((row) => (
                    <tr
                      key={`${row.storageType}-${row.itemName}`}
                      className="border-b border-border last:border-0"
                    >
                      <td className="py-2 pr-3">{ingredientName(row.itemName)}</td>
                      <td className="py-2 pr-3">{storageName(row.storageType)}</td>
                      <td className="py-2 text-right">
                        {row.quantityUsed} {unitName(row.unit)}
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
  const { t } = useTranslation();
  const { ingredientName, storageName, unitName } = useMenuText();
  return (
    <CollapsibleCard
      title={t("reports.restock.title")}
      description={t("reports.restock.description")}
      headingLevel="h3"
    >
      <div className="grid gap-4">
        <div className="flex flex-wrap items-end gap-3">
          <StorageFilter
            id="restock-storage"
            value={storageType}
            onChange={onStorageTypeChange}
          />
          <Button type="button" onClick={onGenerate} disabled={loading}>
            {loading ? t("reports.generating") : t("reports.generate")}
          </Button>
        </div>
        {loading ? (
          <p
            role="status"
            aria-live="polite"
            className="py-8 text-center text-base text-muted-foreground"
          >
            {t("reports.restock.loading")}
          </p>
        ) : rows.length === 0 ? (
          <EmptyReport icon={<PackageSearch className="size-6" aria-hidden="true" />}>
            {t("reports.restock.empty")}
          </EmptyReport>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-180 text-left text-sm">
              <caption className="sr-only">{t("reports.restock.tableCaption")}</caption>
              <thead className="border-b border-border text-foreground">
                <tr>
                  <th scope="col" className="py-2 pr-3 font-semibold">
                    {t("reports.item")}
                  </th>
                  <th scope="col" className="py-2 pr-3 font-semibold">
                    {t("reports.storage")}
                  </th>
                  <th scope="col" className="py-2 pr-3 text-right font-semibold">
                    {t("reports.inStock")}
                  </th>
                  <th scope="col" className="py-2 pr-3 text-right font-semibold">
                    {t("reports.minimum")}
                  </th>
                  <th scope="col" className="py-2 pr-3 font-semibold">
                    {t("reports.shelfLife")}
                  </th>
                  <th scope="col" className="py-2 text-right font-semibold">
                    {t("reports.expires")}
                  </th>
                </tr>
              </thead>
              <tbody>
                {rows.map((row) => (
                  <tr
                    key={`${row.storageType}-${row.itemName}`}
                    className="border-b border-border last:border-0"
                  >
                    <td className="py-2 pr-3 font-medium">{ingredientName(row.itemName)}</td>
                    <td className="py-2 pr-3">{storageName(row.storageType)}</td>
                    <td className="py-2 pr-3 text-right font-semibold text-destructive">
                      <span className="inline-flex items-center gap-1">
                        <AlertTriangle className="size-3.5" aria-hidden="true" />
                        {t("reports.low", { amount: `${row.quantityInStock} ${unitName(row.unit)}` })}
                      </span>
                    </td>
                    <td className="py-2 pr-3 text-right">
                      {row.minimumThreshold} {unitName(row.unit)}
                    </td>
                    <td className="py-2 pr-3">{t("kitchen.days", { count: row.shelfLifeDays })}</td>
                    <td className="py-2 text-right">{row.expiresOn ?? t("reports.notSet")}</td>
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
  const { t } = useTranslation();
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
      title={t("reports.x.title")}
      description={t("reports.x.description")}
      headingLevel="h3"
    >
      <div className="grid gap-4">
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border bg-muted/40 p-3">
          <span className="text-sm font-medium text-foreground">{t("reports.x.operatingDate", { date: today() })}</span>
          <Button
            type="button"
            variant="secondary"
            onClick={onGenerate}
            disabled={loading}
          >
            {loading ? t("reports.x.running") : t("reports.x.run")}
          </Button>
        </div>
        {loading ? (
          <p
            role="status"
            aria-live="polite"
            className="py-8 text-center text-base text-muted-foreground"
          >
            {t("reports.x.loading")}
          </p>
        ) : rows.length === 0 ? (
          <EmptyReport icon={<BarChart3 className="size-6" aria-hidden="true" />}>
            {t("reports.x.empty")}
          </EmptyReport>
        ) : (
          <div className="grid gap-2">
            <p className="text-sm text-muted-foreground">
              <Trans
                i18nKey="reports.x.totalToday"
                count={totalDayOrders}
                values={{ total: `$${totalDaySales.toFixed(2)}` }}
                components={{ strong: <strong className="text-foreground" /> }}
              />
            </p>
            <div className="overflow-x-auto">
              <svg
                role="img"
                aria-label={t("reports.x.chartLabel", { date: today(), total: `$${totalDaySales.toFixed(2)}`, count: totalDayOrders })}
                viewBox={`0 0 ${chart.width} ${chart.height}`}
                className="h-auto min-w-[36rem] w-full text-muted-foreground"
              >
                <title>{t("reports.x.chartTitle")}</title>
                <desc>
                  {t("reports.x.chartDesc", { date: today(), total: `$${totalDaySales.toFixed(2)}`, count: totalDayOrders })}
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
                      {t("reports.x.pointTooltip", { hour: row.hour, total: `$${row.salesTotal.toFixed(2)}`, count: row.orderCount })}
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
            {/* Visible breakdown under the chart; only hours with sales are listed */}
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <caption className="sr-only">{t("reports.x.tableCaption", { date: today() })}</caption>
                <thead className="border-b border-border text-foreground">
                  <tr>
                    <th scope="col" className="py-2 pr-3 font-semibold">
                      {t("reports.x.hour")}
                    </th>
                    <th scope="col" className="py-2 pr-3 text-right font-semibold">
                      {t("reports.x.orders")}
                    </th>
                    <th scope="col" className="py-2 text-right font-semibold">
                      {t("reports.x.salesTotal")}
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {activeHours.map((row) => (
                    <tr key={row.hour} className="border-b border-border last:border-0">
                      <th scope="row" className="py-2 pr-3 font-normal">
                        {row.hour}
                      </th>
                      <td className="py-2 pr-3 text-right">{row.orderCount}</td>
                      <td className="py-2 text-right">${row.salesTotal.toFixed(2)}</td>
                    </tr>
                  ))}
                </tbody>
                <tfoot className="border-t-2 border-border font-semibold text-foreground">
                  <tr>
                    <th scope="row" className="py-2 pr-3">
                      {t("reports.x.total")}
                    </th>
                    <td className="py-2 pr-3 text-right">{totalDayOrders}</td>
                    <td className="py-2 text-right">${totalDaySales.toFixed(2)}</td>
                  </tr>
                </tfoot>
              </table>
            </div>
          </div>
        )}
      </div>
    </CollapsibleCard>
  );
}

export function ManagerReports() {
  const { t } = useTranslation();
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
      setReportError(error instanceof Error ? error.message : i18n.t("reports.sales.loadFailed"));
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
      setReportError(error instanceof Error ? error.message : i18n.t("reports.usage.loadFailed"));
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
      setReportError(error instanceof Error ? error.message : i18n.t("reports.restock.loadFailed"));
    }
  }, [requestReport, restockStorage]);

  const generateXReport = useCallback(async () => {
    try {
      setHourlySalesRows(await requestReport<HourlySalesRow[]>("x", "/reports/x"));
    } catch (error) {
      console.error("X-report request failed:", error);
      setReportError(error instanceof Error ? error.message : i18n.t("reports.x.loadFailed"));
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
      title={t("reports.title")}
      description={t("reports.description")}
      headingLevel="h2"
    >
      <div className="grid gap-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-sm text-muted-foreground">
            {t("reports.autoRefresh")}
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
            {t("reports.refreshAll")}
          </Button>
        </div>
        {reportError && (
          <div
            role="alert"
            aria-live="assertive"
            className="flex items-center gap-2 rounded-lg border border-destructive/40 bg-destructive/10 p-3 text-sm font-medium text-destructive"
          >
            <AlertCircle className="size-4 shrink-0" aria-hidden="true" />
            <span>{t("errors.prefix", { message: reportError })}</span>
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
