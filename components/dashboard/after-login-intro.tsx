"use client";

import React, { useEffect, useState, useCallback } from "react";
import { BrandEmblem } from "@/components/brand-emblem";
import { useUiPreferences } from "@/components/dashboard/ui-preferences";

interface AfterLoginIntroProps {
  shopName?: string;
}

const INTRO_TS_KEY = "elvora_login_intro_ts";
const LEGACY_KEY = "elvora_play_login_intro";

/**
 * Reliable, React-Strict-Mode-safe After-Login Transition:
 * 1. Displays deep forest backdrop + animated Elvora "E" mark logo + Shop Workspace title.
 * 2. Expands a pure-CSS circular portal outward from top-left anchor while gliding logo to sidebar slot.
 * 3. Guarantees auto-dismissal via both completion timer and hard failsafe timeout.
 */
export function AfterLoginIntro({ shopName }: AfterLoginIntroProps) {
  const { reducedMotion, introReplayCount, notifyIntroRevealing } = useUiPreferences();
  const [stage, setStage] = useState<"hidden" | "emblem" | "reveal">("hidden");

  const finishIntro = useCallback(() => {
    try {
      sessionStorage.removeItem(INTRO_TS_KEY);
      sessionStorage.removeItem(LEGACY_KEY);
    } catch {
      // Ignore storage errors
    }
    setStage("hidden");
  }, []);

  useEffect(() => {
    let shouldPlay = false;

    if (introReplayCount > 0) {
      shouldPlay = true;
    } else {
      try {
        const tsRaw = sessionStorage.getItem(INTRO_TS_KEY);
        const legacy = sessionStorage.getItem(LEGACY_KEY);
        if (legacy === "1") {
          shouldPlay = true;
        } else if (tsRaw) {
          const ageMs = Date.now() - Number(tsRaw);
          if (!Number.isNaN(ageMs) && ageMs >= 0 && ageMs < 15000) {
            shouldPlay = true;
          } else {
            sessionStorage.removeItem(INTRO_TS_KEY);
          }
        }
      } catch {
        // Ignore sessionStorage errors
      }
    }

    if (!shouldPlay || reducedMotion) {
      return;
    }

    setStage("emblem");

    const t1 = window.setTimeout(() => {
      setStage("reveal");
      notifyIntroRevealing();
    }, 620);

    const t2 = window.setTimeout(() => {
      finishIntro();
    }, 1450);

    // Hard failsafe to guarantee the overlay can never stay stuck
    const tFailsafe = window.setTimeout(() => {
      finishIntro();
    }, 2200);

    return () => {
      window.clearTimeout(t1);
      window.clearTimeout(t2);
      window.clearTimeout(tFailsafe);
    };
  }, [introReplayCount, reducedMotion, finishIntro, notifyIntroRevealing]);

  if (stage === "hidden") return null;

  return (
    <div
      onClick={finishIntro}
      className="fixed inset-0 z-[90] overflow-hidden select-none"
      style={{
        pointerEvents: stage === "reveal" ? "none" : "auto",
      }}
      aria-hidden="true"
    >
      {/* Expanding Circular Hole Portal using GPU-composited box-shadow */}
      <div
        className="absolute rounded-full bg-transparent"
        style={{
          left: "48px",
          top: "44px",
          width: stage === "reveal" ? "320vmax" : "0px",
          height: stage === "reveal" ? "320vmax" : "0px",
          transform: "translate(-50%, -50%)",
          boxShadow: "0 0 0 220vmax #182C1E",
          opacity: stage === "reveal" ? 0 : 1,
          transition:
            "width 0.78s cubic-bezier(0.22, 1, 0.36, 1), height 0.78s cubic-bezier(0.22, 1, 0.36, 1), opacity 0.4s ease 0.42s",
        }}
      />

      {/* Soft Radial Highlight Behind Emblem */}
      <div
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            "radial-gradient(circle at 50% 48%, rgba(70, 110, 82, 0.38) 0%, rgba(24, 44, 30, 0) 60%)",
          opacity: stage === "reveal" ? 0 : 1,
          transition: "opacity 0.45s ease",
        }}
      />

      {/* Center Elvora Logo (Image 1) Gliding to Top-Left Sidebar Slot */}
      <div
        className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center"
        style={{
          transform:
            stage === "reveal"
              ? "translate(calc(-50vw + 48px), calc(-50vh + 44px)) scale(0.42)"
              : "translate(0, 0) scale(1)",
          opacity: stage === "reveal" ? 0 : 1,
          transition: "transform 0.7s cubic-bezier(0.22, 1, 0.36, 1), opacity 0.45s ease 0.25s",
        }}
      >
        <div className="flex flex-col items-center gap-3.5">
          <div className="flex h-24 w-24 items-center justify-center rounded-3xl bg-white/10 p-3 backdrop-blur-md border border-white/15 shadow-2xl">
            <BrandEmblem size={68} variant="color" animate />
          </div>
          <div className="text-center">
            <p className="text-base font-bold tracking-wide text-[#F2F7F3]">
              {shopName || "Elvora Workspace"}
            </p>
            <p className="mt-0.5 text-xs text-[#C1D8C6]">
              Loading your business overview...
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
