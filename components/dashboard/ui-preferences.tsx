"use client";

import React, { createContext, useContext, useEffect, useState, useCallback } from "react";

interface UiPreferencesState {
  tiltedCards: boolean;
  reducedMotion: boolean;
  setTiltedCards: (val: boolean) => void;
  setReducedMotion: (val: boolean) => void;
  introReplayCount: number;
  replayIntro: () => void;
  revealWaveKey: number;
  notifyIntroRevealing: () => void;
}

const STORAGE_KEY = "elvora_ui_prefs";

const UiPreferencesContext = createContext<UiPreferencesState>({
  tiltedCards: true,
  reducedMotion: false,
  setTiltedCards: () => {},
  setReducedMotion: () => {},
  introReplayCount: 0,
  replayIntro: () => {},
  revealWaveKey: 0,
  notifyIntroRevealing: () => {},
});

export function UiPreferencesProvider({ children }: { children: React.ReactNode }) {
  const [tiltedCards, setTiltedCardsState] = useState(true);
  const [reducedMotion, setReducedMotionState] = useState(false);
  const [introReplayCount, setIntroReplayCount] = useState(0);
  const [revealWaveKey, setRevealWaveKey] = useState(0);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (typeof parsed.tiltedCards === "boolean") setTiltedCardsState(parsed.tiltedCards);
        if (typeof parsed.reducedMotion === "boolean") setReducedMotionState(parsed.reducedMotion);
      } else if (typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) {
        setReducedMotionState(true);
      }
    } catch {
      // Ignore storage read errors
    }
  }, []);

  const persist = useCallback((nextTilted: boolean, nextReduced: boolean) => {
    try {
      localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({ tiltedCards: nextTilted, reducedMotion: nextReduced })
      );
    } catch {
      // Ignore storage write errors
    }
  }, []);

  const setTiltedCards = useCallback(
    (val: boolean) => {
      setTiltedCardsState(val);
      persist(val, reducedMotion);
    },
    [persist, reducedMotion]
  );

  const setReducedMotion = useCallback(
    (val: boolean) => {
      setReducedMotionState(val);
      persist(tiltedCards, val);
    },
    [persist, tiltedCards]
  );

  const replayIntro = useCallback(() => {
    setIntroReplayCount((c) => c + 1);
  }, []);

  const notifyIntroRevealing = useCallback(() => {
    setRevealWaveKey((k) => k + 1);
  }, []);

  return (
    <UiPreferencesContext.Provider
      value={{
        tiltedCards,
        reducedMotion,
        setTiltedCards,
        setReducedMotion,
        introReplayCount,
        replayIntro,
        revealWaveKey,
        notifyIntroRevealing,
      }}
    >
      <div className={tiltedCards && !reducedMotion ? "elvora-tilt-enabled" : ""}>
        {children}
      </div>
    </UiPreferencesContext.Provider>
  );
}

export function useUiPreferences() {
  return useContext(UiPreferencesContext);
}
