"use client";

import { useState, type FormEvent } from "react";
import { Seal } from "@/components/brand/seal";
import { Button } from "@/components/ui/button";
import { Problem } from "@/components/ui/field";
import { Field } from "@/components/ui/input";
import { useAction } from "@/hooks/use-action";
import { useAccount } from "@/stores/account";
import { chooseMode, useVault } from "@/stores/vault";
import { NewPassphrase } from "./new-passphrase";

/** The first visit after signing up: one passphrase, and one honest warning. */
export function Setup() {
  const create = useVault((state) => state.create);
  const name = useAccount((state) => state.name);
  const [words, setWords] = useState<string | null>(null);
  const [understood, setUnderstood] = useState(false);
  const { busy, error, run } = useAction();
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const fullName = String(new FormData(event.currentTarget).get("name") ?? "").trim();
    if (words) void run(() => create(words, fullName));
  }
  return (
    <div className="mx-auto grid grid-cols-1 max-w-[940px] items-center gap-10 py-8 lg:min-h-[calc(100dvh-90px)] lg:grid-cols-[1fr_420px] lg:gap-16">
      <div>
        <Seal lit={[false, false, false]} open={false} label="A new vault" className="w-32 sm:w-40" />
        <h1 className="mt-7 text-[34px] leading-[1.06] font-bold tracking-[-0.04em] text-balance sm:text-[42px]">Choose the words that open your vault</h1>
        <p className="mt-4 max-w-[46ch] leading-relaxed text-muted">They never leave this device. That is why nobody can read your vault, and also why nobody can reset them for you.</p>
        <p className="mt-3 max-w-[46ch] leading-relaxed text-muted">Right after this, make your three shares under Handover. Any two of them open the vault if the words are forgotten.</p>
        <button type="button" className="mt-5 text-sm font-semibold text-gold-ink hover:underline" onClick={() => void chooseMode("demo")}>Look at the demo first</button>
      </div>
      <form onSubmit={submit} className="glass space-y-5 rounded-3xl p-5 sm:p-7">
        <Field label="Your name" name="name" defaultValue={name} maxLength={120} required autoComplete="name" hint="Your heirs see this name before the vault is open. It is stored in readable form." />
        <NewPassphrase onChange={setWords} />
        <label className="flex items-start gap-3 text-sm leading-relaxed"><input type="checkbox" checked={understood} onChange={(event) => setUnderstood(event.target.checked)} className="mt-0.5 size-5 shrink-0 accent-[#eab308]" />I have written these words down. Without them and without two shares, my entries are lost.</label>
        <Problem>{error}</Problem>
        <Button type="submit" variant="primary" size="lg" className="w-full" disabled={!words || !understood || busy}>{busy ? "Making the key…" : "Create vault"}</Button>
      </form>
    </div>
  );
}
