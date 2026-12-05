"use client";

import React, { useState } from "react";
import { Lock, Eye, EyeOff } from "lucide-react";

interface AuthPasswordInputProps extends Omit<React.InputHTMLAttributes<HTMLInputElement>, "type"> {
  label: string;
  error?: string;
  helperText?: string;
  rightElement?: React.ReactNode;
}

export const AuthPasswordInput = React.forwardRef<HTMLInputElement, AuthPasswordInputProps>(
  ({ label, error, helperText, rightElement, id, className = "", required, ...props }, ref) => {
    const [showPassword, setShowPassword] = useState(false);
    const inputId = id || `auth-password-${label.toLowerCase().replace(/[^a-z0-9]/g, "-")}`;

    return (
      <div className="w-full">
        <div className="flex items-center justify-between mb-1.5">
          <label htmlFor={inputId} className="block text-xs font-semibold text-[#4D4F4A]">
            {label} {required && <span className="text-rose-500">*</span>}
          </label>
          {rightElement}
        </div>
        <div className="relative flex items-center">
          <div className="pointer-events-none absolute left-3.5 flex items-center text-[#757771]">
            <Lock className="h-4 w-4" />
          </div>
          <input
            id={inputId}
            ref={ref}
            type={showPassword ? "text" : "password"}
            required={required}
            className={`w-full h-11 rounded-xl border bg-[#F5F4F0] pl-10 pr-11 text-sm text-[#1A1B19] placeholder:text-[#8E908A] transition-colors focus:bg-[#FAFAF7] focus:outline-none disabled:cursor-not-allowed disabled:bg-[#EAE8E3] disabled:text-[#757771] ${
              error
                ? "border-rose-300 focus:border-rose-500 focus:ring-3 focus:ring-rose-500/10 text-rose-900"
                : "border-[#DCDAD3] focus:border-[#3A6B4C] focus:ring-3 focus:ring-[#3A6B4C]/15"
            } ${className}`}
            {...props}
          />
          <button
            type="button"
            onClick={() => setShowPassword((prev) => !prev)}
            aria-label={showPassword ? "Hide password" : "Show password"}
            className="absolute right-3 flex items-center justify-center p-1 rounded-md text-[#757771] hover:text-[#1A1B19] hover:bg-[#EAE8E3] transition-colors focus:outline-none focus:ring-2 focus:ring-[#3A6B4C]/20"
          >
            {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
          </button>
        </div>
        {error ? (
          <p className="mt-1.5 text-xs text-rose-600 font-medium">{error}</p>
        ) : helperText ? (
          <p className="mt-1.5 text-xs text-[#757771]">{helperText}</p>
        ) : null}
      </div>
    );
  }
);

AuthPasswordInput.displayName = "AuthPasswordInput";
