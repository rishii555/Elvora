import React from "react";
import { cn } from "@/lib/utils/format";

export interface BadgeProps extends React.HTMLAttributes<HTMLSpanElement> {
  variant?: "default" | "success" | "warning" | "danger" | "info" | "outline";
  size?: "sm" | "md";
}

export function Badge({ className, variant = "default", size = "md", children, ...props }: BadgeProps) {
  const variants = {
    default: "bg-[#EEECE7] text-[#4D4F4A] border-[#DFDDD6]",
    success: "bg-[#E5F0E5] text-[#2F6644] border-[#C9DEC9]",
    warning: "bg-amber-50 text-amber-800 border-amber-200/80",
    danger: "bg-rose-50 text-rose-700 border-rose-200/80",
    info: "bg-[#E8F0EC] text-[#3A6B4C] border-[#C6DBD0]",
    outline: "border-[#DCDAD3] text-[#4D4F4A] bg-transparent",
  };

  const sizes = {
    sm: "px-2 py-0.5 text-[11px] font-medium",
    md: "px-2.5 py-0.5 text-xs font-medium",
  };

  return (
    <span
      className={cn(
        "inline-flex items-center rounded-md border font-medium",
        variants[variant],
        sizes[size],
        className
      )}
      {...props}
    >
      {children}
    </span>
  );
}
