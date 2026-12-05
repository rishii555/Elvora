import React from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { PublicHeader } from "@/components/public-header";
import { PublicFooter } from "@/components/public-footer";
import { JsonLd } from "@/components/seo/json-ld";
import { getBreadcrumbSchema, getFaqSchema, siteConfig } from "@/lib/seo/config";
import { InvoiceGeneratorClient } from "./client";

export const metadata: Metadata = {
  title: "Online GST Invoice Generator & PDF Maker",
  description:
    "Generate professional, GST-compliant tax invoices online for free. Download PDF invoices, add custom business logos, and print clean A4 bills instantly.",
  alternates: {
    canonical: `${siteConfig.url}/invoice-generator`,
  },
  openGraph: {
    title: "Online GST Invoice Generator & PDF Maker | Elvora",
    description:
      "Generate professional, GST-compliant tax invoices online for free. Download PDF invoices, add custom business logos, and print clean A4 bills instantly.",
    url: `${siteConfig.url}/invoice-generator`,
  },
};

const faqs = [
  {
    q: "Is this GST invoice generator completely free?",
    a: "Yes. You can generate, customize, and print single invoices without registering an account. To save invoices permanently in cloud ledgers, automate inventory, and track customer dues, you can register for an Elvora business account.",
  },
  {
    q: "Does this invoice format comply with Indian GST Council rules?",
    a: "Yes. It includes all mandatory fields required under Rule 46 of the CGST Rules, including sequential invoice numbering, seller GSTIN, buyer GSTIN, place of supply, HSN codes, and itemized CGST/SGST/IGST breakdowns.",
  },
  {
    q: "Can I save this invoice as a PDF?",
    a: "Yes. When you click 'Print / Save PDF', your browser's print dialog will open where you can select 'Save as PDF' to save a clean electronic document.",
  },
];

export default function InvoiceGeneratorPage() {
  const breadcrumbs = [
    { name: "Home", url: "/" },
    { name: "Free Invoice Generator", url: "/invoice-generator" },
  ];

  return (
    <div className="flex min-h-screen flex-col bg-[#EBE9E5] text-[#5B5D57] print:bg-white print:text-black">
      <JsonLd data={[getBreadcrumbSchema(breadcrumbs), getFaqSchema(faqs)]} />

      {/* Website Header - Hidden in Print */}
      <div className="print:hidden">
        <PublicHeader activeNav="invoice-gen" />
      </div>

      <main className="flex-1 print:p-0 print:m-0 print:w-full">
        {/* Breadcrumb Navigation - Hidden in Print */}
        <div className="mx-auto max-w-7xl px-4 pt-6 sm:px-6 lg:px-8 print:hidden">
          <nav className="flex items-center gap-2 text-xs text-[#757771] font-medium">
            <Link href="/" className="hover:text-[#3A6B4C] transition-colors">Home</Link>
            <span>/</span>
            <span className="text-[#1A1B19] font-semibold">Free GST Invoice Generator</span>
          </nav>
        </div>

        {/* Hero Section - Hidden in Print */}
        <section className="px-4 pt-8 pb-8 sm:px-6 text-center space-y-3 print:hidden">
          <h1 className="text-3xl font-semibold tracking-tight text-[#1A1B19] sm:text-4xl">
            Free Online Indian GST Invoice Generator
          </h1>
          <p className="mx-auto max-w-2xl text-xs sm:text-sm text-[#5B5D57]">
            Create, calculate, and print professional GST tax invoices. Fast, accurate, and compliant with Indian tax regulations.
          </p>
        </section>

        {/* Interactive Client Tool & Dedicated Print Area */}
        <section className="mx-auto max-w-5xl px-4 pb-16 sm:px-6 lg:px-8 print:max-w-none print:p-0 print:m-0 print:w-full">
          <InvoiceGeneratorClient />
        </section>

        {/* SEO Explanatory Guide Section - Hidden in Print */}
        <section className="bg-[#FAFAF7] border-t border-[#E3E1DC] px-4 py-16 sm:px-6 lg:py-20 print:hidden">
          <div className="mx-auto max-w-4xl space-y-8">
            <div className="space-y-4">
              <h2 className="text-2xl font-bold text-[#1A1B19] sm:text-3xl">
                Mandatory Elements of a Valid Indian GST Tax Invoice
              </h2>
              <p className="text-sm text-[#5B5D57] leading-relaxed">
                Under Section 31 of the CGST Act, 2017 read with Rule 46 of the CGST Rules, every registered taxable person supplying taxable goods or services must issue a tax invoice containing these essential particulars:
              </p>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2">
                <div className="rounded-xl border border-[#E3E1DC] bg-[#F3F1EC] p-4">
                  <h3 className="text-xs font-bold text-[#1A1B19]">Seller & Buyer Particulars</h3>
                  <p className="mt-1 text-xs text-[#5B5D57]">
                    Legal Name, Trade Name, Registered Address, and 15-digit GSTIN of both the supplier and recipient (for B2B transactions).
                  </p>
                </div>
                <div className="rounded-xl border border-[#E3E1DC] bg-[#F3F1EC] p-4">
                  <h3 className="text-xs font-bold text-[#1A1B19]">Sequential Numbering & Dates</h3>
                  <p className="mt-1 text-xs text-[#5B5D57]">
                    A consecutive serial number unique for a financial year (containing only alphabets, numerals, or special characters), and the date of issue.
                  </p>
                </div>
                <div className="rounded-xl border border-[#E3E1DC] bg-[#F3F1EC] p-4">
                  <h3 className="text-xs font-bold text-[#1A1B19]">Place of Supply</h3>
                  <p className="mt-1 text-xs text-[#5B5D57]">
                    Name of the State along with its unique 2-digit State Code (e.g., 09 for Uttar Pradesh, 27 for Maharashtra).
                  </p>
                </div>
                <div className="rounded-xl border border-[#E3E1DC] bg-[#F3F1EC] p-4">
                  <h3 className="text-xs font-bold text-[#1A1B19]">Tax Slabs & Breakdown</h3>
                  <p className="mt-1 text-xs text-[#5B5D57]">
                    Separate line-item identification of Taxable Value, CGST rate and amount, SGST rate and amount, or IGST rate and amount.
                  </p>
                </div>
              </div>
            </div>

            {/* FAQs */}
            <div className="pt-8 border-t border-[#ECEAE4] space-y-4">
              <h2 className="text-2xl font-bold text-[#1A1B19]">Frequently Asked Questions</h2>
              {faqs.map((faq) => (
                <div key={faq.q} className="rounded-xl border border-[#E3E1DC] bg-[#F3F1EC] p-4">
                  <h3 className="text-sm font-bold text-[#1A1B19]">{faq.q}</h3>
                  <p className="mt-1.5 text-xs sm:text-sm text-[#5B5D57] leading-relaxed">{faq.a}</p>
                </div>
              ))}
            </div>
          </div>
        </section>
      </main>

      {/* Website Footer - Hidden in Print */}
      <div className="print:hidden">
        <PublicFooter />
      </div>
    </div>
  );
}
