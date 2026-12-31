"use client";

import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { RotateCcw, Sparkles } from "lucide-react";
import Link from "next/link";
import { useEffect, useState, type ReactNode } from "react";
import { Seal } from "@/components/brand/seal";
import { Button } from "@/components/ui/button";
import { cloudConfigured } from "@/lib/supabase";
import { useAccount } from "@/stores/account";
import { chooseMode, preferredMode, useVault } from "@/stores/vault";
import { LockScreen } from "./lock-screen";
import { Setup } from "./setup";

/** The strip that keeps anybody from writing real numbers into the demo. */
function DemoStrip() {
  const restart = useVault((state) => state.restartDemo);
  const signedIn = useAccount((state) => state.status === "signed-in");
  const [busy, setBusy] = useState(false);
  return (
    <div className="mb-6 flex flex-wrap items-center gap-x-3 gap-y-1 pt-3 text-[13px] text-muted lg:max-w-[calc(100%-250px)] lg:pt-1.5">
      <p><span className="font-semibold text-gold-ink">Demo vault.</span> The family is invented, and your changes stay in this browser.</p>
      <span className="flex items-center gap-4">
        <button type="button" disabled={busy} className="inline-flex h-8 items-center gap-1.5 font-semibold underline-offset-4 hover:text-ink hover:underline" onClick={() => { setBusy(true); void restart().finally(() => setBusy(false)); }}><RotateCcw className="size-3.5" />Start over</button>
        {signedIn
          ? <button type="button" className="inline-flex h-8 items-center gap-1.5 font-semibold underline-offset-4 hover:text-ink hover:underline" onClick={() => void chooseMode("personal")}><Sparkles className="size-3.5" />Go to my vault</button>
          : cloudConfigured ? <Link href="/account" className="inline-flex h-8 items-center gap-1.5 font-semibold underline-offset-4 hover:text-ink hover:underline"><Sparkles className="size-3.5" />Make your own</Link> : null}
      </span>
    </div>
  );
}

export function Gate({ children }: { children: ReactNode }) {
  const account = useAccount((state) => state.status);
  const { phase, mode, start } = useVault();
  const still = useReducedMotion();
  // The seal turns before the room behind it appears.
  const [inside, setInside] = useState(phase === "open");
  useEffect(() => {
    if (account !== "loading") void start(preferredMode());
  }, [account, start]);
  useEffect(() => {
    if (phase !== "open") return setInside(false);
    const timer = setTimeout(() => setInside(true), still ? 0 : 620);
    return () => clearTimeout(timer);
  }, [phase, still]);

  if (phase === "open" && inside) {
    return (
      <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.35 }}>
        {mode === "demo" ? <DemoStrip /> : <div className="h-3 lg:h-11" />}
        {children}
      </motion.div>
    );
  }
  return (
    <AnimatePresence mode="wait">
      <motion.div key={phase === "open" ? "locked" : phase} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.2 }}>
        {phase === "locked" || phase === "open" ? <LockScreen /> : phase === "empty" ? <Setup /> : (
          <div className="grid min-h-[70dvh] place-items-center text-center">
            <div>
              <Seal lit={[false, false, false]} open={false} label="Closed vault" className="mx-auto w-36" />
              {phase === "loading" ? <p role="status" className="mt-6 text-sm text-muted">Fetching the vault…</p> : (
                <>
                  <h1 className="mt-6 text-2xl font-bold tracking-[-0.03em]">Your vault can&apos;t be reached</h1>
                  <p className="mt-2 text-muted">Check your connection. Nothing is lost: it is still locked where you left it.</p>
                  <div className="mt-6 flex justify-center gap-2"><Button variant="primary" onClick={() => void start(mode)}>Try again</Button><Button onClick={() => void chooseMode("demo")}>Open the demo</Button></div>
                </>
              )}
            </div>
          </div>
        )}
      </motion.div>
    </AnimatePresence>
  );
}
