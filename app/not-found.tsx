import React from "react";
import Link from "next/link";
import { ArrowLeft, Home, Search, BookOpen, Calculator } from "lucide-react";
import { PublicHeader } from "@/components/public-header";
import { PublicFooter } from "@/components/public-footer";

export default function NotFound() {
  return (
    <div className="flex min-h-screen flex-col bg-[#EBE9E5] text-[#5B5D57]">
      <PublicHeader />

      <main className="flex-1 flex items-center justify-center px-4 py-16 sm:px-6">
        <div className="max-w-md w-full text-center space-y-6">
          <div className="inline-flex h-16 w-16 items-center justify-center rounded-2xl bg-[#EBF2ED] text-[#3A6B4C] font-semibold font-mono tabular-nums text-2xl border border-[#D4E2D8]">
            404
          </div>

          <div className="space-y-2">
            <h1 className="text-2xl font-semibold tracking-tight text-[#1A1B19] sm:text-3xl">Page Not Found</h1>
            <p className="text-xs sm:text-sm text-[#5B5D57]">
              The page or resource you requested could not be located. It may have been moved, renamed, or requires store authentication.
            </p>
          </div>

          <div className="pt-2 grid grid-cols-1 sm:grid-cols-2 gap-2 text-left text-xs font-semibold">
            <Link
              href="/"
              className="flex items-center gap-2 p-3 rounded-xl border border-[#E3E1DC] bg-[#FAFAF7] text-[#1A1B19] hover:border-[#3A6B4C] hover:text-[#3A6B4C] transition-colors"
            >
              <Home className="h-4 w-4 text-[#3A6B4C] shrink-0" />
              <span>Back to Home</span>
            </Link>
            <Link
              href="/gst-billing-software"
              className="flex items-center gap-2 p-3 rounded-xl border border-[#E3E1DC] bg-[#FAFAF7] text-[#1A1B19] hover:border-[#3A6B4C] hover:text-[#3A6B4C] transition-colors"
            >
              <Calculator className="h-4 w-4 text-[#3A6B4C] shrink-0" />
              <span>GST Billing</span>
            </Link>
            <Link
              href="/pricing"
              className="flex items-center gap-2 p-3 rounded-xl border border-[#E3E1DC] bg-[#FAFAF7] text-[#1A1B19] hover:border-[#3A6B4C] hover:text-[#3A6B4C] transition-colors"
            >
              <Search className="h-4 w-4 text-[#3A6B4C] shrink-0" />
              <span>Pricing Plans</span>
            </Link>
            <Link
              href="/blog"
              className="flex items-center gap-2 p-3 rounded-xl border border-[#E3E1DC] bg-[#FAFAF7] text-[#1A1B19] hover:border-[#3A6B4C] hover:text-[#3A6B4C] transition-colors"
            >
              <BookOpen className="h-4 w-4 text-[#3A6B4C] shrink-0" />
              <span>Business Guides</span>
            </Link>
          </div>

          <div className="pt-4">
            <Link
              href="/login"
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#3A6B4C] hover:text-[#2E553D] transition-colors"
            >
              Looking for your store dashboard? Sign In here <ArrowLeft className="h-3 w-3 rotate-180" />
            </Link>
          </div>
        </div>
      </main>

      <PublicFooter />
    </div>
  );
}
