"use client";

import dynamic from "next/dynamic";
import { useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import { Money, Stepper } from "@/components/ui/field";
import { Segmented } from "@/components/ui/segmented";
import { SliderField } from "@/components/ui/slider";
import { SwitchField } from "@/components/ui/switch";
import { show, toNumber } from "@/lib/estate/fraction";
import { divideCivil, divideFaraid, netEstate, perPerson, type Division, type Estate, type Family, type HeirKey, type Reading } from "@/lib/estate/inheritance";
import { formatRupiah } from "@/lib/format";
import { isReceivable } from "@/lib/vault/pillars";
import { isAsset } from "@/lib/vault/types";
import { useVault } from "@/stores/vault";
import { SERIES, type ChartRow } from "./chart";

const DivisionChart = dynamic(() => import("./chart").then((module) => module.DivisionChart), { ssr: false, loading: () => <div className="h-60" /> });

const nameOf = (heir: HeirKey, family: Family): string =>
  ({ spouse: family.deceased === "MAN" ? (family.spouses > 1 ? "Wives" : "Wife") : "Husband", sons: family.sons > 1 ? "Sons" : "Son", daughters: family.daughters > 1 ? "Daughters" : "Daughter", father: "Father", mother: "Mother", brothers: family.brothers > 1 ? "Brothers" : "Brother", sisters: family.sisters > 1 ? "Sisters" : "Sister" })[heir];
const ORDER: HeirKey[] = ["spouse", "sons", "daughters", "father", "mother", "brothers", "sisters"];

function Table({ division, family, net, title, color }: { division: Division; family: Family; net: number; title: string; color: string }) {
  return (
    <div>
      <h3 className="flex items-center gap-2.5 text-[16px] font-semibold tracking-[-0.01em]"><span className="size-3 rounded-[4px]" style={{ background: color }} />{title}</h3>
      <ul className="mt-2 divide-y">
        {[...division.portions].sort((a, b) => ORDER.indexOf(a.heir) - ORDER.indexOf(b.heir)).map((portion) => (
          <li key={portion.heir} className="py-3">
            <p className="flex items-baseline justify-between gap-3"><span className="text-[15px] font-medium">{portion.count > 1 ? `${portion.count} ` : ""}{portion.count > 1 ? nameOf(portion.heir, family).toLowerCase() : nameOf(portion.heir, family)}<span className="ml-2 font-mono text-[13px] text-muted">{show(portion.share)}</span></span><span className="font-mono text-[14px] tabular-nums">{formatRupiah(perPerson(net, portion))}{portion.count > 1 ? <span className="text-muted"> each</span> : null}</span></p>
            <p className="mt-0.5 text-[13px] text-muted">{portion.why}</p>
          </li>
        ))}
        {division.open.n > 0 ? <li className="py-3 text-[15px] text-muted">Not on this list<span className="ml-2 font-mono text-[13px]">{show(division.open)}</span></li> : null}
      </ul>
      {division.notes.map((note) => <p key={note} className="mt-2 text-[13px] leading-relaxed text-faint">{note}</p>)}
    </div>
  );
}

export function Inheritance() {
  const entries = useVault((state) => state.entries);
  const [estate, setEstate] = useState<Estate>({ assets: 1_200_000_000, debts: 150_000_000, costs: 25_000_000, jointPercent: 100 });
  const [family, setFamily] = useState<Family>({ deceased: "MAN", spouses: 1, sons: 1, daughters: 1, father: false, mother: true, brothers: 0, sisters: 0 });
  const [reading, setReading] = useState<Reading>("KHI");
  const set = (patch: Partial<Family>) => setFamily((now) => ({ ...now, ...patch }));
  const { net, spouseHalf, short } = netEstate(estate, family.spouses > 0);
  const faraid = useMemo(() => divideFaraid(family, reading), [family, reading]);
  const civil = useMemo(() => divideCivil(family), [family]);
  const nobody = faraid.portions.length + civil.portions.length === 0;
  const rows = ORDER.flatMap((heir): ChartRow[] => {
    const [one, two] = [faraid, civil].map((division) => division.portions.find((portion) => portion.heir === heir));
    if (!one && !two) return [];
    const [a, b] = [one ? toNumber(one.share) : 0, two ? toNumber(two.share) : 0];
    return [{ heir: nameOf(heir, family), faraid: a, civil: b, faraidMoney: Math.floor(net * a), civilMoney: Math.floor(net * b) }];
  });
  const money = entries.filter(isAsset);
  const known = {
    // Insurance pays the person named in the policy. It is no part of the estate.
    assets: money.filter((entry) => entry.category === "BANKING" || entry.category === "PROPERTY" || (entry.category === "LIABILITIES" && isReceivable(entry.content))).reduce((sum, entry) => sum + (entry.content.value ?? 0), 0),
    debts: money.filter((entry) => entry.category === "LIABILITIES" && !isReceivable(entry.content) && entry.content.creditLife !== "YES").reduce((sum, entry) => sum + (entry.content.value ?? 0), 0),
  };
  return (
    <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[360px_minmax(0,1fr)] lg:gap-8">
      <div className="glass space-y-6 rounded-3xl p-5 sm:p-6">
        <section aria-label="The estate" className="space-y-4">
          <div className="flex items-center justify-between gap-3"><h2 className="text-lg font-semibold tracking-[-0.02em]">The estate</h2>{known.assets > 0 ? <Button size="sm" onClick={() => setEstate((now) => ({ ...now, ...known }))}>Use my vault</Button> : null}</div>
          <Money label="Everything owned" value={estate.assets} onChange={(value) => setEstate((now) => ({ ...now, assets: value ?? 0 }))} />
          <Money label="Debts" value={estate.debts} onChange={(value) => setEstate((now) => ({ ...now, debts: value ?? 0 }))} hint="Without loans that credit life insurance pays off." />
          <Money label="Funeral, medical and other costs" value={estate.costs} onChange={(value) => setEstate((now) => ({ ...now, costs: value ?? 0 }))} />
          {family.spouses > 0 ? <SliderField label="Earned together in the marriage" value={estate.jointPercent} onChange={(jointPercent) => setEstate((now) => ({ ...now, jointPercent }))} min={0} max={100} step={5} format={(value) => `${value}%`} /> : null}
        </section>
        <section aria-label="The family" className="border-t pt-5">
          <h2 className="mb-3 text-lg font-semibold tracking-[-0.02em]">The family left behind</h2>
          <Segmented label="Who has died" value={family.deceased} onChange={(deceased) => set({ deceased, spouses: Math.min(family.spouses, deceased === "WOMAN" ? 1 : 4) })} options={[{ value: "MAN", label: "A man" }, { value: "WOMAN", label: "A woman" }] as const} />
          <div className="mt-4 divide-y">
            <Stepper label={family.deceased === "MAN" ? "Wife" : "Husband"} value={family.spouses} max={family.deceased === "MAN" ? 4 : 1} onChange={(spouses) => set({ spouses })} />
            <Stepper label="Sons" value={family.sons} onChange={(sons) => set({ sons })} />
            <Stepper label="Daughters" value={family.daughters} onChange={(daughters) => set({ daughters })} />
            <div className="py-3"><SwitchField label="Father is alive" checked={family.father} onChange={(father) => set({ father })} /></div>
            <div className="py-3"><SwitchField label="Mother is alive" checked={family.mother} onChange={(mother) => set({ mother })} /></div>
            <Stepper label="Brothers" hint="Full siblings" value={family.brothers} onChange={(brothers) => set({ brothers })} />
            <Stepper label="Sisters" hint="Full siblings" value={family.sisters} onChange={(sisters) => set({ sisters })} />
          </div>
        </section>
      </div>

      <div className="space-y-6">
        <section aria-label="Result" className="glass rounded-3xl p-5 sm:p-7">
          <p className="text-sm text-muted">Left to divide</p>
          <p className="mt-1 font-mono text-[30px] leading-tight font-semibold tracking-[-0.03em] tabular-nums sm:text-[38px]" aria-live="polite">{formatRupiah(net)}</p>
          {spouseHalf > 0 ? <p className="mt-2 max-w-[60ch] text-[14.5px] leading-relaxed text-muted">Before that, {formatRupiah(spouseHalf)} goes to the {family.deceased === "MAN" ? "wife" : "husband"} as half of what the couple earned together. It is theirs already, not inherited.</p> : null}
          {short > 0 ? <p className="mt-2 text-[14.5px] leading-relaxed text-coral-ink">The debts and costs are {formatRupiah(short)} higher than what is left. Talk to a notary before anybody accepts the inheritance.</p> : null}
          {nobody ? <p className="mt-8 text-[15px] text-muted">Add at least one member of the family.</p> : (
            <>
              <div className="mt-7 mb-3 flex flex-wrap gap-x-6 gap-y-1.5 text-[13.5px]" aria-hidden="true">{SERIES.map((series) => <span key={series.key} className="flex items-center gap-2"><span className="size-3 rounded-[4px]" style={{ background: series.color }} />{series.name}</span>)}</div>
              <DivisionChart rows={rows} />
            </>
          )}
        </section>
        {nobody ? null : (
          <section aria-label="Details" className="glass rounded-3xl p-5 sm:p-7">
            <div className="max-w-[420px]"><Segmented label="Reading of Islamic law" value={reading} onChange={setReading} options={[{ value: "KHI", label: "KHI (courts)" }, { value: "MAJORITY", label: "Majority of schools" }] as const} /></div>
            <div className="mt-7 grid gap-x-12 gap-y-10 xl:grid-cols-2">
              <Table division={faraid} family={family} net={net} title={SERIES[0].name} color={SERIES[0].color} />
              <Table division={civil} family={family} net={net} title={SERIES[1].name} color={SERIES[1].color} />
            </div>
            <p className="mt-8 border-t pt-5 text-[13px] leading-relaxed text-muted">This is a simulation, not legal advice. It leaves out wills, gifts made in life, grandchildren, grandparents, half siblings, adopted children, heirs of another religion and customary law (adat). Heirs may also agree on another division, once each knows their share (KHI, Article 183). For a real estate, ask a notary or the religious court.</p>
          </section>
        )}
      </div>
    </div>
  );
}
