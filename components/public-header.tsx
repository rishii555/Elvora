"use client";

import React from "react";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { ElvoraLogo } from "@/components/logo";
import { LanguageSelector } from "@/components/language-selector";
import { useTranslation } from "@/lib/i18n/context";

interface PublicHeaderProps {
  activeNav?: "home" | "gst" | "inventory" | "pos" | "business" | "invoicing" | "invoice-gen" | "pricing" | "blog" | "about" | "contact";
}

export function PublicHeader({ activeNav }: PublicHeaderProps) {
  const { t } = useTranslation();

  const navLinks = [
    { label: t("navigation.pos"), href: "/pos-software", id: "pos" },
    { label: t("navigation.invoices"), href: "/gst-billing-software", id: "gst" },
    { label: t("navigation.inventory"), href: "/inventory-management-software", id: "inventory" },
    { label: t("navigation.accounting"), href: "/business-management-software", id: "business" },
    { label: t("navigation.reports"), href: "/online-invoicing-software", id: "invoicing" },
    { label: t("support.userGuides"), href: "/blog", id: "blog" },
  ];

  return (
    <header className="sticky top-0 z-50 w-full border-b border-[#E3E1DC] bg-[#FAFAF7]/95 backdrop-blur-md">
      <div className="flex w-full items-center justify-between px-4 py-3 sm:px-6 lg:px-8">
        {/* Full Left: Brand Logo + Tagline */}
        <div className="flex items-center">
          <ElvoraLogo showTagline size="md" />
        </div>

        {/* Center: Desktop Navigation Links */}
        <nav className="hidden lg:flex items-center gap-6 text-xs font-semibold text-[#4D4F4A]">
          {navLinks.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              className={`transition-colors hover:text-[#3A6B4C] ${
                activeNav === link.id ? "text-[#3A6B4C] font-bold" : ""
              }`}
            >
              {link.label}
            </Link>
          ))}
        </nav>

        {/* Full Right: Language Selector & Auth Actions */}
        <div className="flex items-center gap-2 sm:gap-3">
          <LanguageSelector variant="header" />
          <Link
            href="/login"
            className="inline-flex min-h-[36px] items-center rounded-lg px-3.5 py-1.5 text-xs sm:text-sm font-medium text-[#1A1B19] hover:bg-[#EAE8E3] transition-colors duration-150"
          >
            {t("auth.signIn")}
          </Link>
          <Link
            href="/register"
            className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg bg-[#1D1D1D] px-4 py-1.5 text-xs sm:text-sm font-medium text-white shadow-[0_1px_2px_rgba(0,0,0,0.08),inset_0_1px_0_rgba(255,255,255,0.12)] hover:bg-[#3A6B4C] active:scale-[0.98] transition-[background-color,transform] duration-150"
          >
            {t("auth.getStartedFree")}
            <ArrowRight className="h-4 w-4" strokeWidth={1.65} />
          </Link>
        </div>
      </div>
    </header>
  );
}
