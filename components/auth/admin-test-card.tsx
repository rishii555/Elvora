"use client";

import React from "react";
import { KeyRound } from "lucide-react";

interface AdminTestCardProps {
  onAutoFill: (credentials: { email: string; password: string }) => void;
}

export function AdminTestCard({ onAutoFill }: AdminTestCardProps) {
  // Only render in local development
  if (process.env.NODE_ENV !== "development") {
    return null;
  }

  const handleFill = () => {
    onAutoFill({
      email: "admin@elvora.com",
      password: "admin123",
    });
  };

  return (
    <div className="mt-6 rounded-xl border border-[#C6DBD0] bg-[#E8F0EC]/75 p-4 text-xs transition-colors">
      <div className="flex items-center justify-between font-medium text-[#1A1B19]">
        <span className="flex items-center gap-1.5 font-medium text-[#1C3425]">
          <KeyRound className="h-3.5 w-3.5 text-[#3A6B4C]" strokeWidth={1.65} />
          Admin Test Account
        </span>
        <button
          type="button"
          onClick={handleFill}
          className="rounded-lg bg-[#3A6B4C] px-3 py-1 text-xs font-medium text-white hover:bg-[#2E553D] active:scale-[0.98] transition-[background-color,transform] duration-150 cursor-pointer"
        >
          Auto Fill
        </button>
      </div>

      <div className="mt-2.5 grid grid-cols-2 gap-2 font-mono text-[11px] text-[#4D4F4A] bg-[#FAFAF7]/90 p-2.5 rounded-xl border border-[#DCE8DF]">
        <div>
          <span className="text-[#757771] font-sans block text-[10px]">Email</span>
          <strong className="select-all text-[#162B1D] font-semibold">admin@elvora.com</strong>
        </div>
        <div>
          <span className="text-[#757771] font-sans block text-[10px]">Password</span>
          <strong className="select-all text-[#162B1D] font-semibold">admin123</strong>
        </div>
      </div>

      <p className="mt-2 text-[10px] text-[#757771] leading-normal">
        Development shortcut: populates the credentials above to test billing, inventory, and accounting workflows.
      </p>
    </div>
  );
}
