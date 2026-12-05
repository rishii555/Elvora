"use client";

import React from "react";

interface BrandEmblemProps {
  size?: number;
  variant?: "color" | "light";
  animate?: boolean;
  className?: string;
}

/**
 * Official Elvora "E" Wing Emblem (Image 2).
 * Vectorized from /public/elvora-logo.png so it stays razor-sharp at every size.
 */
export function BrandEmblem({
  size = 38,
  variant = "color",
  animate = false,
  className = "",
}: BrandEmblemProps) {
  const uid = React.useId().replace(/:/g, "");

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 100 100"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-label="Elvora Logo"
    >
      <defs>
        <linearGradient id={`top-wing-${uid}`} x1="8" y1="12" x2="90" y2="55" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor={variant === "light" ? "#FFFFFF" : "#008CFF"} />
          <stop offset="100%" stopColor={variant === "light" ? "#D5F5EE" : "#0B5ED7"} />
        </linearGradient>
        <linearGradient id={`mid-wing-${uid}`} x1="8" y1="40" x2="82" y2="85" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor={variant === "light" ? "#A7F3D0" : "#14B8A6"} />
          <stop offset="100%" stopColor={variant === "light" ? "#5EEAD4" : "#0694A2"} />
        </linearGradient>
        <linearGradient id={`bot-wing-${uid}`} x1="10" y1="54" x2="92" y2="88" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor={variant === "light" ? "#EFFAF6" : "#0E74E8"} />
          <stop offset="100%" stopColor={variant === "light" ? "#C5EDE0" : "#0348B5"} />
        </linearGradient>
      </defs>

      {/* 1. Lower-left teal corner wedge */}
      <path
        d="M8 61 L29 80 L8 88 Z"
        fill={`url(#mid-wing-${uid})`}
        style={
          animate
            ? { opacity: 0, animation: "elvoraWingIn 0.45s cubic-bezier(0.22, 1, 0.36, 1) 80ms forwards" }
            : undefined
        }
      />

      {/* 2. Middle teal-cyan crescent */}
      <path
        d="M11 60 C22 45, 44 41, 80 42 C72 54, 48 61, 11 60 Z"
        fill={`url(#mid-wing-${uid})`}
        style={
          animate
            ? { opacity: 0, animation: "elvoraWingIn 0.48s cubic-bezier(0.22, 1, 0.36, 1) 140ms forwards" }
            : undefined
        }
      />

      {/* 3. Top main blue arch-wing */}
      <path
        d="M8 61 L8 31 C8 19, 17 12, 29 12 L92 12 C86 30, 68 42, 40 43 C24 44, 15 49, 8 61 Z"
        fill={`url(#top-wing-${uid})`}
        style={
          animate
            ? { opacity: 0, animation: "elvoraWingIn 0.5s cubic-bezier(0.22, 1, 0.36, 1) 0ms forwards" }
            : undefined
        }
      />

      {/* 4. Bottom sweeping blue wing */}
      <path
        d="M11 60 C20 53, 45 53, 69 61 C81 65, 88 75, 92 88 L42 88 C23 88, 13 77, 11 60 Z"
        fill={`url(#bot-wing-${uid})`}
        style={
          animate
            ? { opacity: 0, animation: "elvoraWingIn 0.5s cubic-bezier(0.22, 1, 0.36, 1) 200ms forwards" }
            : undefined
        }
      />

      {animate && (
        <style>{`
          @keyframes elvoraWingIn {
            0% { opacity: 0; transform: translateX(-8px) scale(0.92); }
            100% { opacity: 1; transform: translateX(0) scale(1); }
          }
        `}</style>
      )}
    </svg>
  );
}
