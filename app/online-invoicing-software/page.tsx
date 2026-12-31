import React from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { 
  ArrowRight, 
  Send, 
  Clock, 
  HelpCircle,
  QrCode,
  RefreshCw
} from "lucide-react";
import { PublicHeader } from "@/components/public-header";
import { PublicFooter } from "@/components/public-footer";
import { JsonLd } from "@/components/seo/json-ld";
import { getBreadcrumbSchema, getFaqSchema, siteConfig } from "@/lib/seo/config";

export const metadata: Metadata = {
  title: "Online Invoicing Software with Instant UPI QR",
  description:
    "Create professional digital invoices, share instant payment links via WhatsApp and email, and track unpaid accounts receivable in real time.",
  alternates: {
    canonical: `${siteConfig.url}/online-invoicing-software`,
  },
  openGraph: {
    title: "Online Invoicing Software with Instant UPI QR | Elvora",
    description:
      "Create professional digital invoices, share instant payment links via WhatsApp and email, and track unpaid accounts receivable in real time.",
    url: `${siteConfig.url}/online-invoicing-software`,
  },
};

const faqs = [
  {
    q: "Can I send invoices directly to my clients via WhatsApp?",
    a: "Yes. Every invoice generated in Elvora includes a one-click WhatsApp sharing trigger with a clean PDF preview and an itemized summary so clients can review and pay immediately on their smartphones.",
  },
  {
    q: "How does the dynamic UPI QR code on invoices work?",
    a: "Elvora generates a statutory Bharat QR / UPI string encoded with your store VPA and the exact payable decimal invoice amount. Customers can scan the QR code using Google Pay, PhonePe, Paytm, or BHIM without typing the amount manually, eliminating underpayment or mismatched transfers.",
  },
  {
    q: "Can I set up recurring invoices for monthly client retainers?",
    a: "Yes. For service businesses, agencies, and maintenance contractors, Elvora allows you to schedule automated recurring invoices with dynamic date placeholders and automated customer ledger postings.",
  },
  {
    q: "Does Elvora support both Indian GST invoices and export/international invoices?",
    a: "Yes. You can generate B2B/B2C Indian GST invoices with CGST/SGST/IGST breakdowns or switch to international export invoices with LUT reference declarations and multi-currency formats.",
  },
];

export default function OnlineInvoicingSoftwarePage() {
  const breadcrumbs = [
    { name: "Home", url: "/" },
    { name: "Online Invoicing Software", url: "/online-invoicing-software" },
  ];

  const features = [
    {
      icon: Send,
      title: "1-Click WhatsApp & Email Delivery",
      description: "Send branded PDF invoices directly to clients' mobile phones. Enjoy 90%+ open rates within 15 minutes of issuance.",
    },
    {
      icon: QrCode,
      title: "Dynamic UPI QR Payments",
      description: "Embed exact-amount UPI QR codes on both digital and printed invoices. Receive funds directly into your verified bank account.",
    },
    {
      icon: RefreshCw,
      title: "Automated Recurring Billing",
      description: "Put recurring monthly retainers, AMC maintenance contracts, and subscription fees on autopilot without manual re-entry.",
    },
    {
      icon: Clock,
      title: "Real-Time Payment Tracking",
      description: "Track whether invoices are unpaid, partially settled, or overdue. Trigger polite payment reminder statements with aging breakdown.",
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
            <span className="text-[#1A1B19] font-semibold">Online Invoicing Software</span>
          </nav>
        </div>

        {/* Hero Section */}
        <section className="relative overflow-hidden px-4 pt-10 pb-16 sm:px-6 lg:pt-16 lg:pb-20">
          <div className="mx-auto max-w-4xl text-center">
            <h1 className="text-3xl font-bold tracking-tight text-[#1A1B19] sm:text-4xl lg:text-5xl leading-tight">
              Create, Send & Track <br />
              <span className="text-[#3A6B4C]">Professional Invoices Online</span>
            </h1>

            <p className="mx-auto mt-5 max-w-2xl text-base sm:text-lg text-[#5B5D57] leading-relaxed">
              Get paid faster with crisp digital invoices. Built for consultancies, wholesalers, agencies, and retail merchants who need speed, precision, and instant payment settlement.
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
                href="/invoice-generator"
                className="inline-flex items-center rounded-lg border border-[#E3E1DC] bg-white px-6 py-3.5 text-sm font-semibold text-[#1A1B19] hover:bg-[#F3F1EC] transition-colors"
              >
                Try Free Generator Tool
              </Link>
            </div>
          </div>
        </section>

        {/* Feature Grid */}
        <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8 border-t border-[#E3E1DC]">
          <div className="text-center mb-12">
            <h2 className="text-2xl font-bold text-[#1A1B19] sm:text-3xl">
              Engineered for Prompt Client Settlements
            </h2>
            <p className="mt-2 text-sm text-[#64748B]">
              Every feature designed to remove payment friction and accelerate your cash flow
            </p>
          </div>

          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {features.map((feat) => {
              const Icon = feat.icon;
              return (
                <div
                  key={feat.title}
                  className="rounded-xl border border-[#E3E1DC] bg-white p-6 hover:shadow-md hover:border-[#DCD9D0] transition-colors flex flex-col justify-between"
                >
                  <div>
                    <div className="h-10 w-10 rounded-lg bg-[#EBF2ED] text-[#3A6B4C] flex items-center justify-center mb-4">
                      <Icon className="h-5 w-5" />
                    </div>
                    <h3 className="text-base font-bold text-[#1A1B19]">{feat.title}</h3>
                    <p className="mt-2 text-xs text-[#5B5D57] leading-relaxed">{feat.description}</p>
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {/* Invoicing Comparison */}
        <section className="bg-[#FAFAF7] py-16 border-t border-[#E3E1DC]">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <div className="max-w-3xl mx-auto text-center mb-12">
              <h2 className="text-2xl font-bold text-[#1A1B19] sm:text-3xl">
                Why Modern Businesses Switch from Word/Excel to Elvora
              </h2>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-6 max-w-5xl mx-auto">
              <div className="rounded-xl border border-[#E3E1DC] p-5 space-y-3 bg-[#F3F1EC]">
                <h3 className="text-sm font-bold text-[#1A1B19]">1. Zero Math Errors</h3>
                <p className="text-xs text-[#5B5D57] leading-relaxed">
                  Excel templates often have broken cell formulas leading to inaccurate tax totals. Elvora uses exact decimal computation and statutory rounding.
                </p>
              </div>

              <div className="rounded-xl border border-[#E3E1DC] p-5 space-y-3 bg-[#F3F1EC]">
                <h3 className="text-sm font-bold text-[#1A1B19]">2. Automatic Inventory Deductions</h3>
                <p className="text-xs text-[#5B5D57] leading-relaxed">
                  Invoicing in Word requires updating stock lists manually. Elvora automatically updates product stock counts the moment the invoice is saved.
                </p>
              </div>

              <div className="rounded-xl border border-[#E3E1DC] p-5 space-y-3 bg-[#F3F1EC]">
                <h3 className="text-sm font-bold text-[#1A1B19]">3. Instant Ledger Updates</h3>
                <p className="text-xs text-[#5B5D57] leading-relaxed">
                  Customer balances, aging receivables, and tax summaries update instantly in double-entry books without re-entering data into separate software.
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* FAQs */}
        <section className="mx-auto max-w-5xl px-4 py-16 sm:px-6 lg:px-8 border-t border-[#E3E1DC]">
          <div className="text-center mb-10">
            <h2 className="text-2xl font-bold text-[#1A1B19]">Frequently Asked Questions</h2>
            <p className="mt-2 text-sm text-[#64748B]">Everything you need to know about cloud invoicing with Elvora</p>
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

        {/* Bottom CTA */}
        <section className="bg-[#182C1E] text-white py-14 px-4 text-center">
          <div className="max-w-3xl mx-auto space-y-4">
            <h2 className="text-2xl sm:text-3xl font-medium text-[#FAFAF7]">Start Invoicing Smarter Today</h2>
            <p className="text-sm text-[#D5E2D7] max-w-xl mx-auto">
              Create and share your first professional online invoice in under 2 minutes with Elvora.
            </p>
            <div className="pt-2 flex flex-wrap justify-center gap-4">
              <Link
                href="/register"
                className="rounded-lg bg-[#FAFAF7] px-6 py-3 text-xs sm:text-sm font-medium text-[#1C3425] shadow-sm hover:bg-[#EAE8E3] transition-colors duration-150"
              >
                Register Your Store
              </Link>
              <Link
                href="/gst-billing-software"
                className="rounded-lg border border-white/25 bg-transparent px-6 py-3 text-xs sm:text-sm font-medium text-[#FAFAF7] hover:bg-white/10 transition-colors duration-150"
              >
                Learn About GST Compliance
              </Link>
            </div>
          </div>
        </section>
      </main>

      <PublicFooter />
    </div>
  );
}
