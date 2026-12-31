"use client";

import { Dices } from "lucide-react";
import { useState } from "react";
import { Passphrase } from "@/components/ui/field";
import { MIN_LENGTH, strengthOf, type Strength } from "@/lib/crypto/strength";
import { suggestPassphrase } from "@/lib/crypto/words";
import { cn } from "@/lib/utils";

const SAY: Record<Strength, { words: string; steps: number; look: string }> = {
  short: { words: `At least ${MIN_LENGTH} characters`, steps: 0, look: "bg-coral" },
  weak: { words: "Too easy to guess. Four or more words that don't belong together are better.", steps: 1, look: "bg-coral" },
  good: { words: "Good", steps: 2, look: "bg-gold" },
  strong: { words: "Strong", steps: 3, look: "bg-sage" },
};

/** A passphrase chosen twice. Calls back with the words once they are strong enough and the same, and with null until then. */
export function NewPassphrase({ onChange }: { onChange: (passphrase: string | null) => void }) {
  const [first, setFirst] = useState("");
  const [again, setAgain] = useState("");
  const [suggested, setSuggested] = useState<string | null>(null);
  const strength = strengthOf(first);
  const enough = strength === "good" || strength === "strong";
  const report = (one: string, two: string) => onChange(one === two && ["good", "strong"].includes(strengthOf(one)) ? one : null);
  const { words, steps, look } = SAY[strength];
  return (
    <div className="space-y-4">
      <div>
        <Passphrase label="Passphrase" value={first} autoComplete="new-password" onChange={(event) => { setFirst(event.target.value); report(event.target.value, again); }} />
        <div className="mt-2.5 flex gap-1.5" aria-hidden="true">{[1, 2, 3].map((step) => <span key={step} className={cn("h-1 flex-1 rounded-full transition-colors", steps >= step ? look : "bg-raised-2")} />)}</div>
        <p role="status" className="mt-1.5 text-xs text-muted">{first ? words : "Words that only you would put together. Spaces are fine."}</p>
      </div>
      {suggested ? (
        <div className="rounded-xl bg-well p-3.5">
          <p className="font-mono text-[15px] leading-relaxed">{suggested}</p>
          <div className="mt-2 flex gap-4 text-[13px] font-semibold"><button type="button" className="text-gold-ink hover:underline" onClick={() => { setFirst(suggested); report(suggested, again); }}>Use these words</button><button type="button" className="text-muted hover:text-ink" onClick={() => setSuggested(suggestPassphrase())}>Other words</button></div>
        </div>
      ) : <button type="button" className="inline-flex items-center gap-2 text-[13px] font-semibold text-gold-ink hover:underline" onClick={() => setSuggested(suggestPassphrase())}><Dices className="size-4" />Suggest six random words</button>}
      <Passphrase label="The same again" value={again} autoComplete="new-password" onChange={(event) => { setAgain(event.target.value); report(first, event.target.value); }} hint={again && first !== again ? "Not the same yet." : again && enough ? "The same." : undefined} />
    </div>
  );
}
