"use client";

import { AnimatePresence, motion } from "framer-motion";
import { FileText, MessageCircle, Server } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Seal } from "@/components/brand/seal";
import type { Sealed } from "@/lib/crypto/vault";
import type { Share } from "@/lib/crypto/shamir";
import { cn, SPRING } from "@/lib/utils";

const NOTE = "Start with the blue folder. Everything else can wait a week.";
const KEYS = [
  { name: "Yours", where: "On paper, at home", icon: FileText },
  { name: "Your heir's", where: "In a message", icon: MessageCircle },
  { name: "The server's", where: "Held until you go silent", icon: Server },
] as const;

/** Not a picture of the idea but the idea itself: a real key, split and joined by the code that the vault uses. */
export function ThreeKeys() {
  const [taken, setTaken] = useState<number[]>([]);
  const [note, setNote] = useState<string | null>(null);
  const [problem, setProblem] = useState(false);
  const lock = useRef<Promise<{ shares: Share[]; sealed: Sealed }> | null>(null);
  const engine = () => Promise.all([import("@/lib/crypto/vault"), import("@/lib/crypto/shamir")]);
  useEffect(() => {
    lock.current = engine().then(async ([vault, shamir]) => {
      const key = vault.newVaultKey();
      return { shares: shamir.splitSecret(key), sealed: await vault.sealItem(await vault.itemKey(key), "hero", "CAPSULE", NOTE) };
    });
    lock.current.catch(() => setProblem(true));
  }, []);
  useEffect(() => {
    if (taken.length < 2) return setNote(null);
    let current = true;
    void (async () => {
      const [[vault, shamir], made] = await Promise.all([engine(), lock.current]);
      if (!made) return;
      const key = shamir.combineShares(taken.slice(0, 2).map((at) => made.shares[at]!));
      const words = await vault.openItem(await vault.itemKey(key), "hero", "CAPSULE", made.sealed);
      if (current && typeof words === "string") setNote(words);
    })().catch(() => current && setProblem(true));
    return () => {
      current = false;
    };
  }, [taken]);
  const toggle = (at: number) => setTaken((now) => (now.includes(at) ? now.filter((one) => one !== at) : now.length === 2 ? [now[1]!, at] : [...now, at]));
  const open = note !== null;
  return (
    <div className="relative mx-auto w-full max-w-[470px]">
      <Seal lit={[0, 1, 2].map((at) => taken.includes(at)) as [boolean, boolean, boolean]} open={open} label={open ? "The vault is open" : `${taken.length} of 2 keys in place`} className="mx-auto w-[62%] sm:w-[68%]" />
      <div className="mt-6 grid min-h-[86px] place-items-center px-2 text-center" aria-live="polite">
        <AnimatePresence mode="wait" initial={false}>
          {open ? <motion.p key="note" initial={{ opacity: 0, y: 10, rotate: -1 }} animate={{ opacity: 1, y: 0, rotate: 0 }} exit={{ opacity: 0 }} transition={SPRING} className="rounded-[4px] bg-[#fbf6ea] px-6 py-4 font-letter text-[19px] leading-snug text-[#2a2314] shadow-glass">{note}</motion.p>
            : <motion.p key={taken.length} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.15 }} className="max-w-[34ch] text-[15px] leading-relaxed text-muted">{problem ? "This browser can't do the encryption. A newer one can." : taken.length === 0 ? "A note is locked in here. Take any two keys." : "One key alone says nothing about the note. Take another."}</motion.p>}
        </AnimatePresence>
      </div>
      <div className="mt-4 grid grid-cols-3 gap-2 sm:gap-3">
        {KEYS.map(({ name, where, icon: Icon }, at) => {
          const on = taken.includes(at);
          return (
            <button key={name} type="button" aria-pressed={on} onClick={() => toggle(at)} className={cn("rounded-2xl border p-3 text-left transition-[background-color,border-color,translate] duration-200 sm:p-4", on ? "-translate-y-1 border-gold bg-gold text-[#1d1503]" : "border-line-strong bg-raised hover:border-gold")}>
              <Icon className={cn("size-5", on ? "" : "text-gold-ink")} strokeWidth={1.75} aria-hidden="true" />
              <span className="mt-3 block text-[14px] leading-tight font-semibold sm:text-[15px]">{name}</span>
              <span className={cn("mt-1 block text-[12px] leading-snug sm:text-[13px]", on ? "text-[#4a3705]" : "text-muted")}>{where}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
