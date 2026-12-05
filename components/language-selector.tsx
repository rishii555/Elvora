"use client";

import React, { useState, useRef, useEffect } from "react";
import { Globe, ChevronDown, Check } from "lucide-react";
import { useTranslation } from "@/lib/i18n/context";
import { SupportedLanguage } from "@/lib/i18n/config";

interface LanguageSelectorProps {
  variant?: "default" | "compact" | "header" | "assistant";
  className?: string;
}

export function LanguageSelector({ variant = "default", className = "" }: LanguageSelectorProps) {
  const { language, setLanguage, languages } = useTranslation();
  const [isOpen, setIsOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  // Close dropdown when clicking outside
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    }
    if (isOpen) {
      document.addEventListener("mousedown", handleClickOutside);
    }
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, [isOpen]);

  const currentMeta = languages.find((l) => l.code === language) || languages[0];

  const handleSelect = (code: SupportedLanguage) => {
    setLanguage(code);
    setIsOpen(false);
  };

  // 1. Assistant Variant (Compact pill for Elvori header)
  if (variant === "assistant") {
    return (
      <div className={`relative inline-block ${className}`} ref={dropdownRef}>
        <button
          type="button"
          onClick={() => setIsOpen(!isOpen)}
          className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-white/25 transition-colors border border-white/20"
          aria-label="Change Language"
          aria-expanded={isOpen}
        >
          <Globe className="h-3 w-3 opacity-90" />
          <span>{currentMeta.nativeName}</span>
          <ChevronDown className={`h-3 w-3 opacity-80 transition-transform ${isOpen ? "rotate-180" : ""}`} />
        </button>

        {isOpen && (
          <div className="absolute right-0 top-full mt-1.5 z-50 w-36 rounded-2xl border border-[#E3E1DC] bg-[#FAFAF7] py-1 shadow-xl shadow-black/10 animate-in fade-in zoom-in-95 duration-100">
            {languages.map((item) => {
              const isSelected = item.code === language;
              return (
                <button
                  key={item.code}
                  type="button"
                  onClick={() => handleSelect(item.code)}
                  className={`flex w-full items-center justify-between px-3 py-1.5 text-xs font-medium text-left transition-colors ${
                    isSelected ? "bg-[#E5F0E5] text-[#2F6644] font-bold" : "text-[#4D4F4A] hover:bg-[#EAE8E3]"
                  }`}
                >
                  <span>{item.nativeName}</span>
                  {isSelected && <Check className="h-3.5 w-3.5 text-[#3A6B4C]" />}
                </button>
              );
            })}
          </div>
        )}
      </div>
    );
  }

  // 2. Header Variant (For Public Header & Dashboard Navbar)
  return (
    <div className={`relative inline-block ${className}`} ref={dropdownRef}>
      <button
        type="button"
        onClick={() => setIsOpen(!isOpen)}
        className="inline-flex items-center gap-1.5 rounded-full border border-[#DCDAD3] bg-[#FAFAF7] px-3 py-1.5 text-xs font-semibold text-[#1A1B19] hover:bg-[#EAE8E3] hover:border-[#CFCBC2] transition-colors"
        aria-label="Select Language"
        aria-expanded={isOpen}
      >
        <Globe className="h-3.5 w-3.5 text-[#3A6B4C]" />
        <span className="hidden sm:inline">{currentMeta.nativeName}</span>
        <span className="sm:hidden">{currentMeta.code.toUpperCase()}</span>
        <ChevronDown className={`h-3 w-3 text-[#757771] transition-transform ${isOpen ? "rotate-180" : ""}`} />
      </button>

      {isOpen && (
        <div className="absolute right-0 top-full mt-1.5 z-50 w-44 rounded-xl border border-[#E3E1DC] bg-[#FAFAF7] py-1.5 shadow-xl shadow-black/10 animate-in fade-in zoom-in-95 duration-100">
          <div className="px-3 py-1 text-xs font-medium text-[#757771] border-b border-[#ECEAE4] mb-1">
            Language
          </div>
          {languages.map((item) => {
            const isSelected = item.code === language;
            return (
              <button
                key={item.code}
                type="button"
                onClick={() => handleSelect(item.code)}
                className={`flex w-full items-center justify-between px-3 py-2 text-xs font-medium text-left transition-colors ${
                  isSelected ? "bg-[#E5F0E5] text-[#2F6644] font-bold" : "text-[#4D4F4A] hover:bg-[#EAE8E3]"
                }`}
              >
                <div>
                  <div className="leading-tight">{item.nativeName}</div>
                  <div className="text-[10px] text-[#757771] font-normal">{item.name}</div>
                </div>
                {isSelected && <Check className="h-4 w-4 text-[#3A6B4C]" />}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
