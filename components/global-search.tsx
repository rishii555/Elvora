"use client";

import React, { useState, useEffect } from "react";
import {
  Search,
  Boxes,
  Users,
  Receipt,
  ArrowRight,
  LayoutDashboard,
  BarChart3,
  FileText,
  Landmark,
  Settings,
  Bot,
  Truck,
} from "lucide-react";
import { useRouter } from "next/navigation";
import { Dialog } from "./ui/dialog";
import { MOCK_PRODUCTS, MOCK_CUSTOMERS, MOCK_INVOICES } from "@/lib/mock/universal-data";
import { formatINR } from "@/lib/utils/format";

const JUMP_TO_PAGES = [
  { label: "Dashboard", sub: "Overview", href: "/dashboard", icon: LayoutDashboard },
  { label: "Counter POS", sub: "F2 billing", href: "/pos", icon: Receipt },
  { label: "Sales Invoices", sub: "GST bills", href: "/invoices", icon: FileText },
  { label: "Analytics", sub: "Revenue and KPIs", href: "/analytics", icon: BarChart3 },
  { label: "Inventory", sub: "Products and stock", href: "/inventory", icon: Boxes },
  { label: "Purchases", sub: "Supplier bills", href: "/purchases", icon: Truck },
  { label: "Customers", sub: "Khata and dues", href: "/customers", icon: Users },
  { label: "Accounting", sub: "Ledger and P&L", href: "/accounting", icon: Landmark },
  { label: "Elvori Assistant", sub: "Business help", href: "/assistant", icon: Bot },
  { label: "Settings", sub: "Preferences", href: "/settings", icon: Settings },
];

export function GlobalSearch() {
  const [isOpen, setIsOpen] = useState(false);
  const [query, setQuery] = useState("");
  const router = useRouter();

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === "k") {
        e.preventDefault();
        setIsOpen((prev) => !prev);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, []);

  const trimmed = query.trim().toLowerCase();

  const matchingPages = trimmed
    ? JUMP_TO_PAGES.filter(
        (p) =>
          p.label.toLowerCase().includes(trimmed) ||
          p.sub.toLowerCase().includes(trimmed)
      )
    : JUMP_TO_PAGES;

  const matchingProducts = trimmed
    ? MOCK_PRODUCTS.filter(
        (p) =>
          p.name.toLowerCase().includes(trimmed) ||
          p.code.toLowerCase().includes(trimmed) ||
          p.category.toLowerCase().includes(trimmed) ||
          p.hsnOrSac.includes(trimmed)
      ).slice(0, 4)
    : [];

  const matchingCustomers = trimmed
    ? MOCK_CUSTOMERS.filter(
        (c) =>
          c.name.toLowerCase().includes(trimmed) ||
          c.phone.includes(trimmed) ||
          (c.gstin && c.gstin.toLowerCase().includes(trimmed))
      ).slice(0, 3)
    : [];

  const matchingInvoices = trimmed
    ? MOCK_INVOICES.filter(
        (inv) =>
          inv.invoiceNumber.toLowerCase().includes(trimmed) ||
          inv.customerName.toLowerCase().includes(trimmed)
      ).slice(0, 3)
    : [];

  const handleSelect = (url: string) => {
    setIsOpen(false);
    setQuery("");
    router.push(url);
  };

  return (
    <>
      <button
        type="button"
        onClick={() => setIsOpen(true)}
        className="group flex h-9 items-center justify-between gap-3 rounded-xl border border-[#DCDAD3] bg-[#FAFAF7] pl-3 pr-1.5 text-xs text-[#757771] shadow-[0_1px_2px_rgba(24,24,22,0.04)] hover:border-[#C5C2B8] transition-[border-color,color] duration-150 sm:w-64"
      >
        <span className="flex items-center gap-2 truncate text-left font-normal text-[#757771] group-hover:text-[#1A1B19]">
          <Search className="h-3.5 w-3.5 shrink-0 text-[#757771]" strokeWidth={1.65} />
          <span>Search</span>
        </span>
        <kbd className="inline-flex items-center rounded border border-[#E3E1DC] bg-[#F2F0EB] px-1.5 py-0.5 font-mono text-[10px] font-medium text-[#757771]">
          ⌘K
        </kbd>
      </button>

      <Dialog
        isOpen={isOpen}
        onClose={() => setIsOpen(false)}
        title="Quick Search"
        description="Jump to a module or look up products, customers, and invoices"
        maxWidth="xl"
      >
        <div className="space-y-4">
          <div className="relative">
            <Search className="absolute left-3.5 top-3 h-4 w-4 text-[#757771]" strokeWidth={1.65} />
            <input
              type="text"
              autoFocus
              placeholder="Search pages, products, HSN, phone, or bill number"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              className="w-full rounded-xl border border-[#DCDAD3] bg-[#F5F4F0] pl-10 pr-4 py-2.5 text-sm text-[#1A1B19] placeholder:text-[#8E908A] focus:border-[#3A6B4C] focus:bg-[#FAFAF7] focus:outline-none focus:ring-2 focus:ring-[#3A6B4C]/20"
            />
          </div>

          {matchingPages.length > 0 && (
            <div>
              <h4 className="text-xs font-medium text-[#757771] mb-2">
                Jump to
              </h4>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-1">
                {matchingPages.slice(0, 8).map((page) => {
                  const Icon = page.icon;
                  return (
                    <button
                      key={page.href}
                      onClick={() => handleSelect(page.href)}
                      className="flex items-center justify-between rounded-lg border border-transparent px-3 py-2 text-left hover:bg-[#EFECE6] hover:border-[#E3E1DC] transition-colors duration-150"
                    >
                      <div className="flex items-center gap-2.5">
                        <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#EEECE6] text-[#4D4F4A]">
                          <Icon className="h-4 w-4" strokeWidth={1.6} />
                        </span>
                        <div>
                          <p className="text-xs font-medium text-[#1A1B19]">{page.label}</p>
                          <p className="text-[11px] text-[#757771]">{page.sub}</p>
                        </div>
                      </div>
                      <ArrowRight className="h-3.5 w-3.5 text-[#757771]" strokeWidth={1.6} />
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {trimmed &&
            matchingProducts.length === 0 &&
            matchingCustomers.length === 0 &&
            matchingInvoices.length === 0 &&
            matchingPages.length === 0 && (
              <div className="py-8 text-center text-xs text-[#757771]">
                No results found matching &quot;{query}&quot;
              </div>
            )}

          {trimmed && (
            <div className="space-y-4">
              {matchingProducts.length > 0 && (
                <div>
                  <h4 className="flex items-center gap-1.5 text-xs font-medium text-[#757771] mb-2">
                    <Boxes className="h-3.5 w-3.5" strokeWidth={1.6} /> Products ({matchingProducts.length})
                  </h4>
                  <div className="space-y-1">
                    {matchingProducts.map((p) => (
                      <button
                        key={p.id}
                        onClick={() => handleSelect("/inventory")}
                        className="flex w-full items-center justify-between rounded-lg p-2.5 text-left hover:bg-[#EFECE6] transition-colors duration-150"
                      >
                        <div>
                          <p className="text-xs font-medium text-[#1A1B19]">{p.name}</p>
                          <p className="text-[11px] text-[#757771] font-mono">
                            {p.code} · HSN {p.hsnOrSac} · {p.category}
                          </p>
                        </div>
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-medium text-[#3A6B4C] tabular-nums">{formatINR(p.sellingPrice)}</span>
                          <ArrowRight className="h-3.5 w-3.5 text-[#757771]" strokeWidth={1.6} />
                        </div>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {matchingCustomers.length > 0 && (
                <div>
                  <h4 className="flex items-center gap-1.5 text-xs font-medium text-[#757771] mb-2">
                    <Users className="h-3.5 w-3.5" strokeWidth={1.6} /> Customers ({matchingCustomers.length})
                  </h4>
                  <div className="space-y-1">
                    {matchingCustomers.map((c) => (
                      <button
                        key={c.id}
                        onClick={() => handleSelect("/customers")}
                        className="flex w-full items-center justify-between rounded-lg p-2.5 text-left hover:bg-[#EFECE6] transition-colors duration-150"
                      >
                        <div>
                          <p className="text-xs font-medium text-[#1A1B19]">{c.name}</p>
                          <p className="text-[11px] text-[#757771] font-mono">
                            {c.phone} {c.gstin ? `· ${c.gstin}` : ""}
                          </p>
                        </div>
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-medium text-amber-800 tabular-nums">
                            {c.outstandingBalance > 0 ? `${formatINR(c.outstandingBalance)} due` : "Clear"}
                          </span>
                          <ArrowRight className="h-3.5 w-3.5 text-[#757771]" strokeWidth={1.6} />
                        </div>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {matchingInvoices.length > 0 && (
                <div>
                  <h4 className="flex items-center gap-1.5 text-xs font-medium text-[#757771] mb-2">
                    <Receipt className="h-3.5 w-3.5" strokeWidth={1.6} /> Invoices ({matchingInvoices.length})
                  </h4>
                  <div className="space-y-1">
                    {matchingInvoices.map((inv) => (
                      <button
                        key={inv.id}
                        onClick={() => handleSelect("/invoices")}
                        className="flex w-full items-center justify-between rounded-lg p-2.5 text-left hover:bg-[#EFECE6] transition-colors duration-150"
                      >
                        <div>
                          <p className="text-xs font-medium font-mono text-[#3A6B4C]">{inv.invoiceNumber}</p>
                          <p className="text-[11px] text-[#757771]">
                            {inv.customerName} · {inv.date}
                          </p>
                        </div>
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-medium text-[#1A1B19] tabular-nums">{formatINR(inv.grandTotal)}</span>
                          <ArrowRight className="h-3.5 w-3.5 text-[#757771]" strokeWidth={1.6} />
                        </div>
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </Dialog>
    </>
  );
}
