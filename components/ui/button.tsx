import React from "react";
import { Loader2 } from "lucide-react";
import { cn } from "@/lib/utils/format";

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: "primary" | "ink" | "secondary" | "outline" | "danger" | "ghost" | "link";
  size?: "sm" | "md" | "lg" | "icon";
  isLoading?: boolean;
}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant = "primary", size = "md", isLoading = false, children, disabled, ...props }, ref) => {
    const variants = {
      primary: "bg-[#3A6B4C] text-white shadow-[0_1px_2px_rgba(0,0,0,0.06)] hover:bg-[#2E553D] active:scale-[0.98] disabled:bg-[#9CC2A5]",
      ink: "bg-[#1D1D1D] text-white shadow-[0_1px_2px_rgba(0,0,0,0.08),inset_0_1px_0_rgba(255,255,255,0.12)] hover:bg-[#2D2F2B] active:scale-[0.98] disabled:opacity-50",
      secondary: "bg-[#EAE8E3] text-[#1A1B19] hover:bg-[#DFDDD6] active:scale-[0.98] disabled:opacity-50",
      outline: "border border-[#DCDAD3] bg-[#FAFAF7] text-[#1A1B19] hover:bg-[#F2F0EB] active:scale-[0.98] disabled:opacity-50",
      danger: "bg-rose-600 text-white shadow-[0_1px_2px_rgba(0,0,0,0.06)] hover:bg-rose-700 active:scale-[0.98] disabled:bg-rose-300",
      ghost: "text-[#4D4F4A] hover:bg-[#EAE8E3]/70 active:scale-[0.98] disabled:opacity-40",
      link: "text-[#3A6B4C] underline-offset-4 hover:underline p-0 h-auto",
    };

    const sizes = {
      sm: "h-8 px-3 text-xs rounded-lg gap-1.5",
      md: "h-9 px-4 text-sm rounded-lg gap-2",
      lg: "h-11 px-5 text-sm rounded-xl gap-2",
      icon: "h-9 w-9 p-0 rounded-lg justify-center",
    };

    return (
      <button
        ref={ref}
        disabled={disabled || isLoading}
        className={cn(
          "inline-flex items-center justify-center font-medium transition-[background-color,border-color,color,transform] duration-150 ease-[cubic-bezier(0.22,1,0.36,1)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3A6B4C]/30 disabled:pointer-events-none select-none",
          variants[variant],
          sizes[size],
          className
        )}
        {...props}
      >
        {isLoading && <Loader2 className="h-4 w-4 animate-spin text-current" strokeWidth={1.6} />}
        {children}
      </button>
    );
  }
);

Button.displayName = "Button";
