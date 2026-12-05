import React from "react";
import { cn } from "@/lib/utils/format";

export interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  error?: string;
  helperText?: string;
  prefixElement?: React.ReactNode;
  suffixElement?: React.ReactNode;
}

export const Input = React.forwardRef<HTMLInputElement, InputProps>(
  ({ className, label, error, helperText, prefixElement, suffixElement, id, ...props }, ref) => {
    const generatedId = id || (label ? label.toLowerCase().replace(/\s+/g, "-") : undefined);

    return (
      <div className="w-full">
        {label && (
          <label htmlFor={generatedId} className="mb-1.5 block text-xs font-semibold text-[#4D4F4A]">
            {label}
          </label>
        )}
        <div className="relative flex items-center">
          {prefixElement && (
            <div className="pointer-events-none absolute left-3.5 flex items-center text-[#757771]">
              {prefixElement}
            </div>
          )}
          <input
            id={generatedId}
            ref={ref}
            className={cn(
              "w-full rounded-xl border border-[#DCDAD3] bg-[#F5F4F0] px-3.5 py-2 text-sm text-[#1A1B19] transition-colors placeholder:text-[#8E908A] focus:border-[#3A6B4C] focus:bg-[#FAFAF7] focus:outline-none focus:ring-2 focus:ring-[#3A6B4C]/20 disabled:cursor-not-allowed disabled:bg-[#EAE8E3] disabled:text-[#757771]",
              prefixElement && "pl-9",
              suffixElement && "pr-9",
              error && "border-rose-400 focus:border-rose-500 focus:ring-rose-500/20",
              className
            )}
            {...props}
          />
          {suffixElement && (
            <div className="pointer-events-none absolute right-3.5 flex items-center text-[#757771]">
              {suffixElement}
            </div>
          )}
        </div>
        {error ? (
          <p className="mt-1 text-xs text-rose-600">{error}</p>
        ) : helperText ? (
          <p className="mt-1 text-xs text-[#757771]">{helperText}</p>
        ) : null}
      </div>
    );
  }
);

Input.displayName = "Input";
