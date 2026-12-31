import React from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { 
  Layers, 
  AlertTriangle, 
  ArrowRight, 
  Barcode, 
  ShieldCheck, 
  PackageCheck, 
  History, 
  HelpCircle 
} from "lucide-react";
import { PublicHeader } from "@/components/public-header";
import { PublicFooter } from "@/components/public-footer";
import { JsonLd } from "@/components/seo/json-ld";
import { getBreadcrumbSchema, getFaqSchema, siteConfig } from "@/lib/seo/config";

export const metadata: Metadata = {
  title: "Real-Time Inventory & Stock Management Software",
  description:
    "Track stock levels, product variants, and reorder alerts in real time. Eliminate stockouts, record stock adjustments, and maintain a complete audit ledger.",
  alternates: {
    canonical: `${siteConfig.url}/inventory-management-software`,
  },
  openGraph: {
    title: "Real-Time Inventory & Stock Management Software | Elvora",
    description:
      "Track stock levels, product variants, and reorder alerts in real time. Eliminate stockouts, record stock adjustments, and maintain a complete audit ledger.",
    url: `${siteConfig.url}/inventory-management-software`,
  },
};

const faqs = [
  {
    q: "Can I manage product variants like different sizes and colors under one parent product?",
    a: "Yes. Elvora natively supports product variants. You can have a single product (e.g. Formal Shirt) with distinct variants for Size (M, L, XL), Color, or Finish, each with its own barcode, SKU, and stock count.",
  },
  {
    q: "How does Elvora prevent negative inventory?",
    a: "Elvora enforces a strict database-level negative stock prevention policy. When billing an item, the system verifies available physical stock before committing the sale, preventing phantom inventory.",
  },
  {
    q: "Can I bulk import our existing inventory from an Excel spreadsheet?",
    a: "Yes. Elvora includes a high-speed CSV Import tool with automated schema validation. It checks HSN codes, GST rates, cost prices, selling prices, and opening balances before importing.",
  },
  {
    q: "Does Elvora support weighted average cost valuation for balance sheets?",
    a: "Yes. Every stock receipt from purchase bills updates the weighted average purchase cost of the variant, allowing real-time valuation of your stock on hand.",
  },
];

export default function InventorySoftwarePage() {
  const breadcrumbs = [
    { name: "Home", url: "/" },
    { name: "Inventory Management Software", url: "/inventory-management-software" },
  ];

  return (
    <div className="flex min-h-screen flex-col bg-[#EBE9E5] text-[#5B5D57]">
      <JsonLd data={[getBreadcrumbSchema(breadcrumbs), getFaqSchema(faqs)]} />

      <PublicHeader activeNav="inventory" />

      <main className="flex-1">
        {/* Breadcrumb Navigation */}
        <div className="mx-auto max-w-7xl px-4 pt-6 sm:px-6 lg:px-8">
          <nav className="flex items-center gap-2 text-xs text-[#757771] font-medium">
            <Link href="/" className="hover:text-[#3A6B4C] transition-colors">Home</Link>
            <span>/</span>
            <span className="text-[#1A1B19] font-semibold">Inventory Management Software</span>
          </nav>
        </div>

        {/* Hero Section */}
        <section className="px-4 pt-12 pb-16 sm:px-6 lg:pt-16 lg:pb-20">
          <div className="mx-auto max-w-4xl text-center space-y-6">
            <h1 className="text-3xl font-bold tracking-tight text-[#1A1B19] sm:text-4xl lg:text-5xl leading-tight">
              Total Stock Visibility Across Store, <br className="hidden sm:inline" />
              <span className="text-[#3A6B4C]">Godowns, and Distribution Hubs.</span>
            </h1>

            <p className="mx-auto max-w-2xl text-base sm:text-lg text-[#5B5D57] leading-relaxed">
              Stop guessing your stock levels. Track variants, automate reorders, eliminate shrinkage, and know your true inventory valuation at any moment.
            </p>

            <div className="pt-4 flex flex-wrap items-center justify-center gap-3.5 sm:gap-4">
              <Link
                href="/register"
                className="inline-flex items-center gap-2 rounded-lg bg-[#1D1D1D] px-6 py-3 text-sm sm:text-base font-semibold text-white shadow-sm hover:bg-[#3A6B4C] transition-colors"
              >
                Get Started Today
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                href="/login"
                className="inline-flex items-center rounded-lg border border-[#E3E1DC] bg-white px-6 py-3.5 text-sm sm:text-base font-semibold text-[#1A1B19] hover:bg-[#F3F1EC] transition-colors"
              >
                Sign In to Store
              </Link>
            </div>
          </div>
        </section>

        {/* Feature Grid */}
        <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8 border-t border-[#E3E1DC]">
          <div className="text-center mb-12">
            <h2 className="text-2xl font-bold text-[#1A1B19] sm:text-3xl">
              Engineered for Modern Indian Retailers and Wholesalers
            </h2>
            <p className="mt-2 text-sm text-[#64748B]">
              Full variant support, atomic deductions, and audit ledgers that keep your stock 100% accurate
            </p>
          </div>

          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            <div className="rounded-xl border border-[#E3E1DC] bg-white p-6 flex flex-col justify-between">
              <div>
                <div className="flex h-11 w-11 items-center justify-center rounded-lg bg-[#EBF2ED] text-[#3A6B4C] border border-[#D4E2D8]">
                  <Layers className="h-5 w-5" />
                </div>
                <h3 className="mt-4 text-base font-bold text-[#1A1B19]">Multi-Variant Management</h3>
                <p className="mt-2 text-xs sm:text-sm text-[#5B5D57] leading-relaxed">
                  Organize complex inventories with SKUs for sizes, finishes, colors, and packaging units under unified parent products.
                </p>
              </div>
              <div className="mt-4 pt-3 border-t border-[#ECEAE4] text-xs font-semibold text-[#3A6B4C]">
                Size, finish, color, and packaging
              </div>
            </div>

            <div className="rounded-xl border border-[#E3E1DC] bg-white p-6 flex flex-col justify-between">
              <div>
                <div className="flex h-11 w-11 items-center justify-center rounded-lg bg-amber-50 text-amber-600 border border-amber-100">
                  <AlertTriangle className="h-5 w-5" />
                </div>
                <h3 className="mt-4 text-base font-bold text-[#1A1B19]">Low-Stock Alerts & Thresholds</h3>
                <p className="mt-2 text-xs sm:text-sm text-[#5B5D57] leading-relaxed">
                  Define safety stock thresholds per item. The system triggers warnings before top sellers run out so you can issue purchase orders in advance.
                </p>
              </div>
              <div className="mt-4 pt-3 border-t border-[#ECEAE4] text-xs font-semibold text-amber-600">
                Eliminates out-of-stock revenue loss
              </div>
            </div>

            <div className="rounded-xl border border-[#E3E1DC] bg-white p-6 flex flex-col justify-between">
              <div>
                <div className="flex h-11 w-11 items-center justify-center rounded-lg bg-emerald-50 text-emerald-600 border border-emerald-100">
                  <Barcode className="h-5 w-5" />
                </div>
                <h3 className="mt-4 text-base font-bold text-[#1A1B19]">Barcode Scanning & SKU Generation</h3>
                <p className="mt-2 text-xs sm:text-sm text-[#5B5D57] leading-relaxed">
                  Scan pre-printed manufacturer EAN/UPC barcodes or generate sequential internal store SKUs with one click.
                </p>
              </div>
              <div className="mt-4 pt-3 border-t border-[#ECEAE4] text-xs font-semibold text-emerald-600">
                Plug-and-play barcode scanners
              </div>
            </div>

            <div className="rounded-xl border border-[#E3E1DC] bg-white p-6 flex flex-col justify-between">
              <div>
                <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-[#E5F0E5] text-[#3A6B4C] border border-[#C6DBD0]">
                  <History className="h-5 w-5" strokeWidth={1.6} />
                </div>
                <h3 className="mt-4 text-base font-bold text-[#1A1B19]">Stock Movement Audit Ledger</h3>
                <p className="mt-2 text-xs sm:text-sm text-[#5B5D57] leading-relaxed">
                  Every addition, sale, purchase receipt, adjustment, and return records an immutable audit ledger entry with timestamp and user attribution.
                </p>
              </div>
              <div className="mt-4 pt-3 border-t border-[#ECEAE4] text-xs font-semibold text-purple-600">
                Complete traceability & zero shrinkage
              </div>
            </div>

            <div className="rounded-xl border border-[#E3E1DC] bg-white p-6 flex flex-col justify-between">
              <div>
                <div className="flex h-11 w-11 items-center justify-center rounded-lg bg-teal-50 text-teal-600 border border-teal-100">
                  <ShieldCheck className="h-5 w-5" />
                </div>
                <h3 className="mt-4 text-base font-bold text-[#1A1B19]">Strict Negative Stock Guard</h3>
                <p className="mt-2 text-xs sm:text-sm text-[#5B5D57] leading-relaxed">
                  Ensures cashiers cannot bill inventory that does not exist in store, protecting balance sheets from phantom stock corruption.
                </p>
              </div>
              <div className="mt-4 pt-3 border-t border-[#ECEAE4] text-xs font-semibold text-teal-600">
                Configurable per business policy
              </div>
            </div>

            <div className="rounded-xl border border-[#E3E1DC] bg-white p-6 flex flex-col justify-between">
              <div>
                <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-[#EEECE7] text-[#1A1B19] border border-[#DCDAD3]">
                  <PackageCheck className="h-5 w-5" strokeWidth={1.6} />
                </div>
                <h3 className="mt-4 text-base font-bold text-[#1A1B19]">Real-Time Stock Valuation</h3>
                <p className="mt-2 text-xs sm:text-sm text-[#5B5D57] leading-relaxed">
                  Calculates total monetary value of on-hand stock based on weighted average purchase costs, ready for tax filing and lender audits.
                </p>
              </div>
              <div className="mt-4 pt-3 border-t border-[#ECEAE4] text-xs font-medium text-[#3A6B4C]">
                Weighted average cost formula
              </div>
            </div>
          </div>
        </section>

        {/* FAQs */}
        <section className="bg-[#FAFAF7] border-t border-[#E3E1DC] px-4 py-16 sm:px-6 lg:py-20">
          <div className="mx-auto max-w-4xl space-y-8">
            <div className="text-center">
              <h2 className="text-2xl font-bold text-[#1A1B19] sm:text-3xl">
                Inventory Software FAQs
              </h2>
              <p className="mt-2 text-sm text-[#64748B]">
                Answers to common inventory and warehouse management questions
              </p>
            </div>

            <div className="space-y-4">
              {faqs.map((faq) => (
                <div
                  key={faq.q}
                  className="rounded-xl border border-[#E3E1DC] bg-[#EBE9E5] p-5 transition-colors hover:border-[#DCD9D0]"
                >
                  <h3 className="text-sm font-bold text-[#1A1B19] flex items-center gap-2">
                    <HelpCircle className="h-4 w-4 text-[#3A6B4C] shrink-0" />
                    {faq.q}
                  </h3>
                  <p className="mt-2 text-xs sm:text-sm text-[#5B5D57] leading-relaxed pl-6">
                    {faq.a}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* CTA */}
        <section className="bg-[#FAFAF7] border-t border-[#E3E1DC] px-4 py-16 text-center">
          <div className="mx-auto max-w-3xl space-y-4">
            <h2 className="text-2xl font-bold text-[#1A1B19] sm:text-3xl">
              Gain Total Control Over Your Stock Today
            </h2>
            <p className="text-sm text-[#5B5D57]">
              Start tracking products, variants, and stock balances with zero hardware setup.
            </p>
            <div className="pt-2">
              <Link
                href="/register"
                className="inline-flex items-center gap-2 rounded-lg bg-[#1D1D1D] px-6 py-3 text-sm font-semibold text-white shadow-sm hover:bg-[#3A6B4C] transition-colors"
              >
                Get Started Today
                <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
          </div>
        </section>
      </main>

      <PublicFooter />
    </div>
  );
}
