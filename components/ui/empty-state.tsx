import React from "react";
import { LucideIcon } from "lucide-react";
import { Button } from "./button";

interface EmptyStateProps {
  icon: LucideIcon;
  title: string;
  description: string;
  actionLabel?: string;
  onAction?: () => void;
}

export function EmptyState({ icon: Icon, title, description, actionLabel, onAction }: EmptyStateProps) {
  return (
    <div className="flex flex-col items-center justify-center rounded-3xl border border-dashed border-[#DCDAD3] bg-[#FAFAF7] p-12 text-center">
      <div className="flex h-14 w-14 items-center justify-center rounded-full bg-[#E5F0E5] text-[#3A6B4C]">
        <Icon className="h-7 w-7" />
      </div>
      <h3 className="mt-4 text-base font-bold text-[#1A1B19]">{title}</h3>
      <p className="mt-1 max-w-sm text-xs text-[#757771]">{description}</p>
      {actionLabel && onAction && (
        <Button onClick={onAction} variant="ink" className="mt-6">
          {actionLabel}
        </Button>
      )}
    </div>
  );
}
