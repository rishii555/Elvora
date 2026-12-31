import React from "react";
import Link from "next/link";
import { ElvoraLogo } from "@/components/logo";

export function PublicFooter() {
  return (
    <footer className="border-t border-[#E3E1DC] bg-[#FAFAF7] py-12 text-xs text-[#4D4F4A]">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-8 pb-10 border-b border-[#ECEAE4]">
          {/* Col 1: Brand */}
          <div className="space-y-3">
            <ElvoraLogo size="sm" showTagline />
            <p className="text-xs text-[#757771] leading-relaxed">
              Universal business management &amp; GST accounting SaaS designed specifically for Indian retail shops, wholesale merchants, and distributors.
            </p>
          </div>

          {/* Col 2: Solutions */}
          <div className="space-y-2">
            <p className="text-xs font-medium text-[#1A1B19]">Solutions</p>
            <ul className="space-y-1 text-[#4D4F4A]">
              <li><Link href="/gst-billing-software" className="inline-block py-1.5 hover:text-[#3A6B4C] transition-colors duration-150">GST Billing Software</Link></li>
              <li><Link href="/inventory-management-software" className="inline-block py-1.5 hover:text-[#3A6B4C] transition-colors duration-150">Inventory &amp; Stock Ledger</Link></li>
              <li><Link href="/pos-software" className="inline-block py-1.5 hover:text-[#3A6B4C] transition-colors duration-150">Counter POS &amp; Thermal Billing</Link></li>
              <li><Link href="/business-management-software" className="inline-block py-1.5 hover:text-[#3A6B4C] transition-colors duration-150">Business Management Suite</Link></li>
              <li><Link href="/online-invoicing-software" className="inline-block py-1.5 hover:text-[#3A6B4C] transition-colors duration-150">Online Invoicing Software</Link></li>
              <li><Link href="/invoice-generator" className="inline-block py-1.5 hover:text-[#3A6B4C] transition-colors duration-150">Free GST Invoice Generator</Link></li>
            </ul>
          </div>

          {/* Col 3: Resources & Guides */}
          <div className="space-y-2">
            <p className="text-xs font-medium text-[#1A1B19]">Knowledge &amp; Guides</p>
            <ul className="space-y-1 text-[#4D4F4A]">
              <li><Link href="/blog" className="inline-block py-1.5 hover:text-[#3A6B4C] transition-colors duration-150">All Business Guides</Link></li>
              <li><Link href="/blog/cgst-sgst-igst-difference-explained" className="inline-block py-1.5 hover:text-[#3A6B4C] transition-colors duration-150">CGST, SGST &amp; IGST Guide</Link></li>
              <li><Link href="/blog/how-to-choose-gst-billing-software-india" className="inline-block py-1.5 hover:text-[#3A6B4C] transition-colors duration-150">Choosing Billing Software</Link></li>
              <li><Link href="/blog/thermal-printer-setup-guide-for-retail" className="inline-block py-1.5 hover:text-[#3A6B4C] transition-colors duration-150">Thermal Printer Setup</Link></li>
              <li><Link href="/blog/e-invoicing-applicability-rules-thresholds-india" className="inline-block py-1.5 hover:text-[#3A6B4C] transition-colors duration-150">E-Invoicing Rules</Link></li>
            </ul>
          </div>

          {/* Col 4: Legal & Platform */}
          <div className="space-y-2">
            <p className="text-xs font-medium text-[#1A1B19]">Company &amp; Access</p>
            <ul className="space-y-1 text-[#4D4F4A]">
              <li><Link href="/about" className="inline-block py-1.5 hover:text-[#3A6B4C] transition-colors duration-150">About Elvora</Link></li>
              <li><Link href="/contact" className="inline-block py-1.5 hover:text-[#3A6B4C] transition-colors duration-150">Contact &amp; Support</Link></li>
              <li><Link href="/pricing" className="inline-block py-1.5 hover:text-[#3A6B4C] transition-colors duration-150">Pricing Plans</Link></li>
              <li><Link href="/login" className="inline-block py-1.5 hover:text-[#3A6B4C] transition-colors duration-150">Store Sign In</Link></li>
              <li><Link href="/register" className="inline-block py-1.5 hover:text-[#3A6B4C] transition-colors duration-150">Register Workspace</Link></li>
              <li><Link href="/privacy" className="inline-block py-1.5 hover:text-[#3A6B4C] transition-colors duration-150">Privacy Policy</Link></li>
              <li><Link href="/terms" className="inline-block py-1.5 hover:text-[#3A6B4C] transition-colors duration-150">Terms of Service</Link></li>
            </ul>
          </div>
        </div>

        <div className="pt-6 flex flex-col sm:flex-row items-center justify-between gap-4 text-[#757771]">
          <p>© {new Date().getFullYear()} Elvora. All rights reserved.</p>
          <p className="text-xs text-[#757771]">Crafted for high-speed Indian commerce with precision decimal compliance.</p>
        </div>
      </div>
    </footer>
  );
}
