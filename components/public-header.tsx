"use client";

import React, { useState } from "react";
import Link from "next/link";
import { ArrowRight, Menu, X } from "lucide-react";
import { ElvoraLogo } from "@/components/logo";
import { LanguageSelector } from "@/components/language-selector";
import { useTranslation } from "@/lib/i18n/context";

interface PublicHeaderProps {
  activeNav?: "home" | "gst" | "inventory" | "pos" | "business" | "invoicing" | "invoice-gen" | "pricing" | "blog" | "about" | "contact";
}

export function PublicHeader({ activeNav }: PublicHeaderProps) {
  const { t } = useTranslation();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const navLinks = [
    { label: "Counter POS", href: "/pos-software", id: "pos" },
    { label: "GST Billing", href: "/gst-billing-software", id: "gst" },
    { label: "Inventory", href: "/inventory-management-software", id: "inventory" },
    { label: "Business Suite", href: "/business-management-software", id: "business" },
    { label: "Invoicing", href: "/online-invoicing-software", id: "invoicing" },
    { label: "Guides", href: "/blog", id: "blog" },
  ];

  return (
    <header className="sticky top-0 z-50 w-full border-b border-[#E3E1DC] bg-[#FAFAF7]/95 backdrop-blur-md">
      <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-3 sm:px-6 lg:px-8">
        {/* Left: Brand Logo + Tagline */}
        <div className="flex items-center">
          <ElvoraLogo showTagline size="md" />
        </div>

        {/* Center: Desktop Navigation Links */}
        <nav aria-label="Primary Navigation" className="hidden lg:flex items-center gap-6 text-[13px] font-normal text-[#4D4F4A]">
          {navLinks.map((link) => {
            const isActive = activeNav === link.id;
            return (
              <Link
                key={link.href}
                href={link.href}
                className={`rounded-md px-1.5 py-1 transition-colors duration-150 hover:text-[#1A1B19] ${
                  isActive ? "font-medium text-[#3A6B4C]" : ""
                }`}
              >
                {link.label}
              </Link>
            );
          })}
        </nav>

        {/* Right: Language Selector, Auth Actions & Mobile Drawer Toggle */}
        <div className="flex items-center gap-2 sm:gap-2.5">
          <div className="hidden sm:block">
            <LanguageSelector variant="header" />
          </div>
          <Link
            href="/login"
            className="hidden sm:inline-flex min-h-[36px] items-center rounded-lg px-3 py-1.5 text-xs sm:text-[13px] font-medium text-[#1A1B19] hover:bg-[#EAE8E3] transition-colors duration-150"
          >
            {t("auth.signIn")}
          </Link>
          <Link
            href="/register"
            className="inline-flex min-h-[36px] shrink-0 whitespace-nowrap items-center gap-1.5 rounded-lg bg-[#1D1D1D] px-3 sm:px-4 py-1.5 text-xs sm:text-[13px] font-medium text-white shadow-[0_1px_2px_rgba(0,0,0,0.08),inset_0_1px_0_rgba(255,255,255,0.12)] hover:bg-[#3A6B4C] active:scale-[0.98] transition-[background-color,transform] duration-150"
          >
            <span>{t("auth.getStartedFree")}</span>
            <ArrowRight className="h-3.5 w-3.5" strokeWidth={1.65} />
          </Link>

          <button
            type="button"
            onClick={() => setMobileMenuOpen((v) => !v)}
            className="inline-flex lg:hidden h-9 w-9 items-center justify-center rounded-lg border border-[#DCDAD3] bg-[#FAFAF7] text-[#1A1B19] hover:bg-[#EAE8E3] transition-colors duration-150"
            aria-label={mobileMenuOpen ? "Close navigation menu" : "Open navigation menu"}
            aria-expanded={mobileMenuOpen}
          >
            {mobileMenuOpen ? (
              <X className="h-4 w-4" strokeWidth={1.65} />
            ) : (
              <Menu className="h-4 w-4" strokeWidth={1.65} />
            )}
          </button>
        </div>
      </div>

      {/* Mobile Navigation Drawer */}
      {mobileMenuOpen && (
        <div className="lg:hidden border-t border-[#E3E1DC] bg-[#FAFAF7] px-4 py-4 sm:px-6">
          <nav aria-label="Mobile Navigation" className="grid grid-cols-1 gap-1">
            {navLinks.map((link) => {
              const isActive = activeNav === link.id;
              return (
                <Link
                  key={link.href}
                  href={link.href}
                  onClick={() => setMobileMenuOpen(false)}
                  className={`flex h-10 items-center justify-between rounded-lg px-3 text-sm transition-colors duration-150 ${
                    isActive
                      ? "bg-[#E5F0E5] font-medium text-[#2F6644]"
                      : "text-[#4D4F4A] hover:bg-[#EFECE6] hover:text-[#1A1B19]"
                  }`}
                >
                  <span>{link.label}</span>
                  <ArrowRight className="h-3.5 w-3.5 text-[#757771]" strokeWidth={1.5} />
                </Link>
              );
            })}
          </nav>

          <div className="mt-3 pt-3 border-t border-[#ECEAE4] flex items-center justify-between gap-3">
            <LanguageSelector variant="header" />
            <Link
              href="/login"
              onClick={() => setMobileMenuOpen(false)}
              className="inline-flex h-9 items-center rounded-lg border border-[#DCDAD3] bg-[#F4F3EF] px-4 text-xs font-medium text-[#1A1B19] hover:bg-[#EAE8E3] transition-colors duration-150"
            >
              {t("auth.signIn")}
            </Link>
          </div>
        </div>
      )}
    </header>
  );
}
