"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";

interface LedgerSheet {
  id: string;
  readout: string;
  title: string;
  x0: number;
  y0: number;
  x1: number;
  y1: number;
  zBase: number;
  thickness: number;
  restLift: number;
  ruleSteps: number;
}

const SHEETS: LedgerSheet[] = [
  {
    id: "khata",
    readout: "khata · ledger",
    title: "Party Ledger",
    x0: -56,
    y0: -44,
    x1: 56,
    y1: 42,
    zBase: 0,
    thickness: 10,
    restLift: 0,
    ruleSteps: 3,
  },
  {
    id: "gst",
    readout: "gst · 0–28%",
    title: "Tax Invoice",
    x0: -46,
    y0: -32,
    x1: 44,
    y1: 30,
    zBase: 16,
    thickness: 8,
    restLift: 5,
    ruleSteps: 4,
  },
  {
    id: "pos",
    readout: "pos · 80mm",
    title: "Counter Receipt",
    x0: -30,
    y0: -20,
    x1: 28,
    y1: 24,
    zBase: 32,
    thickness: 7,
    restLift: 12,
    ruleSteps: 3,
  },
];

// 2:1 isometric projection centered inside 400 x 320 viewBox
function isoPoint(x: number, y: number, z: number): [number, number] {
  const sx = 200 + (x - y) * 1.38;
  const sy = 178 + (x + y) * 0.69 - z * 1.45;
  return [sx, sy];
}

// Rounded rectangle polygon points in world (x, y)
function rrectPoints(x0: number, y0: number, x1: number, y1: number, r: number, steps = 5): [number, number][] {
  const pts: [number, number][] = [];
  const corners = [
    { cx: x1 - r, cy: y0 + r, a0: -Math.PI / 2, a1: 0 },
    { cx: x1 - r, cy: y1 - r, a0: 0, a1: Math.PI / 2 },
    { cx: x0 + r, cy: y1 - r, a0: Math.PI / 2, a1: Math.PI },
    { cx: x0 + r, cy: y0 + r, a0: Math.PI, a1: (3 * Math.PI) / 2 },
  ];
  for (const c of corners) {
    for (let i = 0; i <= steps; i++) {
      const a = c.a0 + ((c.a1 - c.a0) * i) / steps;
      pts.push([c.cx + Math.cos(a) * r, c.cy + Math.sin(a) * r]);
    }
  }
  return pts;
}

// Andrew's monotone chain convex hull for crisp rounded solid silhouette (no inner vertical seams)
function convexHull(points: [number, number][]): [number, number][] {
  const pts = [...points].sort((a, b) => (a[0] !== b[0] ? a[0] - b[0] : a[1] - b[1]));
  if (pts.length <= 2) return pts;
  const cross = (o: [number, number], a: [number, number], b: [number, number]) =>
    (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);

  const lower: [number, number][] = [];
  for (const p of pts) {
    while (lower.length >= 2 && cross(lower[lower.length - 2], lower[lower.length - 1], p) <= 0) {
      lower.pop();
    }
    lower.push(p);
  }
  const upper: [number, number][] = [];
  for (let i = pts.length - 1; i >= 0; i--) {
    const p = pts[i];
    while (upper.length >= 2 && cross(upper[upper.length - 2], upper[upper.length - 1], p) <= 0) {
      upper.pop();
    }
    upper.push(p);
  }
  lower.pop();
  upper.pop();
  return lower.concat(upper);
}

function toPolygonPath(pts: [number, number][]): string {
  return (
    pts
      .map(([x, y], idx) => `${idx === 0 ? "M" : "L"}${x.toFixed(1)},${y.toFixed(1)}`)
      .join(" ") + " Z"
  );
}

function toOpenPath(pts: [number, number][]): string {
  return pts
    .map(([x, y], idx) => `${idx === 0 ? "M" : "L"}${x.toFixed(1)},${y.toFixed(1)}`)
    .join(" ");
}

export function HeroHairlineLedger() {
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);
  const [pinnedIdx, setPinnedIdx] = useState<number | null>(null);
  const effectiveIdx = hoverIdx ?? pinnedIdx;
  const [reducedMotion, setReducedMotion] = useState(false);
  const [lifts, setLifts] = useState<number[]>(() => SHEETS.map((s) => s.restLift));
  const targetRef = useRef<number[]>(SHEETS.map((s) => s.restLift));
  const currentRef = useRef<number[]>(SHEETS.map((s) => s.restLift));
  const rafRef = useRef<number | null>(null);
  const svgRef = useRef<SVGSVGElement | null>(null);

  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => setReducedMotion(mq.matches);
    update();
    mq.addEventListener("change", update);
    return () => mq.removeEventListener("change", update);
  }, []);

  useEffect(() => {
    // Stagger by distance from selected sheet; rest returns cleanly to designed rest pose
    targetRef.current = SHEETS.map((sheet, idx) => {
      if (effectiveIdx === null) return sheet.restLift;
      const dist = Math.abs(idx - effectiveIdx);
      if (dist === 0) return sheet.restLift + 14;
      if (dist === 1) return Math.max(0, sheet.restLift + 4);
      return Math.max(0, sheet.restLift - 2);
    });

    if (reducedMotion) {
      currentRef.current = [...targetRef.current];
      setLifts([...targetRef.current]);
      return;
    }

    let running = true;
    const tick = () => {
      if (!running) return;
      let moving = false;
      const next = currentRef.current.map((val, i) => {
        const target = targetRef.current[i];
        const diff = target - val;
        if (Math.abs(diff) > 0.08) {
          moving = true;
          return val + diff * 0.16;
        }
        return target;
      });
      currentRef.current = next;
      setLifts(next);
      if (moving) {
        rafRef.current = requestAnimationFrame(tick);
      } else {
        rafRef.current = null;
      }
    };

    if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
    rafRef.current = requestAnimationFrame(tick);

    return () => {
      running = false;
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
    };
  }, [effectiveIdx, reducedMotion]);

  // Hit test strictly against resting sheet zones (Hairline rule 01)
  const handlePointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    if (!svgRef.current) return;
    const rect = svgRef.current.getBoundingClientRect();
    const vx = ((e.clientX - rect.left) / rect.width) * 400;
    const vy = ((e.clientY - rect.top) / rect.height) * 320;

    let bestIdx: number | null = null;
    let bestDist = Infinity;
    SHEETS.forEach((sheet, idx) => {
      const [cx, cy] = isoPoint(0, 0, sheet.zBase + sheet.restLift + sheet.thickness);
      const d = Math.hypot(vx - cx, (vy - cy) * 1.25);
      if (d < 78 && d < bestDist) {
        bestDist = d;
        bestIdx = idx;
      }
    });
    setHoverIdx(bestIdx);
  };

  // Precompute ground shadow guide + sheets back-to-front (Hairline rule 06)
  const sheetGeometries = useMemo(() => {
    return SHEETS.map((sheet, idx) => {
      const z0 = sheet.zBase + (lifts[idx] ?? sheet.restLift);
      const z1 = z0 + sheet.thickness;
      const foot = rrectPoints(sheet.x0, sheet.y0, sheet.x1, sheet.y1, 8, 4);
      const inset = rrectPoints(sheet.x0 + 2.5, sheet.y0 + 2.5, sheet.x1 - 2.5, sheet.y1 - 2.5, 6, 4);

      const bottomProj = foot.map(([x, y]) => isoPoint(x, y, z0));
      const topProj = foot.map(([x, y]) => isoPoint(x, y, z1));
      const silhouettePath = toPolygonPath(convexHull([...bottomProj, ...topProj]));

      // Single upper inner crease on the top plane
      const creasePath = toPolygonPath(inset.map(([x, y]) => isoPoint(x, y, z1)));

      // Subtle ruled ledger lines on top face (strictly geometric, zero text inside SVG)
      const lines: string[] = [];
      const rowSpan = (sheet.y1 - sheet.y0 - 24) / Math.max(sheet.ruleSteps, 1);
      for (let r = 0; r < sheet.ruleSteps; r++) {
        const ly = sheet.y0 + 14 + r * rowSpan;
        const p1 = isoPoint(sheet.x0 + 12, ly, z1);
        const p2 = isoPoint(sheet.x1 - (r === 0 ? 22 : 12), ly, z1);
        lines.push(toOpenPath([p1, p2]));
      }

      // Corner marker dot on sheet top-right face
      const dotCenter = isoPoint(sheet.x1 - 12, sheet.y0 + 10, z1);

      return {
        sheet,
        idx,
        silhouettePath,
        creasePath,
        lines,
        dotCenter,
      };
    });
  }, [lifts]);

  const highlightedIdx = effectiveIdx === null ? 2 : effectiveIdx;
  const activeReadout = effectiveIdx === null ? "rest · all synced" : SHEETS[effectiveIdx].readout;

  return (
    <div className="relative rounded-2xl border border-[#E3E1DC] bg-[#F4F3EF] p-4 shadow-[0_8px_24px_rgba(24,24,22,0.05)]">
      {/* Top quiet ledger strip */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-1 pb-2 text-xs text-[#757771]">
        <div className="flex flex-wrap items-center gap-1.5">
          {SHEETS.map((s, idx) => (
            <button
              key={s.id}
              type="button"
              onMouseEnter={() => setHoverIdx(idx)}
              onMouseLeave={() => setHoverIdx(null)}
              onFocus={() => setHoverIdx(idx)}
              onBlur={() => setHoverIdx(null)}
              onClick={() => setPinnedIdx((cur) => (cur === idx ? null : idx))}
              aria-pressed={pinnedIdx === idx}
              className={`rounded-md px-2 py-0.5 text-[11px] font-mono transition-colors duration-150 ${
                highlightedIdx === idx
                  ? "bg-[#E5F0E5] text-[#2F6644] font-medium"
                  : "text-[#757771] hover:bg-[#EAE8E3] hover:text-[#1A1B19]"
              }`}
            >
              {s.title}
            </button>
          ))}
        </div>
        <span className="font-mono text-[11px] text-[#4D4F4A] tabular-nums">{activeReadout}</span>
      </div>

      {/* Isometric Hairline Stage */}
      <div className="overflow-hidden rounded-xl border border-[#E3E1DC] bg-[#FAFAF7]">
        <svg
          ref={svgRef}
          viewBox="0 0 400 320"
          role="img"
          aria-label="Interactive isometric ledger sheets showing party khata, GST tax invoice, and counter receipt"
          onPointerMove={handlePointerMove}
          onPointerLeave={() => setHoverIdx(null)}
          className="h-auto w-full touch-none select-none"
        >
          {/* Resting ground plane guides painted behind plates (Rule 06) */}
          <path
            d={toPolygonPath(rrectPoints(-68, -56, 68, 54, 10, 4).map(([x, y]) => isoPoint(x, y, -2)))}
            fill="none"
            stroke="#D6D3CA"
            strokeWidth={1}
            strokeDasharray="3 4"
          />

          {/* Stepped isometric solids back-to-front */}
          {sheetGeometries.map(({ sheet, idx, silhouettePath, creasePath, lines, dotCenter }) => {
            const isHighlighted = highlightedIdx === idx;
            const strokeColor = isHighlighted ? "#3A6B4C" : "#1A1B19";
            const innerCreaseColor = isHighlighted ? "#9CC2A5" : "#DCDAD3";

            return (
              <g key={sheet.id}>
                {/* Opaque ground-filled solid hull */}
                <path
                  d={silhouettePath}
                  fill="#FAFAF7"
                  stroke={strokeColor}
                  strokeWidth={1.2}
                  strokeLinejoin="round"
                />
                {/* Top plane inner crease */}
                <path
                  d={creasePath}
                  fill="none"
                  stroke={innerCreaseColor}
                  strokeWidth={0.9}
                  strokeLinejoin="round"
                />
                {/* Minimal geometric ruled marks */}
                {lines.map((d, li) => (
                  <path
                    key={li}
                    d={d}
                    fill="none"
                    stroke={isHighlighted && li === 0 ? "#3A6B4C" : "#E3E1DC"}
                    strokeWidth={1}
                    strokeLinecap="round"
                  />
                ))}
                {/* Single index indicator dot */}
                <circle
                  cx={dotCenter[0]}
                  cy={dotCenter[1]}
                  r={isHighlighted ? 2.6 : 1.9}
                  fill={isHighlighted ? "#3A6B4C" : "#B5B2A8"}
                />
              </g>
            );
          })}
        </svg>
      </div>

      {/* Bottom caption */}
      <p className="mt-2.5 px-1 text-[11px] text-[#757771]">
        Hover or select a sheet — party udhar, GST slab split, and counter thermal print sync in one ledger.
      </p>
    </div>
  );
}
