"use client";

import { motion } from "framer-motion";
import { ArrowRight, BookOpenText, ChevronRight, HeartPulse, KeyRound, Plus } from "lucide-react";
import Link from "next/link";
import { useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import { SwitchField } from "@/components/ui/switch";
import { useAction } from "@/hooks/use-action";
import { useNow } from "@/hooks/use-now";
import { formatDay, plural, shortRupiah } from "@/lib/format";
import { cn } from "@/lib/utils";
import { beatAt } from "@/lib/vault/heartbeat";
import { kindLabel, PILLAR_SPECS } from "@/lib/vault/pillars";
import { readinessOf, type Check } from "@/lib/vault/readiness";
import { isAsset, isLetter, type Settings } from "@/lib/vault/types";
import { useVault } from "@/stores/vault";
import { BinderPanel } from "./binder-panel";
import { Cipher } from "./cipher";
import { EntryPanel, type Draft } from "./entry-panel";
import { Gauge } from "./gauge";
import { KindIcon } from "./pillar-icon";

function HandoverStrip() {
  const record = useVault((state) => state.record)!;
  const now = useNow();
  const beat = beatAt(record.heartbeat, now);
  const armed = record.profile.shares_made_at !== null;
  const [say, detail, look] = !armed
    ? ["Your family can't open this vault yet", "Make three shares, so that any two of them open it.", "text-gold-ink"]
    : beat.status === "ACTIVE" ? ["Heartbeat active", `Next check-in by ${formatDay(beat.dueAt)}, in ${plural(beat.daysLeft, "day")}.`, "text-sage-ink"]
    : beat.status === "WARNING" ? [`Reminder ${beat.reminder} of 3: please check in`, `In ${plural(beat.daysLeft, "day")} share 3 goes to your heirs.`, "text-coral-ink"]
    : ["The switch has fired", "Share 3 is available to your heirs. Check in if you are well.", "text-coral-ink"];
  const Icon = armed ? HeartPulse : KeyRound;
  return (
    <Link href="/dashboard/handover" className="group flex items-center gap-4 rounded-2xl border bg-raised/60 px-5 py-4 transition-colors hover:border-line-strong">
      <span className={cn("grid size-10 shrink-0 place-items-center", look)}><Icon className="size-6" strokeWidth={1.75} style={armed && beat.status === "ACTIVE" ? { animation: "beat 2.6s ease-in-out infinite" } : undefined} aria-hidden="true" /></span>
      <span className="min-w-0 flex-1"><span className="block text-[15px] font-semibold">{say}</span><span className="block text-sm text-muted">{detail}</span></span>
      <ArrowRight className="size-[18px] shrink-0 text-faint transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
    </Link>
  );
}

export function Dashboard() {
  const { entries, record, mode, setSettings } = useVault();
  const [draft, setDraft] = useState<Draft | null>(null);
  const [inspect, setInspect] = useState(false);
  const [binder, setBinder] = useState(false);
  const { run } = useAction();
  const assets = useMemo(() => entries.filter(isAsset), [entries]);
  const skipped = (entries.find((entry) => entry.category === "SETTINGS")?.content as Settings | undefined)?.notApplicable ?? [];
  const readiness = readinessOf(assets, skipped);
  const letters = entries.filter(isLetter).length;
  const skip = (id: string, on: boolean) => void run(() => setSettings({ notApplicable: on ? [...skipped, id] : skipped.filter((one) => one !== id) }));
  /** What a question is about: a new entry of that kind, or the first entry that lacks the answer. */
  function act(check: Check) {
    if (check.kinds.length > 0) return setDraft({ pillar: check.pillar, kind: check.kinds[0] });
    const mine = assets.filter((entry) => entry.category === check.pillar);
    const lacking = mine.find((entry) => !check.test([entry.content]));
    setDraft(lacking ? { pillar: check.pillar, entry: lacking } : { pillar: check.pillar });
  }
  const name = record?.profile.full_name;
  return (
    <div className="space-y-5 lg:space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-4">
        <div>
          <h1 className="text-[32px] leading-[1.05] font-bold tracking-[-0.04em] sm:text-[40px]">{name ? `${name}'s vault` : "Your vault"}</h1>
          <p className="mt-2 text-[15px] text-muted">{assets.length + letters === 0 ? "Nothing in it yet. What you add is encrypted on this device." : `${plural(assets.length, "entry", "entries")} and ${plural(letters, "letter")}, encrypted on this device. The server sees only ciphertext.`}</p>
        </div>
        <Button onClick={() => setBinder(true)} disabled={assets.length === 0}><BookOpenText />Print the family binder</Button>
      </div>

      <section aria-label="Readiness" className="glass grid grid-cols-1 items-center gap-x-10 gap-y-6 rounded-3xl p-6 md:grid-cols-[260px_1fr] lg:grid-cols-[300px_1fr] lg:p-8">
        <Gauge readiness={readiness} />
        <div>
          <h2 className="text-xl font-semibold tracking-[-0.02em]">{readiness.next.length === 0 ? "Your family would find everything" : readiness.percent === 0 ? "Start with one entry" : "What would help your family next"}</h2>
          {readiness.next.length === 0 ? <p className="mt-2 max-w-[52ch] leading-relaxed text-muted">Look through it once a year, and after every new account, policy or loan.</p> : (
            <ul className="mt-3 divide-y">
              {readiness.next.slice(0, 4).map((check) => (
                <motion.li key={check.id} layout="position" className="flex flex-wrap items-center gap-x-3 gap-y-1 py-3">
                  <KindIcon pillar={check.pillar} className="size-5 shrink-0 text-gold-ink" />
                  <span className="min-w-[180px] flex-1 text-[15px]">{check.todo}</span>
                  <span className="ml-auto flex items-center gap-1">
                    {check.skip ? <Button size="sm" variant="ghost" onClick={() => skip(check.id, true)}>{check.skip}</Button> : null}
                    <Button size="sm" onClick={() => act(check)}>{check.kinds.length > 0 ? "Add" : "Open"}</Button>
                  </span>
                </motion.li>
              ))}
            </ul>
          )}
          {skipped.length > 0 ? <p className="mt-2 text-xs text-faint">Left out: {skipped.length} <button type="button" className="ml-1 font-semibold text-muted underline-offset-4 hover:underline" onClick={() => void run(() => setSettings({ notApplicable: [] }))}>Ask again</button></p> : null}
        </div>
      </section>

      <div className="grid grid-cols-1 gap-3 lg:grid-cols-[minmax(0,1fr)_400px] lg:gap-4">
        <HandoverStrip />
        <div className="flex items-center rounded-2xl border bg-raised/60 px-5 py-3.5"><div className="w-full"><SwitchField label="Show what the server sees" hint={mode === "demo" ? "The stored ciphertext beside every entry" : "The row in Supabase beside every entry"} checked={inspect} onChange={setInspect} /></div></div>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2 lg:gap-5">
        {readiness.pillars.map(({ pillar, checks }) => {
          const spec = PILLAR_SPECS[pillar];
          const mine = assets.filter((entry) => entry.category === pillar);
          const counted = checks.filter((one) => one.state !== "skipped");
          return (
            <section key={pillar} aria-label={spec.name} className="glass flex flex-col rounded-3xl p-5 sm:p-6">
              <div className="flex items-start justify-between gap-4">
                <div><h2 className="text-lg font-semibold tracking-[-0.02em]">{spec.name}</h2><p className="mt-0.5 text-sm text-muted">{spec.about}</p></div>
                <Button size="icon" variant="ghost" className="-mt-1 -mr-1.5 border" aria-label={`Add ${spec.one}`} onClick={() => setDraft({ pillar })}><Plus /></Button>
              </div>
              {mine.length === 0 ? (
                <button type="button" onClick={() => setDraft({ pillar })} className="mt-4 rounded-2xl border border-dashed border-line-strong px-5 py-7 text-left text-[15px] text-muted transition-colors hover:border-gold hover:text-ink">Nothing here yet. Add the first {spec.one}.</button>
              ) : (
                <ul className="mt-3 -mx-2">
                  {mine.map((entry) => {
                    const row = record?.items.find((one) => one.id === entry.id);
                    const { title, kind, institution, value, location } = entry.content;
                    return (
                      <li key={entry.id}>
                        <button type="button" onClick={() => setDraft({ pillar, entry })} className="group block w-full rounded-2xl px-2 py-3 text-left transition-colors hover:bg-raised-2/60">
                          <span className="flex items-center gap-3.5">
                            <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-raised-2 text-gold-ink"><KindIcon pillar={pillar} kind={kind} className="size-5" /></span>
                            <span className="min-w-0 flex-1"><span className="line-clamp-2 text-[15px] leading-snug font-semibold">{title}</span><span className="block truncate text-[13px] text-muted">{institution || location || kindLabel(pillar, kind)}</span></span>
                            {value !== null ? <span className="shrink-0 font-mono text-[13px] tabular-nums">{shortRupiah(value)}</span> : null}
                            <ChevronRight className="size-4 shrink-0 text-faint" aria-hidden="true" />
                          </span>
                          {inspect && row ? <Cipher row={row} /> : null}
                        </button>
                      </li>
                    );
                  })}
                </ul>
              )}
              <p className="mt-auto pt-3 text-[13px] text-faint">{counted.length === 0 ? "Nothing to add here" : `${counted.filter((one) => one.state === "done").length} of ${counted.length} questions answered`}</p>
            </section>
          );
        })}
      </div>
      <EntryPanel draft={draft} onClose={() => setDraft(null)} inspect={inspect} />
      <BinderPanel open={binder} onOpenChange={setBinder} />
    </div>
  );
}
