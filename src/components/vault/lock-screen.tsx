"use client";

import Link from "next/link";
import { useEffect, useState, type FormEvent } from "react";
import { Seal } from "@/components/brand/seal";
import { IDLE_MINUTES } from "@/components/shell/runtime";
import { Button } from "@/components/ui/button";
import { Passphrase, Problem, TextArea } from "@/components/ui/field";
import { useAction } from "@/hooks/use-action";
import { DEMO_PASSPHRASE } from "@/lib/demo/content";
import { useAccount } from "@/stores/account";
import { chooseMode, useVault } from "@/stores/vault";
import { NewPassphrase } from "./new-passphrase";

export function LockScreen() {
  const { mode, phase, record, lockedBy, unlock, recover } = useVault();
  const signedIn = useAccount((state) => state.status === "signed-in");
  const demo = mode === "demo";
  const [words, setWords] = useState(demo ? DEMO_PASSPHRASE : "");
  const [forgot, setForgot] = useState(false);
  const [fresh, setFresh] = useState<string | null>(null);
  const { busy, error, setError, run } = useAction();
  // While 600,000 rounds run, the pieces of the ring fall into place.
  const [pieces, setPieces] = useState(0);
  useEffect(() => {
    if (!busy) return setPieces(0);
    setPieces(1);
    const timer = setInterval(() => setPieces((count) => Math.min(3, count + 1)), 170);
    return () => clearInterval(timer);
  }, [busy]);
  const open = phase === "open";
  const lit: [boolean, boolean, boolean] = [open || pieces > 0, open || pieces > 1, open || pieces > 2];

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!forgot) return void run(() => unlock(words));
    const form = new FormData(event.currentTarget);
    if (fresh) void run(() => recover(String(form.get("first")), String(form.get("second")), fresh));
  }
  const name = record?.profile.full_name;
  return (
    <div className="mx-auto flex min-h-[calc(100dvh-180px)] max-w-[420px] flex-col justify-center py-8 lg:min-h-[calc(100dvh-90px)]">
      <Seal lit={lit} open={open} label={open ? "Open vault" : "Closed vault"} className="mx-auto w-44 sm:w-52" />
      <h1 className="mt-8 text-center text-[28px] leading-tight font-bold tracking-[-0.035em]">{forgot ? "Open with two shares" : demo ? "Open the demo vault" : name ? `${name}'s vault` : "Your vault"}</h1>
      <p className="mx-auto mt-2 max-w-[38ch] text-center text-[15px] leading-relaxed text-muted">
        {forgot ? "Any two of the three shares rebuild the key. Then choose a new passphrase. Your entries and shares stay as they are."
          : lockedBy === "idle" ? `It locked itself after ${IDLE_MINUTES} minutes without you.`
          : demo ? "An invented family, encrypted for real. The passphrase is filled in for you." : "The key is made from your passphrase, on this device. We can't see it, and we can't reset it."}
      </p>
      <form onSubmit={submit} className="glass mt-7 rounded-3xl p-5 sm:p-6">
        {forgot ? (
          <div className="space-y-4">
            <TextArea label="First share" name="first" required rows={3} className="font-mono text-[13px] sm:text-[13px]" spellCheck={false} />
            <TextArea label="Second share" name="second" required rows={3} className="font-mono text-[13px] sm:text-[13px]" spellCheck={false} />
            <NewPassphrase onChange={setFresh} />
          </div>
        ) : <Passphrase label="Passphrase" value={words} onChange={(event) => { setWords(event.target.value); setError(null); }} autoComplete="current-password" autoFocus={!demo} required />}
        <div className="mt-3 empty:hidden"><Problem>{error}</Problem></div>
        <Button type="submit" variant="primary" size="lg" className="mt-4 w-full" disabled={busy || open || (forgot && !fresh)}>{open ? "Open" : busy ? "Deriving the key…" : forgot ? "Open and set the new passphrase" : demo ? "Open the demo vault" : "Open vault"}</Button>
      </form>
      <div className="mt-5 flex flex-wrap justify-center gap-x-6 gap-y-2 text-sm font-medium text-muted">
        {demo ? null : <button type="button" className="hover:text-ink" onClick={() => { setForgot(!forgot); setError(null); }}>{forgot ? "Back to the passphrase" : "Forgot it? Use two shares"}</button>}
        {demo && !signedIn ? <Link href="/account" className="hover:text-ink">Make your own vault</Link> : null}
        {signedIn ? <button type="button" className="hover:text-ink" onClick={() => void chooseMode(demo ? "personal" : "demo")}>{demo ? "Go to my vault" : "Look at the demo"}</button> : null}
      </div>
    </div>
  );
}
