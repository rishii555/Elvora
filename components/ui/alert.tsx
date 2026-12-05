import React from "react";
import { AlertCircle, CheckCircle2, AlertTriangle, Info } from "lucide-react";
import { cn } from "@/lib/utils/format";

interface AlertProps {
  type?: "info" | "success" | "warning" | "error";
  title?: string;
  children: React.ReactNode;
  className?: string;
}

export function Alert({ type = "info", title, children, className }: AlertProps) {
  const configs = {
    info: { bg: "bg-[#E8F0EC] border-[#C6DBD0] text-[#1C3425]", icon: Info, iconColor: "text-[#3A6B4C]" },
    success: { bg: "bg-[#E5F0E5] border-[#C2DEC2] text-[#1F4A2E]", icon: CheckCircle2, iconColor: "text-[#2F6644]" },
    warning: { bg: "bg-amber-50 border-amber-200/80 text-amber-900", icon: AlertTriangle, iconColor: "text-amber-600" },
    error: { bg: "bg-rose-50 border-rose-200/80 text-rose-900", icon: AlertCircle, iconColor: "text-rose-600" },
  }[type];

  const Icon = configs.icon;

  return (
    <div className={cn("flex items-start gap-3 rounded-2xl border p-4 text-xs sm:text-sm", configs.bg, className)}>
      <Icon className={cn("h-5 w-5 flex-shrink-0 mt-0.5", configs.iconColor)} />
      <div>
        {title && <h5 className="font-bold mb-1">{title}</h5>}
        <div className="leading-relaxed">{children}</div>
      </div>
    </div>
  );
}
