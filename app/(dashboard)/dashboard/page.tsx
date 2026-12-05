"use client";

import React, { useState, useMemo } from "react";
import Link from "next/link";
import useSWR from "swr";
import {
  Receipt,
  Boxes,
  CreditCard,
  Plus,
  AlertTriangle,
  ArrowRight,
  Truck,
  TrendingUp,
  FileText,
  DollarSign,
  Clock,
  RotateCcw,
  CheckCircle2,
  AlertCircle,
} from "lucide-react";
import { formatINR } from "@/lib/utils/format";
import { DashboardMetricsResult, DateRangeKey } from "@/lib/dashboard/metrics";
import {
  TableContainer,
  Table,
  TableHeader,
  TableBody,
  TableRow,
  TableHead,
  TableCell,
} from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { useTranslation } from "@/lib/i18n/context";

const DATE_RANGE_OPTIONS: { key: DateRangeKey; label: string }[] = [
  { key: "7d", label: "Last 7 Days" },
  { key: "30d", label: "Last 30 Days" },
  { key: "this_month", label: "This Month" },
  { key: "90d", label: "Last 90 Days" },
  { key: "this_year", label: "This Year" },
];

export default function DashboardOverviewPage() {
  const { t } = useTranslation();
  const [dateRange, setDateRange] = useState<DateRangeKey>("30d");
  const { data, error, isLoading: loading, mutate } = useSWR<DashboardMetricsResult>(
    `/api/dashboard/metrics?range=${dateRange}`
  );
  const fetchMetrics = () => mutate();
  const [activeRecentTab, setActiveRecentTab] = useState<"sales" | "purchases">("sales");
  const [hoveredBarDate, setHoveredBarDate] = useState<string | null>(null);
  const [hoveredSegment, setHoveredSegment] = useState<string | null>(null);

  const maxTrendSale = data?.salesTrend?.length
    ? Math.max(...data.salesTrend.map((pt) => pt.sales), 1000)
    : 1000;

  const peakBarDate = useMemo(() => {
    if (!data?.salesTrend?.length) return null;
    let bestDate: string | null = null;
    let bestVal = 0;
    for (const pt of data.salesTrend) {
      if (pt.sales >= bestVal && pt.sales > 0) {
        bestVal = pt.sales;
        bestDate = pt.date;
      }
    }
    return bestDate;
  }, [data?.salesTrend]);

  const breakdown = useMemo(() => {
    const monthly = Math.max(0, data?.summary?.monthlySales || 0);
    const profit = Math.max(0, data?.summary?.estimatedProfit || 0);
    const receivables = Math.max(0, data?.summary?.outstandingReceivables || 0);
    const cogsEstimate = Math.max(0, monthly - profit);

    const segments = [
      { key: "profit", label: "Estimated Profit", value: profit, color: "#3A6B4C" },
      { key: "cogs", label: "Cost & Stock Value", value: cogsEstimate, color: "#C8D9DD" },
      { key: "receivables", label: "Receivables (Udhar)", value: receivables, color: "#E5DAB9" },
    ];

    const total = segments.reduce((acc, s) => acc + s.value, 0);
    const radius = 52;
    const circumference = 2 * Math.PI * radius;

    let offsetAcc = 0;
    const arcs = segments.map((seg) => {
      const ratio = total > 0 ? seg.value / total : 1 / segments.length;
      const dashLen = Math.max(0, ratio * circumference - 4);
      const arc = {
        ...seg,
        percent: total > 0 ? Math.round(ratio * 100) : 0,
        dashArray: `${dashLen} ${circumference}`,
        dashOffset: -offsetAcc,
      };
      offsetAcc += ratio * circumference;
      return arc;
    });

    const activeArc = hoveredSegment ? arcs.find((a) => a.key === hoveredSegment) : null;
    return { total, arcs, activeArc, radius };
  }, [data?.summary, hoveredSegment]);

  return (
    <div className="space-y-6 pb-12">
      {/* Controls Row */}
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between elvora-reveal">
        <div>
          <h1 className="sr-only">{t("dashboard.title")}</h1>
          <div className="inline-flex flex-wrap items-center gap-1 rounded-xl bg-[#E3E0D8] p-1 border border-black/[0.04]">
            {DATE_RANGE_OPTIONS.map((opt) => (
              <button
                key={opt.key}
                onClick={() => setDateRange(opt.key)}
                className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-[background-color,color] duration-150 ${
                  dateRange === opt.key
                    ? "bg-[#FAFAF7] text-[#1A1B19] shadow-[0_1px_2px_rgba(0,0,0,0.05)]"
                    : "text-[#6E706B] hover:text-[#1A1B19]"
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Link href="/pos">
            <Button size="sm" variant="ink">
              <Receipt className="h-4 w-4" strokeWidth={1.65} />
              {t("billing.posTitle")}
            </Button>
          </Link>
          <Link href="/inventory">
            <Button size="sm" variant="outline">
              <Plus className="h-4 w-4 text-[#3A6B4C]" strokeWidth={1.65} />
              {t("inventory.addProduct")}
            </Button>
          </Link>
          <Link href="/purchases">
            <Button size="sm" variant="outline">
              <Truck className="h-4 w-4 text-[#757771]" strokeWidth={1.65} />
              Record Purchase
            </Button>
          </Link>
          <Link href="/expenses">
            <Button size="sm" variant="outline">
              <DollarSign className="h-4 w-4 text-[#757771]" strokeWidth={1.65} />
              Add Expense
            </Button>
          </Link>
          <Link href="/payments">
            <Button size="sm" variant="outline">
              <CreditCard className="h-4 w-4 text-[#757771]" strokeWidth={1.65} />
              Receive Payment
            </Button>
          </Link>
          <Button
            variant="outline"
            size="sm"
            onClick={fetchMetrics}
            disabled={loading}
            title="Refresh metrics"
          >
            <RotateCcw className={`h-4 w-4 ${loading ? "animate-spin text-[#3A6B4C]" : ""}`} strokeWidth={1.65} />
            <span className="hidden sm:inline">Refresh</span>
          </Button>
        </div>
      </div>

      {/* Error State */}
      {error && (
        <div className="flex items-center justify-between rounded-2xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800">
          <div className="flex items-center gap-3">
            <AlertCircle className="h-5 w-5 text-rose-600 flex-shrink-0" strokeWidth={1.65} />
            <div>
              <p className="font-medium">Unable to fetch dashboard metrics</p>
              <p className="text-xs text-rose-700">
                {typeof error === "string" ? error : (error as Error)?.message || "Request error"}
              </p>
            </div>
          </div>
          <Button
            size="sm"
            variant="outline"
            onClick={fetchMetrics}
            className="border-rose-300 bg-white text-rose-700 hover:bg-rose-100"
          >
            Try Again
          </Button>
        </div>
      )}

      {/* Top KPI Cards Grid */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 elvora-reveal-delay-1">
        {/* 1. Today's Sales */}
        <div className="elvora-tilt-left rounded-2xl border border-[#E3E1DC] bg-[#FAFAF7] p-5 shadow-[0_1px_2px_rgba(24,24,22,0.04)] hover:border-[#C5C2B8] transition-[border-color,transform] duration-200">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#EEECE6] text-[#4D4F4A]">
                <Receipt className="h-4 w-4" strokeWidth={1.65} />
              </div>
              <span className="text-xs font-medium text-[#4D4F4A]">Today&apos;s Sales</span>
            </div>
            <Link href="/invoices" className="text-xs text-[#757771] hover:text-[#3A6B4C] transition-colors">
              View
            </Link>
          </div>
          <div className={`mt-4 flex flex-wrap items-baseline gap-2.5 ${loading ? "elvora-data-loading" : "elvora-data-ready"}`}>
            <h2 className="text-2xl sm:text-[28px] font-medium tracking-tight text-[#1A1B19] tabular-nums leading-none">
              {loading ? "₹24,500.00" : formatINR(data?.summary?.todaySales || 0)}
            </h2>
            <span className="text-xs font-mono text-[#757771]">Excludes canceled bills</span>
          </div>
        </div>

        {/* 2. Monthly Sales */}
        <div className="elvora-tilt-right rounded-2xl border border-[#E3E1DC] bg-[#FAFAF7] p-5 shadow-[0_1px_2px_rgba(24,24,22,0.04)] hover:border-[#C5C2B8] transition-[border-color,transform] duration-200">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#EEECE6] text-[#4D4F4A]">
                <TrendingUp className="h-4 w-4" strokeWidth={1.65} />
              </div>
              <span className="text-xs font-medium text-[#4D4F4A]">Monthly Sales</span>
            </div>
            <Link href="/analytics" className="text-xs text-[#757771] hover:text-[#3A6B4C] transition-colors">
              Analytics
            </Link>
          </div>
          <div className={`mt-4 flex flex-wrap items-baseline gap-2.5 ${loading ? "elvora-data-loading" : "elvora-data-ready"}`}>
            <h2 className="text-2xl sm:text-[28px] font-medium tracking-tight text-[#1A1B19] tabular-nums leading-none">
              {loading ? "₹3,88,000.00" : formatINR(data?.summary?.monthlySales || 0)}
            </h2>
            <span className="text-xs font-mono text-[#757771]">Month-to-date net</span>
          </div>
        </div>

        {/* 3. Invoice Count */}
        <div className="elvora-tilt-left rounded-2xl border border-[#E3E1DC] bg-[#FAFAF7] p-5 shadow-[0_1px_2px_rgba(24,24,22,0.04)] hover:border-[#C5C2B8] transition-[border-color,transform] duration-200">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#EEECE6] text-[#4D4F4A]">
                <FileText className="h-4 w-4" strokeWidth={1.65} />
              </div>
              <span className="text-xs font-medium text-[#4D4F4A]">Invoice Count</span>
            </div>
            <Link href="/invoices" className="text-xs text-[#757771] hover:text-[#3A6B4C] transition-colors">
              Ledger
            </Link>
          </div>
          <div className={`mt-4 flex flex-wrap items-baseline gap-2.5 ${loading ? "elvora-data-loading" : "elvora-data-ready"}`}>
            <h2 className="text-2xl sm:text-[28px] font-medium tracking-tight text-[#1A1B19] tabular-nums leading-none">
              {loading ? "353" : data?.summary?.invoiceCount || 0}
            </h2>
            <span className="text-xs font-mono text-[#757771]">{data?.dateRange?.label || "Selected period"}</span>
          </div>
        </div>

        {/* 4. Estimated Profit */}
        <div className="elvora-tilt-right rounded-2xl border border-[#E3E1DC] bg-[#FAFAF7] p-5 shadow-[0_1px_2px_rgba(24,24,22,0.04)] hover:border-[#9CC2A5] transition-[border-color,transform] duration-200">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#E5F0E5] text-[#2F6644]">
                <DollarSign className="h-4 w-4" strokeWidth={1.65} />
              </div>
              <span className="text-xs font-medium text-[#4D4F4A]">Estimated Profit</span>
            </div>
            <Link href="/accounting" className="text-xs text-[#757771] hover:text-[#3A6B4C] transition-colors">
              Books
            </Link>
          </div>
          <div className={`mt-4 flex flex-wrap items-baseline gap-2.5 ${loading ? "elvora-data-loading" : "elvora-data-ready"}`}>
            <h2 className="text-2xl sm:text-[28px] font-medium tracking-tight text-[#1A1B19] tabular-nums leading-none">
              {loading ? "₹1,31,930.00" : formatINR(data?.summary?.estimatedProfit || 0)}
            </h2>
            <span className="inline-flex items-center rounded-md bg-[#E5F0E5] px-2 py-0.5 font-mono text-xs font-medium text-[#2F6644]">
              {data?.summary?.profitMarginPercent || 0}% margin
            </span>
            {data?.summary?.hasIncompleteCostData && (
              <span className="text-amber-700 text-xs flex items-center gap-1">
                <AlertTriangle className="h-3.5 w-3.5 inline" strokeWidth={1.65} /> Partial cost data
              </span>
            )}
          </div>
        </div>

        {/* 5. Outstanding Receivables */}
        <div className="elvora-tilt-left rounded-2xl border border-[#E3E1DC] bg-[#FAFAF7] p-5 shadow-[0_1px_2px_rgba(24,24,22,0.04)] hover:border-amber-300 transition-[border-color,transform] duration-200">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-amber-50 text-amber-700">
                <CreditCard className="h-4 w-4" strokeWidth={1.65} />
              </div>
              <span className="text-xs font-medium text-[#4D4F4A]">Receivables</span>
            </div>
            <Link href="/payments" className="text-xs text-[#757771] hover:text-[#3A6B4C] transition-colors">
              Collect
            </Link>
          </div>
          <div className={`mt-4 flex flex-wrap items-baseline gap-2.5 ${loading ? "elvora-data-loading" : "elvora-data-ready"}`}>
            <h2 className="text-2xl sm:text-[28px] font-medium tracking-tight text-[#8F5C1B] tabular-nums leading-none">
              {loading ? "₹45,200.00" : formatINR(data?.summary?.outstandingReceivables || 0)}
            </h2>
            <span className="text-xs font-mono text-[#757771]">Customer dues</span>
          </div>
        </div>

        {/* 6. Low-Stock Products */}
        <div className="elvora-tilt-right rounded-2xl border border-[#E3E1DC] bg-[#FAFAF7] p-5 shadow-[0_1px_2px_rgba(24,24,22,0.04)] hover:border-rose-300 transition-[border-color,transform] duration-200">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-rose-50 text-rose-700">
                <Boxes className="h-4 w-4" strokeWidth={1.65} />
              </div>
              <span className="text-xs font-medium text-[#4D4F4A]">Low Stock Alert</span>
            </div>
            <Link href="/inventory" className="text-xs text-[#757771] hover:text-[#3A6B4C] transition-colors">
              Restock
            </Link>
          </div>
          <div className={`mt-4 flex flex-wrap items-baseline gap-2.5 ${loading ? "elvora-data-loading" : "elvora-data-ready"}`}>
            <h2 className="text-2xl sm:text-[28px] font-medium tracking-tight text-[#B84134] tabular-nums leading-none">
              {loading ? "8" : data?.summary?.lowStockCount || 0}
            </h2>
            <span className="text-xs font-mono text-[#757771]">Below reorder threshold</span>
          </div>
        </div>
      </div>

      {/* Main Chart (7 cols) + Margin & Ledger Breakdown Donut (5 cols) */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12 elvora-reveal-delay-2">
        {/* Left: Sales Bar Chart */}
        <div className="elvora-tilt-left lg:col-span-7 rounded-2xl border border-[#E3E1DC] bg-[#FAFAF7] p-6 shadow-[0_1px_2px_rgba(24,24,22,0.04)]">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="text-base font-medium text-[#1A1B19]">Daily Sales Movement Trend</h2>
              <p className="text-xs text-[#757771]">
                Gross sales for {data?.dateRange?.label || "selected period"}
              </p>
            </div>
            <div className="inline-flex items-center gap-2 rounded-md border border-[#E3E1DC] bg-[#F2F0EB] px-2.5 py-1 text-xs font-medium text-[#4D4F4A]">
              <span className="h-2 w-2 rounded-sm bg-[#446F53] inline-block" />
              <span>Peak day volume (₹)</span>
            </div>
          </div>

          <div className="mt-6">
            {loading ? (
              <div className="h-60 flex items-end gap-2.5 px-2 pb-4 elvora-data-loading">
                {[45, 38, 70, 74, 50, 68, 86, 62, 54, 78].map((h, i) => (
                  <div
                    key={i}
                    style={{ height: `${h}%` }}
                    className={`flex-1 rounded-t-lg ${
                      i === 6 ? "elvora-bar-striped opacity-70" : "bg-[#DCE2DC]"
                    }`}
                  />
                ))}
              </div>
            ) : !data?.salesTrend?.length || data.salesTrend.every((d) => d.sales === 0) ? (
              <div className="h-60 flex flex-col items-center justify-center rounded-xl border border-dashed border-[#DCDAD3] bg-[#F3F1EC] text-center p-6">
                <Receipt className="h-7 w-7 text-[#9E9F99]" strokeWidth={1.5} />
                <p className="mt-2 text-sm font-medium text-[#1A1B19]">
                  No sales recorded in this period
                </p>
                <p className="text-xs text-[#757771] max-w-xs mt-1">
                  Generate invoices through Counter POS to track revenue velocity and daily trends.
                </p>
                <Link href="/pos" className="mt-4">
                  <Button size="sm" variant="ink">
                    Create First Invoice
                  </Button>
                </Link>
              </div>
            ) : (
              <div className="h-64 flex flex-col justify-end pt-8">
                <div className="flex items-end gap-1.5 sm:gap-2.5 h-52 w-full border-b border-[#ECEAE4] pb-2 px-1">
                  {data.salesTrend.map((point, idx) => {
                    const heightPercent = Math.max(6, Math.round((point.sales / maxTrendSale) * 100));
                    const isPeakOrHovered = hoveredBarDate
                      ? hoveredBarDate === point.date
                      : point.date === peakBarDate;

                    return (
                      <div
                        key={point.date}
                        onMouseEnter={() => setHoveredBarDate(point.date)}
                        onMouseLeave={() => setHoveredBarDate(null)}
                        className="group relative flex-1 flex flex-col items-center h-full justify-end cursor-pointer"
                      >
                        {isPeakOrHovered && point.sales > 0 && (
                          <div className="pointer-events-none absolute -top-14 z-20 flex flex-col items-center rounded-xl border border-[#E3E1DC] bg-[#FAFAF7] px-3 py-1.5 text-center shadow-md whitespace-nowrap">
                            <span className="flex items-center gap-1.5 text-xs font-medium text-[#1A1B19] tabular-nums">
                              <span className="h-2 w-2 rounded-full bg-[#3A6B4C]" />
                              {formatINR(point.sales)}
                            </span>
                            <span className="text-[11px] font-mono text-[#757771]">
                              {point.formattedDate} · {point.invoiceCount} bills
                            </span>
                          </div>
                        )}

                        <div
                          style={{
                            height: `${heightPercent}%`,
                            animationDelay: `${Math.min(idx * 25, 300)}ms`,
                          }}
                          className={`w-full rounded-t-md transition-colors duration-150 elvora-bar-rise ${
                            isPeakOrHovered && point.sales > 0
                              ? "elvora-bar-striped"
                              : point.sales > 0
                              ? "bg-[#DCE3DC] hover:bg-[#A6C4AF]"
                              : "bg-[#ECEAE4]"
                          }`}
                        />
                      </div>
                    );
                  })}
                </div>

                <div className="flex justify-between pt-2.5 font-mono text-[11px] text-[#757771]">
                  <span>{data.salesTrend[0]?.formattedDate}</span>
                  {data.salesTrend.length > 10 && (
                    <span>
                      {data.salesTrend[Math.floor(data.salesTrend.length / 2)]?.formattedDate}
                    </span>
                  )}
                  <span>{data.salesTrend[data.salesTrend.length - 1]?.formattedDate}</span>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Right: Interactive Donut Breakdown Card */}
        <div className="elvora-tilt-right lg:col-span-5 rounded-2xl border border-[#E3E1DC] bg-[#FAFAF7] p-6 shadow-[0_1px_2px_rgba(24,24,22,0.04)] flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-base font-medium text-[#1A1B19]">Margin &amp; Ledger Mix</h2>
              <p className="text-xs text-[#757771]">Live profit, cost &amp; credit ratio</p>
            </div>
            <Link
              href="/reports"
              className="text-xs font-medium text-[#4D4F4A] hover:text-[#3A6B4C] transition-colors"
            >
              See Detail
            </Link>
          </div>

          <div
            className={`my-4 flex flex-col sm:flex-row items-center justify-center gap-6 ${
              loading ? "elvora-data-loading" : "elvora-data-ready"
            }`}
          >
            <div className="relative flex items-center justify-center shrink-0">
              <svg width="156" height="156" viewBox="0 0 140 140" className="-rotate-90">
                <circle
                  cx="70"
                  cy="70"
                  r={breakdown.radius}
                  fill="none"
                  stroke="#ECEAE4"
                  strokeWidth="20"
                />
                {breakdown.arcs.map((arc) => (
                  <circle
                    key={arc.key}
                    cx="70"
                    cy="70"
                    r={breakdown.radius}
                    fill="none"
                    stroke={arc.color}
                    strokeWidth={hoveredSegment === arc.key ? "23" : "20"}
                    strokeDasharray={arc.dashArray}
                    strokeDashoffset={arc.dashOffset}
                    strokeLinecap="butt"
                    className="transition-[stroke-width] duration-150 cursor-pointer"
                    onMouseEnter={() => setHoveredSegment(arc.key)}
                    onMouseLeave={() => setHoveredSegment(null)}
                  />
                ))}
              </svg>
              <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center px-3">
                <span className="text-sm font-semibold text-[#1A1B19] tabular-nums">
                  {loading
                    ? "₹1,31,930.00"
                    : breakdown.activeArc
                    ? formatINR(breakdown.activeArc.value)
                    : formatINR(data?.summary?.monthlySales || 0)}
                </span>
                <span className="text-[11px] text-[#757771]">
                  {breakdown.activeArc ? breakdown.activeArc.label : "Monthly Revenue"}
                </span>
              </div>
            </div>

            <div className="space-y-2 w-full sm:w-auto">
              {breakdown.arcs.map((arc) => (
                <div
                  key={arc.key}
                  onMouseEnter={() => setHoveredSegment(arc.key)}
                  onMouseLeave={() => setHoveredSegment(null)}
                  className={`flex items-center justify-between gap-3 rounded-lg px-2.5 py-1.5 text-xs transition-colors duration-150 cursor-pointer ${
                    hoveredSegment === arc.key ? "bg-[#EFECE6]" : ""
                  }`}
                >
                  <div className="flex items-center gap-2">
                    <span
                      className="h-2.5 w-2.5 rounded-full shrink-0"
                      style={{ backgroundColor: arc.color }}
                    />
                    <span className="font-normal text-[#4D4F4A]">{arc.label}</span>
                  </div>
                  <span className="font-mono font-medium text-[#1A1B19] tabular-nums">{arc.percent}%</span>
                </div>
              ))}
            </div>
          </div>

          <div className="pt-3 border-t border-[#ECEAE4] flex items-center justify-between text-xs text-[#757771]">
            <span>Profit margin ratio</span>
            <span className="font-mono font-medium text-[#2F6644]">
              {data?.summary?.profitMarginPercent || 0}% net estimated
            </span>
          </div>
        </div>
      </div>

      {/* Bottom Two-Column Alert Panels */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2 elvora-reveal-delay-3">
        {/* Low-Stock Alert Panel */}
        <div className="elvora-tilt-left rounded-2xl border border-[#E3E1DC] bg-[#FAFAF7] p-6 shadow-[0_1px_2px_rgba(24,24,22,0.04)]">
          <div className="flex items-center justify-between pb-3.5 border-b border-[#ECEAE4]">
            <div className="flex items-center gap-2.5">
              <div className="rounded-lg bg-rose-50 p-2 text-rose-700">
                <AlertTriangle className="h-4 w-4" strokeWidth={1.65} />
              </div>
              <div>
                <h3 className="text-sm font-medium text-[#1A1B19]">Low Stock Reorder Alerts</h3>
                <p className="text-xs text-[#757771]">Items reaching critical reorder levels</p>
              </div>
            </div>
            <Link
              href="/inventory"
              className="text-xs font-medium text-[#4D4F4A] hover:text-[#3A6B4C] transition-colors"
            >
              See All
            </Link>
          </div>

          <div className={`mt-3 divide-y divide-[#ECEAE4] ${loading ? "elvora-data-loading" : "elvora-data-ready"}`}>
            {loading ? (
              <div className="space-y-2.5 py-3">
                <div className="h-10 bg-[#ECEAE4] rounded-lg" />
                <div className="h-10 bg-[#ECEAE4] rounded-lg" />
              </div>
            ) : !data?.alerts?.lowStock?.length ? (
              <div className="py-6 text-center text-xs text-[#757771] flex flex-col items-center">
                <CheckCircle2 className="h-6 w-6 text-[#3A6B4C] mb-1.5" strokeWidth={1.6} />
                <span>All physical inventory levels are healthy and above reorder limits.</span>
              </div>
            ) : (
              data.alerts.lowStock.slice(0, 4).map((item) => (
                <div key={item.id} className="flex items-center justify-between py-3 text-xs">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#F2F0EB] text-[#4D4F4A]">
                      <Boxes className="h-4 w-4" strokeWidth={1.6} />
                    </div>
                    <div className="min-w-0">
                      <p className="font-medium text-[#1A1B19] truncate">{item.productName}</p>
                      <p className="text-xs text-[#757771] truncate">
                        {item.variantName} · <span className="font-mono">{item.sku}</span>
                      </p>
                    </div>
                  </div>
                  <div className="text-right shrink-0 pl-3">
                    <span className="font-mono font-medium text-[#B84134] tabular-nums">
                      {item.currentStock} {item.unit}
                    </span>
                    <p className="text-[11px] font-mono text-[#757771]">
                      Alert ≤ {item.minStockAlert} {item.unit}
                    </p>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        {/* Pending Receivables Alert Panel */}
        <div className="elvora-tilt-right rounded-2xl border border-[#E3E1DC] bg-[#FAFAF7] p-6 shadow-[0_1px_2px_rgba(24,24,22,0.04)]">
          <div className="flex items-center justify-between pb-3.5 border-b border-[#ECEAE4]">
            <div className="flex items-center gap-2.5">
              <div className="rounded-lg bg-amber-50 p-2 text-amber-700">
                <Clock className="h-4 w-4" strokeWidth={1.65} />
              </div>
              <div>
                <h3 className="text-sm font-medium text-[#1A1B19]">Pending Customer Payments</h3>
                <p className="text-xs text-[#757771]">
                  Outstanding credit balances awaiting clearance
                </p>
              </div>
            </div>
            <Link
              href="/payments"
              className="text-xs font-medium text-[#4D4F4A] hover:text-[#3A6B4C] transition-colors"
            >
              See All
            </Link>
          </div>

          <div className={`mt-3 divide-y divide-[#ECEAE4] ${loading ? "elvora-data-loading" : "elvora-data-ready"}`}>
            {loading ? (
              <div className="space-y-2.5 py-3">
                <div className="h-10 bg-[#ECEAE4] rounded-lg" />
                <div className="h-10 bg-[#ECEAE4] rounded-lg" />
              </div>
            ) : !data?.alerts?.pendingPayments?.length ? (
              <div className="py-6 text-center text-xs text-[#757771] flex flex-col items-center">
                <CheckCircle2 className="h-6 w-6 text-[#3A6B4C] mb-1.5" strokeWidth={1.6} />
                <span>Zero overdue receivables. All sales invoices are cleared.</span>
              </div>
            ) : (
              data.alerts.pendingPayments.slice(0, 4).map((pay) => (
                <div key={pay.id} className="flex items-center justify-between py-3 text-xs">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#F2F0EB] text-[#4D4F4A] font-medium">
                      {pay.customerName.charAt(0).toUpperCase()}
                    </div>
                    <div className="min-w-0">
                      <p className="font-medium text-[#1A1B19] truncate">{pay.customerName}</p>
                      <p className="text-xs text-[#757771] truncate font-mono">
                        {pay.invoiceNumber}
                        {pay.daysOverdue > 0 && ` · ${pay.daysOverdue}d open`}
                      </p>
                    </div>
                  </div>
                  <div className="text-right shrink-0 pl-3">
                    <span className="font-mono font-medium text-[#8F5C1B] tabular-nums">
                      {formatINR(pay.balanceAmount)}
                    </span>
                    <Link href={`/payments?invoice=${pay.invoiceNumber}`}>
                      <p className="text-[11px] font-medium text-[#3A6B4C] hover:underline">
                        Receive Pay
                      </p>
                    </Link>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      {/* Recent Activity Tabs */}
      <div className="rounded-2xl border border-[#E3E1DC] bg-[#FAFAF7] shadow-[0_1px_2px_rgba(24,24,22,0.04)] overflow-hidden elvora-reveal-delay-4">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#ECEAE4] px-6 py-4 bg-[#F5F3EE]">
          <div className="inline-flex items-center rounded-xl bg-[#E3E0D8] p-1">
            <button
              onClick={() => setActiveRecentTab("sales")}
              className={`rounded-lg px-3.5 py-1.5 text-xs font-medium transition-[background-color,color] duration-150 ${
                activeRecentTab === "sales"
                  ? "bg-[#FAFAF7] text-[#1A1B19] shadow-[0_1px_2px_rgba(0,0,0,0.05)]"
                  : "text-[#6E706B] hover:text-[#1A1B19]"
              }`}
            >
              Recent Sales Invoices
            </button>
            <button
              onClick={() => setActiveRecentTab("purchases")}
              className={`rounded-lg px-3.5 py-1.5 text-xs font-medium transition-[background-color,color] duration-150 ${
                activeRecentTab === "purchases"
                  ? "bg-[#FAFAF7] text-[#1A1B19] shadow-[0_1px_2px_rgba(0,0,0,0.05)]"
                  : "text-[#6E706B] hover:text-[#1A1B19]"
              }`}
            >
              Recent Purchase Bills
            </button>
          </div>

          <Link
            href={activeRecentTab === "sales" ? "/invoices" : "/purchases"}
            className="flex items-center gap-1.5 rounded-lg bg-[#FAFAF7] border border-[#DCDAD3] px-3 py-1.5 text-xs font-medium text-[#1A1B19] hover:border-[#3A6B4C] hover:text-[#3A6B4C] transition-colors duration-150"
          >
            <span>View Full Ledger</span>
            <ArrowRight className="h-3.5 w-3.5" strokeWidth={1.65} />
          </Link>
        </div>

        {activeRecentTab === "sales" && (
          <TableContainer className="border-0 rounded-none">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Invoice #</TableHead>
                  <TableHead>Customer</TableHead>
                  <TableHead>Date</TableHead>
                  <TableHead>Mode</TableHead>
                  <TableHead className="text-right">Total Amount</TableHead>
                  <TableHead className="text-right">Balance Due</TableHead>
                  <TableHead className="text-center">Status</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody className={loading ? "elvora-data-loading" : "elvora-data-ready"}>
                {loading ? (
                  <TableRow>
                    <TableCell colSpan={7} className="h-24 text-center text-xs text-[#757771]">
                      Loading recent sales records
                    </TableCell>
                  </TableRow>
                ) : !data?.recentInvoices?.length ? (
                  <TableRow>
                    <TableCell colSpan={7} className="h-24 text-center text-xs text-[#757771]">
                      No sales invoices issued yet
                    </TableCell>
                  </TableRow>
                ) : (
                  data.recentInvoices.map((inv) => (
                    <TableRow key={inv.id}>
                      <TableCell className="font-mono text-xs font-medium text-[#3A6B4C]">
                        {inv.invoiceNumber}
                      </TableCell>
                      <TableCell className="text-xs font-medium text-[#1A1B19]">
                        {inv.customerName}
                      </TableCell>
                      <TableCell className="text-xs text-[#757771]">
                        {new Date(inv.invoiceDate).toLocaleDateString("en-IN", {
                          month: "short",
                          day: "numeric",
                          year: "numeric",
                        })}
                      </TableCell>
                      <TableCell className="text-xs">
                        <Badge variant="outline">{inv.paymentMode}</Badge>
                      </TableCell>
                      <TableCell className="text-right font-mono font-medium text-[#1A1B19] text-xs tabular-nums">
                        {formatINR(inv.grandTotal)}
                      </TableCell>
                      <TableCell className="text-right font-mono font-medium text-xs tabular-nums">
                        {inv.balanceAmount > 0 ? (
                          <span className="text-[#8F5C1B]">{formatINR(inv.balanceAmount)}</span>
                        ) : (
                          <span className="text-[#2F6644]">Paid in Full</span>
                        )}
                      </TableCell>
                      <TableCell className="text-center">
                        <Badge variant={inv.status === "FINALIZED" ? "success" : "default"}>
                          {inv.status}
                        </Badge>
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </TableContainer>
        )}

        {activeRecentTab === "purchases" && (
          <TableContainer className="border-0 rounded-none">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Bill / Challan #</TableHead>
                  <TableHead>Vendor / Supplier</TableHead>
                  <TableHead>Date</TableHead>
                  <TableHead className="text-right">Bill Value</TableHead>
                  <TableHead className="text-center">Payment Status</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody className={loading ? "elvora-data-loading" : "elvora-data-ready"}>
                {loading ? (
                  <TableRow>
                    <TableCell colSpan={5} className="h-24 text-center text-xs text-[#757771]">
                      Loading purchase bills
                    </TableCell>
                  </TableRow>
                ) : !data?.recentPurchases?.length ? (
                  <TableRow>
                    <TableCell colSpan={5} className="h-24 text-center text-xs text-[#757771]">
                      No purchase bills recorded yet
                    </TableCell>
                  </TableRow>
                ) : (
                  data.recentPurchases.map((bill) => (
                    <TableRow key={bill.id}>
                      <TableCell className="font-mono text-xs font-medium text-[#1A1B19]">
                        {bill.invoiceNumber}
                      </TableCell>
                      <TableCell className="text-xs font-medium text-[#1A1B19]">
                        {bill.supplierName}
                      </TableCell>
                      <TableCell className="text-xs text-[#757771]">
                        {new Date(bill.invoiceDate).toLocaleDateString("en-IN", {
                          month: "short",
                          day: "numeric",
                          year: "numeric",
                        })}
                      </TableCell>
                      <TableCell className="text-right font-mono font-medium text-[#1A1B19] text-xs tabular-nums">
                        {formatINR(bill.grandTotal)}
                      </TableCell>
                      <TableCell className="text-center">
                        <Badge
                          variant={
                            bill.paymentStatus === "PAID"
                              ? "success"
                              : bill.paymentStatus === "PARTIAL"
                              ? "warning"
                              : "default"
                          }
                        >
                          {bill.paymentStatus}
                        </Badge>
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </TableContainer>
        )}
      </div>
    </div>
  );
}
