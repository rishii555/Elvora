"use client";

import React from "react";
import Link from "next/link";
import { useTranslation } from "@/lib/i18n/context";

interface AuthTabsProps {
  activeTab: "login" | "register";
}

export function AuthTabs({ activeTab }: AuthTabsProps) {
  const { t } = useTranslation();

  return (
    <div className="grid grid-cols-2 rounded-xl bg-[#ECEAE4] p-1 mb-6 text-xs font-medium select-none border border-[#DFDDD6]">
      <Link
        href="/login"
        className={`flex items-center justify-center py-2 px-4 rounded-lg transition-colors duration-150 ${
          activeTab === "login"
            ? "bg-[#FAFAF7] text-[#1A1B19] shadow-[0_1px_2px_rgba(0,0,0,0.05)] font-semibold"
            : "text-[#757771] hover:text-[#1A1B19]"
        }`}
      >
        {t("auth.signIn")}
      </Link>
      <Link
        href="/register"
        className={`flex items-center justify-center py-2 px-4 rounded-lg transition-colors duration-150 ${
          activeTab === "register"
            ? "bg-[#FAFAF7] text-[#1A1B19] shadow-[0_1px_2px_rgba(0,0,0,0.05)] font-semibold"
            : "text-[#757771] hover:text-[#1A1B19]"
        }`}
      >
        {t("auth.createAccount")}
      </Link>
    </div>
  );
}
