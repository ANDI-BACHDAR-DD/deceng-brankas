"use client";

import { motion } from "framer-motion";
import { useId } from "react";
import { cn, SPRING } from "@/lib/utils";

const RADIUS = 78;
const point = (degrees: number, radius: number): string => {
  const angle = ((degrees - 90) * Math.PI) / 180;
  // Rounded, so that the server and the browser write the same characters.
  return `${(100 + radius * Math.cos(angle)).toFixed(2)} ${(100 + radius * Math.sin(angle)).toFixed(2)}`;
};
export const arc = (from: number, to: number, radius: number): string => `M ${point(from, radius)} A ${radius} ${radius} 0 ${to - from > 180 ? 1 : 0} 1 ${point(to, radius)}`;

/**
 * The seal of a vault: a ring of three pieces, one for each share. Lit pieces are in place. Two are enough to turn it.
 */
export function Seal({ lit, open, className, label }: { lit: readonly [boolean, boolean, boolean]; open: boolean; className?: string; label: string }) {
  const id = useId();
  return (
    <svg viewBox="0 0 200 200" role="img" aria-label={label} className={cn("overflow-visible", className)}>
      <defs>
        <linearGradient id={`${id}-metal`} x1="0.1" y1="0" x2="0.9" y2="1">
          <stop offset="0" stopColor="var(--metal-a)" /><stop offset="0.5" stopColor="var(--metal-b)" /><stop offset="1" stopColor="var(--metal-c)" />
        </linearGradient>
        <radialGradient id={`${id}-core`} cx="0.36" cy="0.26" r="0.9">
          <stop offset="0" stopColor="var(--raised-2)" /><stop offset="1" stopColor="var(--canvas)" />
        </radialGradient>
      </defs>
      <circle cx="100" cy="100" r="95" fill="none" stroke="var(--line)" />
      <motion.g initial={false} animate={{ rotate: open ? 60 : 0 }} transition={{ ...SPRING, stiffness: 90, damping: 16 }} style={{ transformOrigin: "100px 100px" }}>
        {[0, 1, 2].map((piece) => {
          const from = piece * 120 + 5;
          const to = piece * 120 + 115;
          return (
            <g key={piece}>
              <path d={arc(from, to, RADIUS)} fill="none" stroke="var(--raised-2)" strokeWidth="19" />
              <path d={arc(from, to, RADIUS)} fill="none" stroke="var(--line-strong)" strokeWidth="1" strokeDasharray="1 5" />
              <motion.g initial={false} animate={{ opacity: lit[piece] ? 1 : 0, scale: lit[piece] ? 1 : 1.13 }} transition={SPRING} style={{ transformOrigin: "100px 100px" }}>
                <path d={arc(from, to, RADIUS)} fill="none" stroke={`url(#${id}-metal)`} strokeWidth="19" />
                <path d={arc(from + 1.2, to - 1.2, RADIUS + 8.2)} fill="none" stroke="rgb(255 255 255 / 0.5)" strokeWidth="1" />
                {/* Notches, a different number on every piece, like the cuts of a key. */}
                {Array.from({ length: piece + 1 }, (_, cut) => <path key={cut} d={arc(piece * 120 + 60 + (cut - piece / 2) * 7 - 1.1, piece * 120 + 60 + (cut - piece / 2) * 7 + 1.1, RADIUS)} fill="none" stroke="rgb(40 26 0 / 0.55)" strokeWidth="9" />)}
              </motion.g>
            </g>
          );
        })}
      </motion.g>
      <circle cx="100" cy="100" r="56" fill={`url(#${id}-core)`} stroke="var(--line-strong)" />
      <motion.g initial={false} animate={{ rotate: open ? 90 : 0 }} transition={{ ...SPRING, stiffness: 120, damping: 15 }} style={{ transformOrigin: "100px 100px" }}>
        <path d="M100 82a10.500 10.500 0 0 0-5 19.700l-3.600 15.300h17.200l-3.600-15.300a10.500 10.500 0 0 0-5-19.700Z" fill={open ? "#10b981" : `url(#${id}-metal)`} />
      </motion.g>
    </svg>
  );
}
