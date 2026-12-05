import React from "react";
import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { 
  ArrowRight, 
  Boxes, 
  Receipt, 
  BarChart3, 
  Users, 
  CheckCircle2, 
  HelpCircle
} from "lucide-react";
import { PublicHeader } from "@/components/public-header";
import { PublicFooter } from "@/components/public-footer";
import { JsonLd } from "@/components/seo/json-ld";
import { getBreadcrumbSchema, getFaqSchema, siteConfig } from "@/lib/seo/config";

export const metadata: Metadata = {
  title: "All-in-One Business Management Software for SMBs",
  description:
    "Unify billing, inventory control, party ledgers, and expense tracking. Eliminate fragmented software and run your entire business from a single dashboard.",
  alternates: {
    canonical: `${siteConfig.url}/business-management-software`,
  },
  openGraph: {
    title: "All-in-One Business Management Software for SMBs | Elvora",
    description:
      "Unify billing, inventory control, party ledgers, and expense tracking. Eliminate fragmented software and run your entire business from a single dashboard.",
    url: `${siteConfig.url}/business-management-software`,
  },
};

const faqs = [
  {
    q: "What makes Elvora different from disconnected accounting or billing software?",
    a: "Traditional setups require separate tools for billing, another for inventory, and manual ledger entries at month-end. Elvora connects every transaction: a counter sale automatically decrements item inventory, credits sales revenue, posts tax liability, and updates customer khata in one atomic operation.",
  },
  {
    q: "Can I manage multiple retail branches or team members on one account?",
    a: "Yes. Elvora provides role-based access control (OWNER, MANAGER, BILLER, ACCOUNTANT). You can invite staff members with granular permissions, allowing counter staff to bill without exposing sensitive profit-and-loss reports.",
  },
  {
    q: "Is my business data secure and backed up automatically?",
    a: "Yes. Every store is isolated within its own cryptographically verified multi-tenant workspace with strict row-level tenant boundary guards. All transactions are backed up on enterprise-grade cloud databases with 99.9% uptime.",
  },
  {
    q: "Can I migrate my existing customer list and product catalog into Elvora?",
    a: "Yes. Elvora supports fast Excel/CSV import for customer profiles, supplier books, and multi-attribute product catalogs with existing stock quantities.",
  },
];

export default function BusinessManagementSoftwarePage() {
  const breadcrumbs = [
    { name: "Home", url: "/" },
    { name: "Business Management Software", url: "/business-management-software" },
  ];

  const pillars = [
    {
      icon: Receipt,
      title: "Counter POS & Invoicing",
      description: "Fast keyboard-driven checkout (F2 search, F8 print) producing 58mm/80mm thermal receipts and formal A4 GST tax invoices.",
    },
    {
      icon: Boxes,
      title: "Real-Time Stock Ledger",
      description: "Track physical goods with SKU variants, sizes, and colors. Receive automated alerts before top-selling items hit stockout levels.",
    },
    {
      icon: Users,
      title: "Parties & Udhar Khata",
      description: "Manage customer credit limits, outstanding balances, and aging receivables alongside supplier procurement ledgers.",
    },
    {
      icon: BarChart3,
      title: "Double-Entry Financials",
      description: "Instant profit-and-loss statements, cash flow monitoring, operating expense categorization, and GSTR-1 audit exports.",
    },
  ];

  return (
    <div className="flex min-h-screen flex-col bg-[#EBE9E5] text-[#5B5D57]">
      <JsonLd data={[getBreadcrumbSchema(breadcrumbs), getFaqSchema(faqs)]} />

      <PublicHeader />

      <main className="flex-1">
        {/* Breadcrumb Navigation */}
        <div className="mx-auto max-w-7xl px-4 pt-6 sm:px-6 lg:px-8">
          <nav className="flex items-center gap-2 text-xs text-[#757771] font-medium">
            <Link href="/" className="hover:text-[#3A6B4C] transition-colors">Home</Link>
            <span>/</span>
            <span className="text-[#1A1B19] font-semibold">Business Management Software</span>
          </nav>
        </div>

        {/* Hero Section */}
        <section className="relative overflow-hidden px-4 pt-10 pb-16 sm:px-6 lg:pt-16 lg:pb-20">
          <div className="mx-auto max-w-4xl text-center">
            <h1 className="text-3xl font-bold tracking-tight text-[#1A1B19] sm:text-4xl lg:text-5xl leading-tight">
              One Unified Platform to Run <br />
              <span className="text-[#3A6B4C]">Your Entire Business Operation</span>
            </h1>

            <p className="mx-auto mt-5 max-w-2xl text-base sm:text-lg text-[#5B5D57] leading-relaxed">
              Eliminate software silos. Coordinate sales, counter billing, stock audits, customer credit khata, and automated accounting in one intelligent cloud dashboard.
            </p>

            <div className="mt-8 flex flex-wrap items-center justify-center gap-4">
              <Link
                href="/register"
                className="inline-flex items-center gap-2 rounded-lg bg-[#1D1D1D] px-6 py-3.5 text-sm font-semibold text-white hover:bg-[#3A6B4C] transition-colors"
              >
                Get Started Today
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                href="/login"
                className="inline-flex items-center rounded-lg border border-[#E3E1DC] bg-white px-6 py-3.5 text-sm font-semibold text-[#1A1B19] hover:bg-[#F3F1EC] transition-colors"
              >
                Sign In to Store
              </Link>
            </div>

            {/* Business Suite Dashboard Preview Screenshot */}
            <div className="mx-auto mt-12 max-w-5xl overflow-hidden rounded-2xl border border-[#E3E1DC] bg-white p-2 sm:p-3 shadow-xl shadow-slate-200/50">
              <Image
                src="/images/elvora-financial-dashboard-overview.webp"
                alt="Elvora Business Management Suite Live Dashboard Overview"
                width={1000}
                height={650}
                priority
                className="w-full rounded-xl object-cover"
              />
            </div>
          </div>
        </section>

        {/* Core Pillars Grid */}
        <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8 border-t border-[#E3E1DC]">
          <div className="text-center mb-12">
            <h2 className="text-2xl font-bold text-[#1A1B19] sm:text-3xl">
              Connected Operations, Zero Manual Data Sync
            </h2>
            <p className="mt-2 text-sm text-[#64748B]">
              Every department functions seamlessly with unified database records
            </p>
          </div>

          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {pillars.map((pillar) => {
              const Icon = pillar.icon;
              return (
                <div
                  key={pillar.title}
                  className="rounded-xl border border-[#E3E1DC] bg-white p-6 hover:shadow-md hover:border-[#DCD9D0] transition-colors flex flex-col justify-between"
                >
                  <div>
                    <div className="h-10 w-10 rounded-lg bg-[#EBF2ED] text-[#3A6B4C] flex items-center justify-center mb-4">
                      <Icon className="h-5 w-5" />
                    </div>
                    <h3 className="text-base font-bold text-[#1A1B19]">{pillar.title}</h3>
                    <p className="mt-2 text-xs text-[#5B5D57] leading-relaxed">{pillar.description}</p>
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {/* Operational Workflow Comparison */}
        <section className="bg-[#FAFAF7] py-16 border-t border-[#E3E1DC]">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <div className="max-w-3xl mx-auto text-center mb-12">
              <h2 className="text-2xl font-bold text-[#1A1B19] sm:text-3xl">
                The Disconnected Old Way vs The Elvora Advantage
              </h2>
              <p className="mt-2 text-sm text-[#64748B]">
                Why high-growth businesses choose unified software architecture
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-8 max-w-4xl mx-auto">
              <div className="rounded-xl border border-rose-200 bg-rose-50/30 p-6 space-y-4">
                <span className="text-xs font-bold text-rose-600">
                  Fragmented Traditional Setup
                </span>
                <ul className="space-y-3 text-xs text-[#4D4F4A]">
                  <li className="flex items-start gap-2">
                    <span className="text-rose-500 font-bold">✕</span>
                    <span>Offline billing software that does not sync with live warehouse stock.</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <span className="text-rose-500 font-bold">✕</span>
                    <span>Handwritten khata registers leading to disputed balances and lost receivables.</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <span className="text-rose-500 font-bold">✕</span>
                    <span>Manual spreadsheet tallying at month-end prone to tax calculation errors.</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <span className="text-rose-500 font-bold">✕</span>
                    <span>Lack of role permissions exposing private profit metrics to counter staff.</span>
                  </li>
                </ul>
              </div>

              <div className="rounded-xl border border-emerald-200 bg-emerald-50/30 p-6 space-y-4">
                <span className="text-xs font-bold text-emerald-700">
                  The Elvora Cloud Solution
                </span>
                <ul className="space-y-3 text-xs text-[#4D4F4A]">
                  <li className="flex items-start gap-2">
                    <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0 mt-0.5" />
                    <span>Instant atomic inventory deduction upon checkout across all counters.</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0 mt-0.5" />
                    <span>Digital ledger statements with dynamic UPI QR payment links sent to customers.</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0 mt-0.5" />
                    <span>Real-time double-entry ledgers generating one-click P&L and GSTR returns.</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0 mt-0.5" />
                    <span>Granular RBAC guards (Owner, Manager, Biller, Accountant) protecting financial data.</span>
                  </li>
                </ul>
              </div>
            </div>
          </div>
        </section>

        {/* FAQ Section */}
        <section className="mx-auto max-w-5xl px-4 py-16 sm:px-6 lg:px-8 border-t border-[#E3E1DC]">
          <div className="text-center mb-10">
            <h2 className="text-2xl font-bold text-[#1A1B19]">Frequently Asked Questions</h2>
            <p className="mt-2 text-sm text-[#64748B]">Clear answers to common questions about Elvora business management</p>
          </div>

          <div className="space-y-4">
            {faqs.map((faq) => (
              <div key={faq.q} className="rounded-xl border border-[#E3E1DC] bg-white p-5">
                <h3 className="text-sm font-bold text-[#1A1B19] flex items-center gap-2">
                  <HelpCircle className="h-4 w-4 text-[#3A6B4C] shrink-0" />
                  {faq.q}
                </h3>
                <p className="mt-2 text-xs text-[#5B5D57] leading-relaxed pl-6">{faq.a}</p>
              </div>
            ))}
          </div>
        </section>

        {/* Bottom CTA Banner */}
        <section className="bg-[#182C1E] text-white py-14 px-4 text-center">
          <div className="max-w-3xl mx-auto space-y-4">
            <h2 className="text-2xl sm:text-3xl font-semibold">Ready to Modernize Your Business Operations?</h2>
            <p className="text-sm text-blue-100 max-w-xl mx-auto">
              Experience fast billing, automated stock audits, and real-time ledger accounting with Elvora today.
            </p>
            <div className="pt-2 flex justify-center gap-4">
              <Link
                href="/register"
                className="rounded-lg bg-white px-6 py-3 text-xs sm:text-sm font-bold text-[#3A6B4C] shadow-sm hover:bg-[#EAE8E3] transition-colors"
              >
                Get Started Today
              </Link>
              <Link
                href="/contact"
                className="rounded-lg border border-blue-400 bg-transparent px-6 py-3 text-xs sm:text-sm font-bold text-white hover:bg-blue-800/50 transition-colors"
              >
                Contact Sales
              </Link>
            </div>
          </div>
        </section>
      </main>

      <PublicFooter />
    </div>
  );
}
