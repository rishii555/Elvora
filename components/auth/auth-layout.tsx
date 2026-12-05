"use client";

import React from "react";
import Link from "next/link";
import { ArrowLeft, ArrowRight } from "lucide-react";
import { ElvoraLogo } from "@/components/logo";
import { LanguageSelector } from "@/components/language-selector";
import { useTranslation } from "@/lib/i18n/context";

interface AuthLayoutProps {
  children: React.ReactNode;
  activePage: "login" | "register" | "forgot-password" | "reset-password";
  maxWidthClass?: string;
}

export function AuthLayout({ children, activePage, maxWidthClass = "max-w-md" }: AuthLayoutProps) {
  const currentYear = new Date().getFullYear();
  const { t } = useTranslation();

  return (
    <div
      className="relative min-h-screen bg-slate-50 flex flex-col justify-between selection:bg-[#E5F0E5] selection:text-[#1C3425] text-[#1A1B19]"
      style={{ backgroundColor: "#EBE9E5" }}
    >
      {/* Subtle Geometric Background Decorations */}
      <div className="pointer-events-none absolute inset-0 overflow-hidden hidden md:block select-none" aria-hidden="true">
        <div
          className="absolute inset-0 opacity-[0.45]"
          style={{
            backgroundImage: `radial-gradient(circle at 1px 1px, #cfcdc5 1px, transparent 0)`,
            backgroundSize: "32px 32px",
          }}
        />

        <svg
          className="absolute top-0 right-0 -mr-24 -mt-24 h-[600px] w-[600px] stroke-slate-200/70"
          style={{ stroke: "rgba(58, 107, 76, 0.12)" }}
          fill="none"
          viewBox="0 0 600 600"
        >
          <circle cx="300" cy="300" r="280" strokeWidth="1" strokeDasharray="4 6" opacity="0.6" />
          <circle cx="300" cy="300" r="220" strokeWidth="1" opacity="0.4" />
          <circle cx="300" cy="300" r="160" strokeWidth="1.2" strokeDasharray="2 4" opacity="0.7" />
          <path d="M 0 300 L 600 300 M 300 0 L 300 600" strokeWidth="0.8" opacity="0.3" />
        </svg>

        <svg
          className="absolute bottom-0 left-0 -ml-28 -mb-28 h-[500px] w-[500px] stroke-slate-200/60"
          style={{ stroke: "rgba(58, 107, 76, 0.1)" }}
          fill="none"
          viewBox="0 0 500 500"
        >
          <circle cx="250" cy="250" r="230" strokeWidth="1" opacity="0.5" />
          <circle cx="250" cy="250" r="170" strokeWidth="1" strokeDasharray="6 6" opacity="0.6" />
          <circle cx="250" cy="250" r="110" strokeWidth="1" opacity="0.4" />
        </svg>

        <div className="absolute top-1/4 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[700px] h-[350px] bg-[#E5F0E5]/70 rounded-full blur-3xl opacity-75 pointer-events-none" />
      </div>

      {/* Header with Global Language Selector & Logo */}
      <header className="sticky top-0 z-50 w-full border-b border-[#E3E1DC] bg-[#FAFAF7]/95 backdrop-blur-md">
        <div className="flex w-full items-center justify-between px-4 py-3 sm:px-6 lg:px-8">
          <div className="flex items-center">
            <ElvoraLogo showTagline size="md" />
          </div>

          <div className="flex items-center gap-2 sm:gap-3">
            <LanguageSelector variant="header" />

            {activePage === "login" && (
              <>
                <span className="hidden sm:inline text-xs sm:text-sm font-medium text-[#4D4F4A]">
                  {t("auth.dontHaveAccount") || "Don't have an account?"}
                </span>
                <Link
                  href="/register"
                  className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg bg-[#1D1D1D] px-4 py-1.5 text-xs sm:text-sm font-medium text-white shadow-[0_1px_2px_rgba(0,0,0,0.08),inset_0_1px_0_rgba(255,255,255,0.12)] hover:bg-[#3A6B4C] active:scale-[0.98] transition-[background-color,transform] duration-150"
                >
                  {t("auth.createAccount") || "Create Account"}
                  <ArrowRight className="h-4 w-4" strokeWidth={1.65} />
                </Link>
              </>
            )}

            {activePage === "register" && (
              <>
                <span className="hidden sm:inline text-xs sm:text-sm font-medium text-[#4D4F4A]">
                  {t("auth.alreadyHaveAccount") || "Already registered?"}
                </span>
                <Link
                  href="/login"
                  className="inline-flex min-h-[36px] items-center justify-center rounded-lg border border-[#DCDAD3] bg-[#FAFAF7] px-4 py-1.5 text-xs sm:text-sm font-medium text-[#1A1B19] hover:bg-[#EAE8E3] transition-colors duration-150"
                >
                  {t("auth.signIn") || "Sign In"}
                </Link>
              </>
            )}

            {(activePage === "forgot-password" || activePage === "reset-password") && (
              <Link
                href="/login"
                className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-[#DCDAD3] bg-[#FAFAF7] px-4 py-1.5 text-xs sm:text-sm font-medium text-[#1A1B19] hover:bg-[#EAE8E3] transition-colors duration-150"
              >
                <ArrowLeft className="h-4 w-4 text-[#757771]" strokeWidth={1.65} />
                {t("auth.backToLogin")}
              </Link>
            )}
          </div>
        </div>
      </header>

      {/* Main Content Area */}
      <main className="relative z-10 flex flex-1 flex-col items-center justify-center px-4 py-8 sm:px-6 lg:px-8">
        <div className={`w-full ${maxWidthClass} elvora-reveal`}>
          {children}
        </div>
      </main>

      {/* Footer */}
      <footer className="relative z-20 border-t border-[#E3E1DC] bg-[#FAFAF7]/75 backdrop-blur-xs py-5">
        <div className="flex w-full flex-col items-center justify-between gap-3 px-4 text-xs text-[#4D4F4A] sm:flex-row sm:px-6 lg:px-8 font-medium">
          <div>
            © {currentYear} Elvora Technologies Inc. All rights reserved.
          </div>
          <div className="flex items-center gap-5">
            <Link href="/privacy" className="inline-block py-1.5 hover:text-[#1A1B19] transition-colors">
              Privacy Policy
            </Link>
            <Link href="/terms" className="inline-block py-1.5 hover:text-[#1A1B19] transition-colors">
              Terms of Service
            </Link>
            <Link href="/contact" className="inline-block py-1.5 hover:text-[#1A1B19] transition-colors">
              Contact
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
