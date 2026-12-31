import React from "react";
import type { Metadata } from "next";
import Link from "next/link";
import {
  Boxes,
  ShieldCheck,
  Keyboard,
  Calculator,
  FileSpreadsheet,
  ArrowRight,
  Users,
  HelpCircle,
  Receipt,
} from "lucide-react";
import { PublicHeader } from "@/components/public-header";
import { PublicFooter } from "@/components/public-footer";
import { HeroHairlineLedger } from "@/components/hero-hairline-ledger";
import { DashboardPreviewFrame } from "@/components/previews/dashboard-preview-frame";
import { PosPreviewFrame } from "@/components/previews/pos-preview-frame";
import { JsonLd } from "@/components/seo/json-ld";
import {
  getOrganizationSchema,
  getWebsiteSchema,
  getSoftwareApplicationSchema,
  getFaqSchema,
  siteConfig,
} from "@/lib/seo/config";

export const metadata: Metadata = {
  title: {
    absolute: "Elvora – GST Billing, Inventory & Business Management Software",
  },
  description:
    "Manage GST billing, inventory, sales, purchases, customers, expenses and business accounts with Elvora. Simplify daily operations and grow your business with one intelligent platform.",
  alternates: {
    canonical: siteConfig.url,
  },
  openGraph: {
    type: "website",
    locale: "en_IN",
    url: siteConfig.url,
    title: "Elvora – GST Billing, Inventory & Business Management Software",
    description:
      "Manage GST billing, inventory, sales, purchases, customers, expenses and business accounts with Elvora. Simplify daily operations and grow your business with one intelligent platform.",
    siteName: siteConfig.name,
    images: [
      {
        url: `${siteConfig.url}/og-image.png`,
        width: 1200,
        height: 630,
        alt: "Elvora – Business Management, GST Billing & Inventory SaaS",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "Elvora – GST Billing, Inventory & Business Management Software",
    description:
      "Manage GST billing, inventory, sales, purchases, customers, expenses and business accounts with Elvora. Simplify daily operations and grow your business with one intelligent platform.",
    images: [`${siteConfig.url}/og-image.png`],
  },
};

export default function HomePage() {
  const industries = [
    "Retail Stores",
    "Wholesalers & Distributors",
    "Electronics & Hardware",
    "Apparel & Footwear",
    "Manufacturing Supplies",
    "Food, Cafe & FMCG",
  ];

  const coreSolutions = [
    {
      title: "GST Billing Software",
      href: "/gst-billing-software",
      desc: "Compliant Indian GST invoicing with automatic CGST, SGST, and IGST splits and GSTR-ready exports.",
      icon: Calculator,
      tag: "Tax & GSTR",
    },
    {
      title: "Inventory & Stock Management",
      href: "/inventory-management-software",
      desc: "Variant-level stock tracking, low-stock alerts, warehouse stock control, and immutable audit movements.",
      icon: Boxes,
      tag: "Stock Control",
    },
    {
      title: "Counter POS Software",
      href: "/pos-software",
      desc: "Keyboard-first checkout desk with F2 quick search, barcode lookup, and 80mm thermal receipt print.",
      icon: Keyboard,
      tag: "Counter Desk",
    },
    {
      title: "Business Management Suite",
      href: "/business-management-software",
      desc: "Sales, purchases, customer Udhar Khata, supplier bills, and double-entry books connected automatically.",
      icon: ShieldCheck,
      tag: "Ledger & ERP",
    },
    {
      title: "Online Invoicing Software",
      href: "/online-invoicing-software",
      desc: "Digital invoices with embedded UPI QR codes and clean PDF printouts ready for email or WhatsApp.",
      icon: Receipt,
      tag: "Digital Bills",
    },
    {
      title: "Free GST Invoice Generator",
      href: "/invoice-generator",
      desc: "Generate formatted Indian GST invoices online without sign-up and print straight to A4 or PDF.",
      icon: FileSpreadsheet,
      tag: "Free Tool",
    },
  ];

  const operationalGuarantees = [
    {
      icon: Calculator,
      title: "Decimal-exact GST math",
      description:
        "All tax slabs (0%, 5%, 12%, 18%, 28%), intra-state CGST/SGST vs IGST routing, and legal round-off run through exact Decimal arithmetic.",
      meta: "Zero float drift",
    },
    {
      icon: ShieldCheck,
      title: "Isolated tenant books",
      description:
        "Customer khata, stock balances, and invoices are scoped to your store vault with transaction-enforced idempotency and audit logs.",
      meta: "Strict tenant isolation",
    },
    {
      icon: Users,
      title: "Connected party & cash ledgers",
      description:
        "Every finalized invoice, payment receipt, credit note, and expense posts straight into party balances and double-entry general ledger accounts.",
      meta: "Double-entry GL",
    },
  ];

  const faqs = [
    {
      q: "What is Elvora?",
      a: "Elvora is a GST billing, inventory, and business accounting platform built for Indian retailers, wholesalers, and commercial stores. It unifies fast counter POS, variant inventory, customer credit khata, and double-entry books.",
    },
    {
      q: "Does Elvora support Indian GST tax regulations accurately?",
      a: "Yes. Elvora supports official Indian GST slabs (0%, 5%, 12%, 18%, 28%), routes intra-state sales to CGST + SGST and inter-state sales to IGST using verified state codes, and generates structured exports for GSTR-1 and GSTR-3B filing.",
    },
    {
      q: "Can I use thermal printers with Elvora for walk-in retail sales?",
      a: "Yes. Elvora supports 3-inch (80mm) and 2-inch (58mm) thermal receipts as well as formal A4 GST tax invoices with bank details, terms, and authorized signature blocks.",
    },
    {
      q: "Does Elvora work on desktop computers and mobile devices?",
      a: "Yes. Elvora runs in modern web browsers across Windows, macOS, tablets, and mobile phones with responsive layouts.",
    },
    {
      q: "Is my business data private and secure?",
      a: "Yes. Elvora enforces strict multi-tenant authorization at every query and mutation boundary so your ledgers, customer records, and invoice history stay private to your workspace.",
    },
  ];

  return (
    <div className="flex min-h-screen flex-col bg-[#EBE9E5] text-[#4D4F4A]">
      <JsonLd
        data={[
          getOrganizationSchema(),
          getWebsiteSchema(),
          getSoftwareApplicationSchema(),
          getFaqSchema(faqs),
        ]}
      />

      <PublicHeader activeNav="home" />

      <main className="flex-1">
        {/* 1. Asymmetric Split Hero */}
        <section className="bg-[#EBE9E5] px-4 pt-10 pb-14 sm:px-6 lg:px-8 lg:pt-16 lg:pb-20">
          <div className="mx-auto max-w-7xl">
            <div className="grid grid-cols-1 items-center gap-10 lg:grid-cols-12 lg:gap-12 elvora-reveal">
              <div className="lg:col-span-7">
                <h1 className="max-w-2xl text-3xl font-medium tracking-[-0.025em] text-[#1A1B19] sm:text-5xl lg:text-[52px] lg:leading-[1.08]">
                  GST billing, counter POS, and Udhar Khata in{" "}
                  <span className="text-[#3A6B4C]">one daily ledger</span>
                </h1>

                <p className="mt-5 max-w-xl text-base sm:text-[18px] leading-relaxed text-[#4D4F4A]">
                  Run walk-in checkout, track SKU stock across warehouses, manage customer credit, and keep GSTR-ready accounts without juggling spreadsheets.
                </p>

                <div className="mt-7 flex flex-wrap items-center gap-3">
                  <Link
                    href="/register"
                    className="inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-[#1D1D1D] px-6 text-sm font-medium text-white shadow-[0_1px_2px_rgba(0,0,0,0.08),inset_0_1px_0_rgba(255,255,255,0.12)] hover:bg-[#3A6B4C] active:scale-[0.98] transition-[background-color,transform] duration-150"
                  >
                    Get Started Free
                    <ArrowRight className="h-4 w-4" strokeWidth={1.6} />
                  </Link>
                  <Link
                    href="/login"
                    className="inline-flex h-11 items-center justify-center rounded-xl border border-[#DCDAD3] bg-[#FAFAF7] px-6 text-sm font-medium text-[#1A1B19] hover:bg-[#EAE8E3] transition-colors duration-150"
                  >
                    Sign In
                  </Link>
                </div>

                <div className="mt-8 flex flex-wrap items-center gap-x-6 gap-y-2 border-t border-[#DCDAD3] pt-5 font-mono text-xs text-[#757771]">
                  <span>CGST · SGST · IGST</span>
                  <span>80mm Thermal + A4 PDF</span>
                  <span>Double-Entry General Ledger</span>
                </div>
              </div>

              <div className="lg:col-span-5">
                <HeroHairlineLedger />
              </div>
            </div>

            {/* Live Product Dashboard Preview */}
            <div className="mt-14">
              <DashboardPreviewFrame />

              <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-b border-[#DCDAD3] pb-6 text-xs text-[#757771]">
                <span>Built for Indian commercial stores:</span>
                <div className="flex flex-wrap items-center gap-2">
                  {industries.map((ind) => (
                    <span
                      key={ind}
                      className="rounded-md border border-[#E3E1DC] bg-[#FAFAF7] px-2.5 py-1 text-xs text-[#4D4F4A]"
                    >
                      {ind}
                    </span>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* 2. Solutions Ledger Index (Varied Editorial Rhythm) */}
        <section className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8 lg:py-20">
          <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
            <div className="lg:col-span-4">
              <h2 className="text-2xl font-medium tracking-tight text-[#1A1B19] sm:text-3xl">
                Every store workflow, under one roof
              </h2>
              <p className="mt-3 text-sm leading-relaxed text-[#4D4F4A]">
                Pick a module to explore how Elvora handles GST compliance, stock movements, counter billing, and accounting together.
              </p>
              <Link
                href="/invoice-generator"
                className="mt-5 inline-flex items-center gap-1.5 text-sm font-medium text-[#3A6B4C] hover:text-[#2D553C] transition-colors duration-150"
              >
                <span>Try free GST invoice generator</span>
                <ArrowRight className="h-4 w-4" strokeWidth={1.6} />
              </Link>
            </div>

            <div className="lg:col-span-8">
              <div className="divide-y divide-[#E3E1DC] overflow-hidden rounded-2xl border border-[#E3E1DC] bg-[#FAFAF7]">
                {coreSolutions.map((sol) => {
                  const Icon = sol.icon;
                  return (
                    <Link
                      key={sol.href}
                      href={sol.href}
                      className="group flex flex-col gap-3 p-5 sm:flex-row sm:items-center sm:justify-between hover:bg-[#F4F3EF] transition-colors duration-150"
                    >
                      <div className="flex items-start gap-4">
                        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#E5F0E5] text-[#3A6B4C] group-hover:bg-[#3A6B4C] group-hover:text-white transition-colors duration-150">
                          <Icon className="h-4 w-4" strokeWidth={1.6} />
                        </div>
                        <div>
                          <div className="flex flex-wrap items-center gap-2">
                            <h3 className="text-sm sm:text-base font-medium text-[#1A1B19] group-hover:text-[#3A6B4C] transition-colors duration-150">
                              {sol.title}
                            </h3>
                            <span className="rounded-md bg-[#EEECE7] px-2 py-0.5 font-mono text-[11px] text-[#4D4F4A]">
                              {sol.tag}
                            </span>
                          </div>
                          <p className="mt-1 text-xs sm:text-sm text-[#4D4F4A]">
                            {sol.desc}
                          </p>
                        </div>
                      </div>

                      <span className="inline-flex shrink-0 items-center gap-1 text-xs font-medium text-[#3A6B4C] pl-13 sm:pl-0">
                        <span>Explore</span>
                        <ArrowRight className="h-3.5 w-3.5" strokeWidth={1.6} />
                      </span>
                    </Link>
                  );
                })}
              </div>
            </div>
          </div>
        </section>

        {/* 3. Counter POS Preview Split */}
        <section className="border-y border-[#E3E1DC] bg-[#FAFAF7] px-4 py-16 sm:px-6 lg:px-8 lg:py-20">
          <div className="mx-auto max-w-7xl">
            <div className="grid grid-cols-1 items-center gap-8 lg:grid-cols-12">
              <div className="lg:col-span-4 space-y-4">
                <span className="inline-block rounded-md bg-[#E5F0E5] px-2.5 py-1 font-mono text-xs text-[#2F6644]">
                  F2 Lookup · F8 Print
                </span>
                <h2 className="text-2xl font-medium tracking-tight text-[#1A1B19] sm:text-3xl">
                  Built for rush-hour counter checkout
                </h2>
                <p className="text-sm leading-relaxed text-[#4D4F4A]">
                  Barcode scanning, keyboard-first cart entry, split UPI/cash tender, and instant 80mm thermal receipts keep billing lines moving without lag.
                </p>
                <Link
                  href="/pos-software"
                  className="inline-flex items-center gap-1.5 text-sm font-medium text-[#3A6B4C] hover:text-[#2D553C] transition-colors duration-150"
                >
                  <span>Explore Counter POS</span>
                  <ArrowRight className="h-4 w-4" strokeWidth={1.6} />
                </Link>
              </div>

              <div className="lg:col-span-8">
                <PosPreviewFrame />
              </div>
            </div>
          </div>
        </section>

        {/* 4. Core Operational Guarantees */}
        <section className="px-4 py-16 sm:px-6 lg:px-8 lg:py-20">
          <div className="mx-auto max-w-7xl">
            <div className="mb-10 flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
              <div>
                <h2 className="text-2xl font-medium tracking-tight text-[#1A1B19] sm:text-3xl">
                  Financial accuracy you can audit
                </h2>
                <p className="mt-1 text-sm text-[#757771]">
                  Designed so tax calculations, stock deductions, and ledger entries never drift out of sync
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
              {operationalGuarantees.map((item) => {
                const Icon = item.icon;
                return (
                  <div
                    key={item.title}
                    className="flex flex-col justify-between rounded-2xl border border-[#E3E1DC] bg-[#FAFAF7] p-6"
                  >
                    <div>
                      <div className="flex items-center justify-between">
                        <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#E5F0E5] text-[#3A6B4C]">
                          <Icon className="h-4 w-4" strokeWidth={1.6} />
                        </div>
                        <span className="font-mono text-xs text-[#757771]">{item.meta}</span>
                      </div>
                      <h3 className="mt-5 text-base font-medium text-[#1A1B19]">
                        {item.title}
                      </h3>
                      <p className="mt-2 text-sm leading-relaxed text-[#4D4F4A]">
                        {item.description}
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        {/* 5. Frequently Asked Questions */}
        <section className="border-t border-[#E3E1DC] bg-[#FAFAF7] px-4 py-16 sm:px-6 lg:px-8 lg:py-20">
          <div className="mx-auto max-w-4xl">
            <div className="mb-10">
              <h2 className="text-2xl font-medium tracking-tight text-[#1A1B19] sm:text-3xl">
                Frequently asked questions
              </h2>
              <p className="mt-2 text-sm text-[#757771]">
                Answers on GST compliance, thermal printing, and multi-tenant data privacy
              </p>
            </div>

            <div className="divide-y divide-[#E3E1DC] rounded-2xl border border-[#E3E1DC] bg-[#F4F3EF]">
              {faqs.map((faq) => (
                <div key={faq.q} className="p-5 sm:p-6">
                  <h3 className="flex items-center gap-2.5 text-sm sm:text-base font-medium text-[#1A1B19]">
                    <HelpCircle className="h-4 w-4 shrink-0 text-[#3A6B4C]" strokeWidth={1.6} />
                    <span>{faq.q}</span>
                  </h3>
                  <p className="mt-2 pl-6.5 text-xs sm:text-sm leading-relaxed text-[#4D4F4A]">
                    {faq.a}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </section>
      </main>

      <PublicFooter />
    </div>
  );
}
