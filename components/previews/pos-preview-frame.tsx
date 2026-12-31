"use client";

import React, { useState } from "react";
import { Search, Printer, Banknote, Smartphone, CreditCard } from "lucide-react";

const SAMPLE_CART = [
  {
    name: "Wall Hung Rimless Basin",
    meta: "SKU: SAN-BASIN-01 · HSN: 6910",
    qty: 2,
    rate: "₹2,850.00",
    total: "₹5,700.00",
  },
  {
    name: "Single Lever Concealed Diverter (Chrome)",
    meta: "SKU: CP-DIV-CH · HSN: 8481",
    qty: 1,
    rate: "₹3,450.00",
    total: "₹3,450.00",
  },
  {
    name: "Overhead Rain Shower 8x8 (SS 304)",
    meta: "SKU: CP-SHW-08 · HSN: 8481",
    qty: 3,
    rate: "₹1,200.00",
    total: "₹3,600.00",
  },
];

export function PosPreviewFrame() {
  const [tender, setTender] = useState<"cash" | "upi" | "card">("cash");

  return (
    <div className="overflow-hidden rounded-2xl border border-[#E3E1DC] bg-[#F4F3EF] p-2 sm:p-3 shadow-[0_8px_24px_rgba(24,24,22,0.05)]">
      <div className="rounded-xl border border-[#E3E1DC] bg-[#FAFAF7] p-3 sm:p-4">
        {/* Top Workspace Bar (no OS window dots) */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#ECEAE4] pb-3">
          <div className="flex items-center gap-2.5">
            <span className="rounded-md bg-[#E5F0E5] px-2 py-0.5 font-mono text-[11px] font-medium text-[#2F6644]">
              Counter POS
            </span>
            <span className="text-xs sm:text-sm font-medium text-[#1A1B19]">
              Walk-in Retail Checkout
            </span>
          </div>
          <div className="flex items-center gap-2 font-mono text-[11px] text-[#757771]">
            <kbd className="rounded border border-[#DCDAD3] bg-[#F2F0EB] px-1.5 py-0.5 text-[#4D4F4A]">
              F2
            </kbd>
            <span>Search</span>
            <kbd className="ml-2 rounded border border-[#DCDAD3] bg-[#F2F0EB] px-1.5 py-0.5 text-[#4D4F4A]">
              F8
            </kbd>
            <span>Print 80mm</span>
          </div>
        </div>

        {/* 12-Col POS Desk Split */}
        <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-12">
          {/* Left: Barcode Search + Cart Table */}
          <div className="lg:col-span-8 space-y-3">
            <div className="flex h-10 items-center gap-2.5 rounded-lg border border-[#DCDAD3] bg-[#F2F0EB] px-3 text-xs text-[#757771]">
              <Search className="h-4 w-4 text-[#757771]" strokeWidth={1.6} />
              <span>Scan barcode or press F2 to search inventory</span>
            </div>

            <div className="overflow-x-auto rounded-xl border border-[#E3E1DC] bg-[#FAFAF7]">
              <table className="w-full min-w-[460px] text-left text-xs">
                <thead className="border-b border-[#E3E1DC] bg-[#F2F0EB]/80 text-[#757771]">
                  <tr>
                    <th className="px-3.5 py-2.5 font-medium">Item description</th>
                    <th className="px-3 py-2.5 text-center font-medium">Qty</th>
                    <th className="px-3 py-2.5 text-right font-medium">Rate</th>
                    <th className="px-3.5 py-2.5 text-right font-medium">Total</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#ECEAE4]">
                  {SAMPLE_CART.map((item) => (
                    <tr key={item.meta} className="hover:bg-[#F4F3EF]">
                      <td className="px-3.5 py-3">
                        <p className="font-medium text-[#1A1B19]">{item.name}</p>
                        <p className="mt-0.5 font-mono text-[11px] text-[#757771]">{item.meta}</p>
                      </td>
                      <td className="px-3 py-3 text-center font-mono text-[#1A1B19] tabular-nums">
                        {item.qty}
                      </td>
                      <td className="px-3 py-3 text-right font-mono text-[#4D4F4A] tabular-nums">
                        {item.rate}
                      </td>
                      <td className="px-3.5 py-3 text-right font-mono font-medium text-[#1A1B19] tabular-nums">
                        {item.total}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Right: Quiet Stone Bill Summary Panel */}
          <div className="lg:col-span-4 flex flex-col justify-between rounded-xl border border-[#E3E1DC] bg-[#F2F0EB] p-4">
            <div>
              <div className="flex items-center justify-between border-b border-[#DCDAD3] pb-2.5">
                <span className="text-xs font-medium text-[#1A1B19]">Bill summary</span>
                <span className="font-mono text-[11px] text-[#3A6B4C]">Intra-state GST</span>
              </div>

              <div className="mt-3 space-y-2 text-xs">
                <div className="flex justify-between text-[#4D4F4A]">
                  <span>Taxable amount</span>
                  <span className="font-mono text-[#1A1B19] tabular-nums">₹10,805.08</span>
                </div>
                <div className="flex justify-between text-[#4D4F4A]">
                  <span>CGST (9%)</span>
                  <span className="font-mono text-[#1A1B19] tabular-nums">₹972.46</span>
                </div>
                <div className="flex justify-between text-[#4D4F4A]">
                  <span>SGST (9%)</span>
                  <span className="font-mono text-[#1A1B19] tabular-nums">₹972.46</span>
                </div>
              </div>

              <div className="mt-3 flex items-baseline justify-between border-t border-[#DCDAD3] pt-3">
                <span className="text-xs font-medium text-[#1A1B19]">Grand total</span>
                <span className="text-lg font-medium text-[#3A6B4C] tabular-nums">₹12,750.00</span>
              </div>
            </div>

            <div className="mt-4 space-y-2.5">
              <div className="grid grid-cols-3 gap-1.5">
                {[
                  { id: "cash" as const, label: "Cash", icon: Banknote },
                  { id: "upi" as const, label: "UPI", icon: Smartphone },
                  { id: "card" as const, label: "Card", icon: CreditCard },
                ].map((opt) => {
                  const Icon = opt.icon;
                  const active = tender === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setTender(opt.id)}
                      className={`inline-flex h-8 items-center justify-center gap-1 rounded-lg border text-[11px] font-medium transition-colors duration-150 ${
                        active
                          ? "border-[#3A6B4C] bg-[#3A6B4C] text-white"
                          : "border-[#DCDAD3] bg-[#FAFAF7] text-[#4D4F4A] hover:bg-[#EAE8E3]"
                      }`}
                    >
                      <Icon className="h-3.5 w-3.5" strokeWidth={1.6} />
                      <span>{opt.label}</span>
                    </button>
                  );
                })}
              </div>

              <div className="flex h-9 w-full items-center justify-center gap-2 rounded-lg bg-[#1D1D1D] text-xs font-medium text-white shadow-[0_1px_2px_rgba(0,0,0,0.08)]">
                <Printer className="h-3.5 w-3.5" strokeWidth={1.6} />
                <span>Save &amp; Print Bill (F8)</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
