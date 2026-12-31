"use client";

import { animate, motion, useReducedMotion } from "framer-motion";
import { useEffect, useState } from "react";
import { arc } from "@/components/brand/seal";
import { PILLAR_SPECS } from "@/lib/vault/pillars";
import type { Readiness } from "@/lib/vault/readiness";
import { SPRING } from "@/lib/utils";

/** Four quarters of one ring, a quarter for each pillar. It fills where the family is ready and stays dark where it isn't. */
export function Gauge({ readiness }: { readiness: Readiness }) {
  const still = useReducedMotion();
  const [shown, setShown] = useState(0);
  useEffect(() => {
    if (still) return setShown(readiness.percent);
    const run = animate(shown, readiness.percent, { duration: 0.9, ease: "easeOut", onUpdate: (value) => setShown(Math.round(value)) });
    return () => run.stop();
    // Starts from whatever number is on the screen at that moment.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [readiness.percent, still]);
  return (
    <div className="relative mx-auto aspect-square w-full max-w-[290px]" role="img" aria-label={`Family readiness ${readiness.percent} percent. ${readiness.pillars.map((one) => `${PILLAR_SPECS[one.pillar].name} ${Math.round(one.score * 100)} percent`).join(", ")}.`}>
      <svg viewBox="0 0 200 200" className="size-full overflow-visible" aria-hidden="true">
        <defs><linearGradient id="gauge-metal" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="var(--metal-a)" /><stop offset="0.45" stopColor="var(--metal-b)" /><stop offset="1" stopColor="var(--metal-c)" /></linearGradient></defs>
        {readiness.pillars.map((one, at) => {
          const from = at * 90 + 6;
          const path = arc(from, from + 78, 84);
          return (
            <g key={one.pillar}>
              <path d={path} fill="none" stroke="var(--raised-2)" strokeWidth="13" strokeLinecap="round" />
              {one.score > 0 ? <motion.path d={path} fill="none" stroke="url(#gauge-metal)" strokeWidth="13" strokeLinecap="round" pathLength={100} strokeDasharray="0 300" initial={false} animate={{ strokeDasharray: `${one.score * 100} 300` }} transition={{ ...SPRING, stiffness: 60, damping: 18, delay: at * 0.08 }} /> : null}
            </g>
          );
        })}
      </svg>
      <div className="absolute inset-0 grid place-content-center text-center">
        <p className="text-[62px] leading-none font-bold tracking-[-0.06em] tabular-nums">{shown}<span className="ml-0.5 text-[26px] font-semibold tracking-normal text-muted">%</span></p>
        <p className="mt-1.5 text-[13px] text-muted">family readiness</p>
      </div>
    </div>
  );
}
