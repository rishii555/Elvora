import React from "react";

export function TableSkeleton({ rows = 5, cols = 5 }: { rows?: number; cols?: number }) {
  return (
    <div className="w-full space-y-3 p-4 elvora-data-loading">
      <div className="h-8 bg-[#E4E2DC] rounded-xl w-full mb-4" />
      {Array.from({ length: rows }).map((_, rIdx) => (
        <div key={rIdx} className="flex gap-4 items-center">
          {Array.from({ length: cols }).map((_, cIdx) => (
            <div
              key={cIdx}
              className={`h-5 bg-[#ECEAE4] rounded-lg ${
                cIdx === 0 ? "w-1/4" : cIdx === cols - 1 ? "w-1/6" : "w-1/5"
              }`}
            />
          ))}
        </div>
      ))}
    </div>
  );
}

export function CardsSkeleton({ count = 3 }: { count?: number }) {
  return (
    <div className="grid gap-4 sm:grid-cols-3">
      {Array.from({ length: count }).map((_, i) => (
        <div
          key={i}
          className="rounded-3xl border border-[#E3E1DC] bg-[#FAFAF7] p-5"
        >
          <div className="elvora-data-loading">
            <div className="flex items-center gap-3 mb-4">
              <div className="h-9 w-9 rounded-full bg-[#E5F0E5]" />
              <div className="h-3.5 bg-[#E4E2DC] rounded-full w-1/3" />
            </div>
            <div className="h-7 bg-[#DCDAD3] rounded-lg w-1/2 mb-2.5" />
            <div className="h-3 bg-[#ECEAE4] rounded-full w-2/3" />
          </div>
        </div>
      ))}
    </div>
  );
}

export function CatalogGridSkeleton({ count = 6 }: { count?: number }) {
  return (
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
      {Array.from({ length: count }).map((_, i) => (
        <div key={i} className="rounded-2xl border border-[#E3E1DC] p-3.5 bg-[#FAFAF7]">
          <div className="elvora-data-loading">
            <div className="h-3 bg-[#E4E2DC] rounded-full w-1/4 mb-2" />
            <div className="h-4 bg-[#DCDAD3] rounded-lg w-3/4 mb-4" />
            <div className="flex justify-between items-center pt-2 border-t border-[#ECEAE4]">
              <div className="h-4 bg-[#E4E2DC] rounded w-1/3" />
              <div className="h-3 bg-[#ECEAE4] rounded w-1/4" />
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}
