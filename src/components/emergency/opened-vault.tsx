"use client";

import { motion } from "framer-motion";
import { BookOpenText, ChevronDown, Hourglass, Phone } from "lucide-react";
import { useState } from "react";
import { LetterPaper } from "@/components/capsules/letter-paper";
import { Button } from "@/components/ui/button";
import { BinderPanel } from "@/components/vault/binder-panel";
import { AssetDetails } from "@/components/vault/entry-panel";
import { KindIcon } from "@/components/vault/pillar-icon";
import { formatDay, plural, shortRupiah } from "@/lib/format";
import { kindLabel, PILLAR_SPECS } from "@/lib/vault/pillars";
import { isAsset, isLetter, PILLARS, type AssetEntry, type Entry, type LetterEntry, type Medical } from "@/lib/vault/types";

/** Midnight where the owner wrote it. A few hours are added, so that an heir one time zone to the west doesn't read the day before. */
const openingDay = (date: string): string => formatDay(Date.parse(date) + 3 * 3_600_000);

export interface Opened {
  owner: string;
  entries: Entry[];
  /** Letters that the server still keeps back. */
  sealed: { id: string; unlockDate: string }[];
}

function Row({ entry }: { entry: AssetEntry }) {
  const { title, kind, value } = entry.content;
  return (
    <details className="group border-b last:border-0">
      <summary className="flex cursor-pointer list-none items-center gap-3.5 py-3.5 [&::-webkit-details-marker]:hidden">
        <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-raised-2 text-gold-ink"><KindIcon pillar={entry.category} kind={kind} className="size-5" /></span>
        <span className="min-w-0 flex-1"><span className="block text-[15px] font-semibold">{title}</span><span className="block text-[13px] text-muted">{kindLabel(entry.category, kind)}</span></span>
        {value !== null ? <span className="font-mono text-[13px] tabular-nums">{shortRupiah(value)}</span> : null}
        <ChevronDown className="size-4 shrink-0 text-faint transition-transform group-open:rotate-180" aria-hidden="true" />
      </summary>
      <div className="pb-4 sm:pl-[54px]"><AssetDetails pillar={entry.category} asset={entry.content} /></div>
    </details>
  );
}

export function OpenedVault({ opened }: { opened: Opened }) {
  const { owner, entries, sealed } = opened;
  const [binder, setBinder] = useState(false);
  const [letter, setLetter] = useState<LetterEntry | null>(null);
  const assets = entries.filter(isAsset);
  const letters = entries.filter(isLetter);
  const people = (entries.find((entry) => entry.category === "MEDICAL")?.content as Medical | undefined)?.contacts.filter((contact) => contact.phone) ?? [];
  return (
    <motion.div initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.45 }} className="mx-auto max-w-[860px] space-y-6 pt-4">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-[34px] leading-[1.05] font-bold tracking-[-0.04em] sm:text-[44px]">{owner ? `${owner}'s vault is open` : "The vault is open"}</h1>
          <p className="mt-3 max-w-[56ch] leading-relaxed text-muted">It was opened on this device, and closes when you leave the page. Nothing here has to be done today.</p>
        </div>
        <Button variant="primary" size="lg" onClick={() => setBinder(true)}><BookOpenText />Save as PDF</Button>
      </div>
      {people.length > 0 ? (
        <section aria-label="People to call" className="glass flex flex-wrap gap-x-10 gap-y-4 rounded-3xl p-6">
          {people.map((contact) => <div key={contact.phone}><p className="text-[13px] text-muted">{contact.relationship || "Contact"}</p><p className="font-semibold">{contact.name}</p><a href={`tel:${contact.phone.replace(/[^\d+]/g, "")}`} className="mt-1 inline-flex items-center gap-2 font-mono text-sm text-gold-ink hover:underline"><Phone className="size-3.5" />{contact.phone}</a></div>)}
        </section>
      ) : null}
      {letters.length + sealed.length > 0 ? (
        <section aria-labelledby="letters-title" className="glass rounded-3xl p-6">
          <h2 id="letters-title" className="text-lg font-semibold tracking-[-0.02em]">Letters</h2>
          <ul className="mt-2 divide-y">
            {letters.map((entry) => <li key={entry.id} className="flex items-center justify-between gap-4 py-3.5"><span><span className="block text-[15px] font-semibold">{entry.content.title}</span><span className="block text-[13px] text-muted">For {entry.content.recipient}</span></span><Button size="sm" onClick={() => setLetter(entry)}>Open</Button></li>)}
            {sealed.map((one) => <li key={one.id} className="flex items-center gap-3 py-3.5 text-[15px] text-muted"><Hourglass className="size-5 shrink-0 text-indigo-ink" strokeWidth={1.75} aria-hidden="true" />A sealed letter. It opens on {openingDay(one.unlockDate)}. Come back with the same two shares then.</li>)}
          </ul>
        </section>
      ) : null}
      {PILLARS.map((pillar) => {
        const mine = assets.filter((entry) => entry.category === pillar);
        return mine.length === 0 ? null : (
          <section key={pillar} aria-label={PILLAR_SPECS[pillar].name} className="glass rounded-3xl px-6 pt-6 pb-2">
            <h2 className="text-lg font-semibold tracking-[-0.02em]">{PILLAR_SPECS[pillar].name}</h2>
            <p className="mb-1 text-sm text-muted">{plural(mine.length, PILLAR_SPECS[pillar].one === "debt or receivable" ? "entry" : PILLAR_SPECS[pillar].one, PILLAR_SPECS[pillar].one === "policy" ? "policies" : PILLAR_SPECS[pillar].one === "debt or receivable" ? "entries" : undefined)}</p>
            {mine.map((entry) => <Row key={entry.id} entry={entry} />)}
          </section>
        );
      })}
      <LetterPaper letter={letter?.content ?? null} onClose={() => setLetter(null)} />
      <BinderPanel open={binder} onOpenChange={setBinder} entries={entries} owner={owner} />
    </motion.div>
  );
}
