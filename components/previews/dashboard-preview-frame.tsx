"use client";

import React, { useState } from "react";
import {
  LayoutDashboard,
  Receipt,
  Boxes,
  Truck,
  Users,
  Landmark,
  TrendingUp,
  CreditCard,
} from "lucide-react";
import { BrandEmblem } from "@/components/brand-emblem";

interface TrendDay {
  day: string;
  amount: number;
  bills: number;
}

const DATA_BY_RANGE: Record<
  "7d" | "30d",
  {
    todaySales: string;
    monthlySales: string;
    invoices: number;
    receivables: string;
    lowStock: number;
    profit: string;
    margin: string;
    trend: TrendDay[];
  }
> = {
  "7d": {
    todaySales: "₹42,850.00",
    monthlySales: "₹2,94,600.00",
    invoices: 118,
    receivables: "₹64,200.00",
    lowStock: 6,
    profit: "₹96,840.00",
    margin: "32.8% margin",
    trend: [
      { day: "Mon", amount: 24500, bills: 12 },
      { day: "Tue", amount: 38200, bills: 18 },
      { day: "Wed", amount: 31900, bills: 15 },
      { day: "Thu", amount: 51400, bills: 22 },
      { day: "Fri", amount: 44800, bills: 19 },
      { day: "Sat", amount: 61200, bills: 24 },
      { day: "Sun", amount: 42600, bills: 8 },
    ],
  },
  "30d": {
    todaySales: "₹42,850.00",
    monthlySales: "₹8,45,200.00",
    invoices: 342,
    receivables: "₹1,12,400.00",
    lowStock: 6,
    profit: "₹2,78,910.00",
    margin: "33.0% margin",
    trend: [
      { day: "W1", amount: 168000, bills: 72 },
      { day: "W2", amount: 194500, bills: 84 },
      { day: "W3", amount: 218000, bills: 91 },
      { day: "W4", amount: 264700, bills: 95 },
    ],
  },
};

function formatCompactINR(val: number): string {
  return `₹${val.toLocaleString("en-IN")}`;
}

export function DashboardPreviewFrame() {
  const [range, setRange] = useState<"7d" | "30d">("7d");
  const [hoveredDay, setHoveredDay] = useState<string | null>(null);

  const current = DATA_BY_RANGE[range];
  const maxSale = Math.max(...current.trend.map((d) => d.amount));
  const peakDay = current.trend.reduce((a, b) => (b.amount > a.amount ? b : a), current.trend[0]).day;

  const railIcons = [
    { icon: LayoutDashboard, label: "Overview", active: true },
    { icon: Receipt, label: "Counter POS", active: false },
    { icon: Boxes, label: "Inventory", active: false },
    { icon: Truck, label: "Purchases", active: false },
    { icon: Users, label: "Customers", active: false },
    { icon: Landmark, label: "Accounting", active: false },
  ];

  return (
    <div className="overflow-hidden rounded-2xl border border-[#E3E1DC] bg-[#FAFAF7] p-2 sm:p-3 shadow-[0_8px_28px_rgba(24,24,22,0.06)]">
      <div className="flex flex-col md:flex-row rounded-xl border border-[#E3E1DC] bg-[#F2F0EB] p-3 sm:p-4 gap-4">
        {/* Slim Navigation Rail matching DashboardLayout */}
        <aside className="hidden md:flex w-14 flex-col items-center justify-between py-2 shrink-0">
          <BrandEmblem size={28} variant="color" />
          <div className="flex flex-col items-center gap-1 rounded-xl border border-[#E3E1DC] bg-[#FAFAF7] p-1.5">
            {railIcons.map((item) => {
              const Icon = item.icon;
              return (
                <div
                  key={item.label}
                  title={item.label}
                  className={`flex h-8 w-8 items-center justify-center rounded-lg ${
                    item.active ? "bg-[#1D1D1D] text-white" : "text-[#757771]"
                  }`}
                >
                  <Icon className="h-4 w-4" strokeWidth={1.6} />
                </div>
              );
            })}
          </div>
          <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#3A6B4C] text-[11px] font-medium text-white">
            S
          </div>
        </aside>

        {/* Main Workspace Preview */}
        <div className="flex-1 space-y-4 min-w-0">
          {/* Top Bar */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="text-sm sm:text-base font-medium text-[#1A1B19]">
                Shree Ganesh Hardware &amp; Sanitary
              </p>
              <p className="text-xs text-[#757771]">
                Store dashboard overview · GSTIN 09AABCS1429B1Z5
              </p>
            </div>

            <div className="inline-flex items-center gap-1 rounded-lg border border-[#DCDAD3] bg-[#E3E0D8] p-0.5">
              {(["7d", "30d"] as const).map((key) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => {
                    setRange(key);
                    setHoveredDay(null);
                  }}
                  className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors duration-150 ${
                    range === key
                      ? "bg-[#FAFAF7] text-[#1A1B19] shadow-[0_1px_2px_rgba(0,0,0,0.05)]"
                      : "text-[#6E706B] hover:text-[#1A1B19]"
                  }`}
                >
                  {key === "7d" ? "Last 7 days" : "Last 30 days"}
                </button>
              ))}
            </div>
          </div>

          {/* Stat Row */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-xl border border-[#E3E1DC] bg-[#FAFAF7] p-4">
              <div className="flex items-center justify-between text-xs text-[#757771]">
                <span>Today&apos;s sales</span>
                <Receipt className="h-3.5 w-3.5" strokeWidth={1.6} />
              </div>
              <p className="mt-2.5 text-lg sm:text-xl font-medium text-[#1A1B19] tabular-nums">
                {current.todaySales}
              </p>
              <p className="mt-1 font-mono text-[11px] text-[#2F6644]">+18.2% vs yesterday</p>
            </div>

            <div className="rounded-xl border border-[#E3E1DC] bg-[#FAFAF7] p-4">
              <div className="flex items-center justify-between text-xs text-[#757771]">
                <span>Period turnover</span>
                <TrendingUp className="h-3.5 w-3.5" strokeWidth={1.6} />
              </div>
              <p className="mt-2.5 text-lg sm:text-xl font-medium text-[#1A1B19] tabular-nums">
                {current.monthlySales}
              </p>
              <p className="mt-1 font-mono text-[11px] text-[#757771] tabular-nums">
                {current.invoices} invoices issued
              </p>
            </div>

            <div className="rounded-xl border border-[#E3E1DC] bg-[#FAFAF7] p-4">
              <div className="flex items-center justify-between text-xs text-[#757771]">
                <span>Receivables (Udhar)</span>
                <CreditCard className="h-3.5 w-3.5" strokeWidth={1.6} />
              </div>
              <p className="mt-2.5 text-lg sm:text-xl font-medium text-[#8F5C1B] tabular-nums">
                {current.receivables}
              </p>
              <p className="mt-1 font-mono text-[11px] text-[#757771]">14 parties pending</p>
            </div>

            <div className="rounded-xl border border-[#E3E1DC] bg-[#FAFAF7] p-4">
              <div className="flex items-center justify-between text-xs text-[#757771]">
                <span>Low stock alert</span>
                <Boxes className="h-3.5 w-3.5" strokeWidth={1.6} />
              </div>
              <p className="mt-2.5 text-lg sm:text-xl font-medium text-[#B84134] tabular-nums">
                {current.lowStock} items
              </p>
              <p className="mt-1 font-mono text-[11px] text-[#757771]">Below reorder threshold</p>
            </div>
          </div>

          {/* Primary Chart (8 cols) + Profit & Ledger Mix List (4 cols) */}
          <div className="grid grid-cols-1 gap-3 lg:grid-cols-12">
            <div className="lg:col-span-8 rounded-xl border border-[#E3E1DC] bg-[#FAFAF7] p-4 sm:p-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="text-sm font-medium text-[#1A1B19]">Daily sales movement</h3>
                  <p className="text-xs text-[#757771]">Hover any bar to inspect gross GST revenue</p>
                </div>
                <span className="inline-flex items-center gap-1.5 rounded-md border border-[#E3E1DC] bg-[#F2F0EB] px-2 py-0.5 text-[11px] font-mono text-[#4D4F4A]">
                  <span className="h-2 w-2 rounded-sm bg-[#446F53]" />
                  Peak volume
                </span>
              </div>

              <div className="mt-5 flex h-44 items-end gap-2.5 border-b border-[#ECEAE4] pb-2 pt-8">
                {current.trend.map((pt) => {
                  const pct = Math.max(18, Math.round((pt.amount / maxSale) * 100));
                  const highlighted = (hoveredDay ?? peakDay) === pt.day;
                  return (
                    <div
                      key={pt.day}
                      onMouseEnter={() => setHoveredDay(pt.day)}
                      onMouseLeave={() => setHoveredDay(null)}
                      className="relative flex h-full flex-1 flex-col items-center justify-end cursor-pointer"
                    >
                      {highlighted && (
                        <div className="pointer-events-none -top-8 absolute rounded-lg border border-[#E3E1DC] bg-[#FAFAF7] px-2 py-1 text-center shadow-sm whitespace-nowrap">
                          <span className="font-mono text-[11px] font-medium text-[#1A1B19] tabular-nums">
                            {formatCompactINR(pt.amount)}
                          </span>
                        </div>
                      )}
                      <div
                        style={{ height: `${pct}%` }}
                        className={`w-full rounded-t-md transition-colors duration-150 ${
                          highlighted ? "elvora-bar-striped" : "bg-[#DCE3DC] hover:bg-[#A6C4AF]"
                        }`}
                      />
                    </div>
                  );
                })}
              </div>

              <div className="mt-2 flex items-center justify-between font-mono text-[11px] text-[#757771]">
                {current.trend.map((pt) => (
                  <span key={pt.day} className="flex-1 text-center">
                    {pt.day}
                  </span>
                ))}
              </div>
            </div>

            <div className="lg:col-span-4 rounded-xl border border-[#E3E1DC] bg-[#FAFAF7] p-4 sm:p-5 flex flex-col justify-between">
              <div>
                <h3 className="text-sm font-medium text-[#1A1B19]">Margin &amp; ledger mix</h3>
                <p className="text-xs text-[#757771]">Net profit &amp; tax ledger split</p>
              </div>

              <div className="my-4 space-y-3">
                <div>
                  <div className="flex items-baseline justify-between">
                    <span className="text-xs text-[#757771]">Estimated profit</span>
                    <span className="rounded bg-[#E5F0E5] px-1.5 py-0.5 font-mono text-[11px] text-[#2F6644]">
                      {current.margin}
                    </span>
                  </div>
                  <p className="mt-1 text-xl font-medium text-[#1A1B19] tabular-nums">{current.profit}</p>
                </div>

                {/* Single stacked proportion bar */}
                <div className="flex h-2.5 w-full overflow-hidden rounded-full bg-[#ECEAE4]">
                  <div className="h-full bg-[#3A6B4C]" style={{ width: "33%" }} />
                  <div className="h-full bg-[#C8D9DD]" style={{ width: "52%" }} />
                  <div className="h-full bg-[#E5DAB9]" style={{ width: "15%" }} />
                </div>

                <div className="space-y-1.5 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="flex items-center gap-2 text-[#4D4F4A]">
                      <span className="h-2 w-2 rounded-sm bg-[#3A6B4C]" />
                      Gross margin
                    </span>
                    <span className="font-mono text-[#1A1B19] tabular-nums">33%</span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="flex items-center gap-2 text-[#4D4F4A]">
                      <span className="h-2 w-2 rounded-sm bg-[#C8D9DD]" />
                      Inventory cost
                    </span>
                    <span className="font-mono text-[#1A1B19] tabular-nums">52%</span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="flex items-center gap-2 text-[#4D4F4A]">
                      <span className="h-2 w-2 rounded-sm bg-[#E5DAB9]" />
                      Credit (Udhar)
                    </span>
                    <span className="font-mono text-[#1A1B19] tabular-nums">15%</span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
