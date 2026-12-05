"use client";

import React from "react";

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <html lang="en">
      <body className="flex min-h-screen items-center justify-center bg-[#EBE9E5] p-4 font-sans text-[#1A1B19]">
        <div className="w-full max-w-md rounded-3xl border border-[#E3E1DC] bg-[#FAFAF7] p-6 text-center">
          <h2 className="text-lg font-semibold text-[#1A1B19]">System Interruption</h2>
          <p className="mt-2 text-xs text-[#5B5D57]">
            A critical error occurred while initializing the application.
          </p>
          <div className="mt-4">
            <button
              onClick={() => reset()}
              className="rounded-full bg-[#1D1D1D] px-5 py-2.5 text-xs font-semibold text-white hover:bg-[#3A6B4C] transition-colors cursor-pointer"
            >
              Recover Session
            </button>
          </div>
          {error?.message && (
            <p className="mt-4 font-mono text-[10px] text-slate-400">
              {error.message}
            </p>
          )}
        </div>
      </body>
    </html>
  );
}
