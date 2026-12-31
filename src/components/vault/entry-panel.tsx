"use client";

import { Pencil } from "lucide-react";
import { useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { CopyButton, Money, Problem, Select, TextArea } from "@/components/ui/field";
import { Field } from "@/components/ui/input";
import { Panel } from "@/components/ui/panel";
import { Segmented } from "@/components/ui/segmented";
import { Twice } from "@/components/ui/twice";
import { useAction } from "@/hooks/use-action";
import { formatDay, formatRupiah } from "@/lib/format";
import { kindLabel, PILLAR_SPECS } from "@/lib/vault/pillars";
import { EMPTY_ASSET, type Asset, type AssetEntry, type Pillar } from "@/lib/vault/types";
import { useVault } from "@/stores/vault";
import { Cipher } from "./cipher";

export type Draft = { pillar: Pillar; kind?: string; entry?: AssetEntry };

export function AssetDetails({ pillar, asset }: { pillar: Pillar; asset: Asset }) {
  const rows = PILLAR_SPECS[pillar].fields.flatMap(({ key, label }) => {
    if (key === "title") return [];
    if (key === "value") return asset.value === null ? [] : [{ label, text: formatRupiah(asset.value), mono: true }];
    if (key === "creditLife") return asset.creditLife && asset.kind !== "RECEIVABLE" ? [{ label, text: asset.creditLife === "YES" ? "Yes. Claim it before paying another instalment." : "No. The debt has to be paid.", mono: false }] : [];
    return asset[key] ? [{ label, text: asset[key], mono: key === "number" }] : [];
  });
  return (
    <dl className="divide-y">
      {rows.map((row) => (
        <div key={row.label} className="py-3.5">
          <dt className="text-[13px] text-muted">{row.label}</dt>
          <dd className={`mt-1 leading-relaxed whitespace-pre-wrap ${row.mono ? "font-mono text-[14.5px] tabular-nums" : "text-[15px]"}`}>{row.text}</dd>
        </div>
      ))}
    </dl>
  );
}

function Form({ draft, onDone }: { draft: Draft; onDone: () => void }) {
  const { pillar, entry } = draft;
  const spec = PILLAR_SPECS[pillar];
  const [asset, setAsset] = useState<Asset>(entry?.content ?? { ...EMPTY_ASSET, kind: draft.kind ?? spec.kinds[0]!.value });
  const save = useVault((state) => state.save);
  const { busy, error, run } = useAction();
  const set = (patch: Partial<Asset>) => setAsset((now) => ({ ...now, ...patch }));
  async function submit(event: FormEvent) {
    event.preventDefault();
    if (await run(() => save(pillar, { ...asset, title: asset.title.trim() }, entry?.id))) onDone();
  }
  return (
    <form onSubmit={(event) => void submit(event)} className="space-y-4 pt-1">
      <Select label="Type" options={spec.kinds} value={asset.kind} onChange={(event) => set({ kind: event.target.value })} />
      {spec.fields.map(({ key, label, hint, placeholder, long }) => {
        if (key === "value") return <Money key={key} label={label} hint={hint} value={asset.value} onChange={(value) => set({ value })} />;
        if (key === "creditLife") {
          return asset.kind === "RECEIVABLE" ? null : (
            <div key={key}><Segmented label={label} value={asset.creditLife || "UNKNOWN"} onChange={(value) => set({ creditLife: value === "UNKNOWN" ? "" : value })} options={[{ value: "YES", label: "Yes" }, { value: "NO", label: "No" }, { value: "UNKNOWN", label: "Not sure" }] as const} />{hint ? <p className="mt-1.5 text-xs leading-relaxed text-faint">{hint}</p> : null}</div>
          );
        }
        const common = { label, hint, placeholder, value: asset[key], maxLength: long ? 4000 : 200, onChange: (event: { target: { value: string } }) => set({ [key]: event.target.value }) };
        return long ? <TextArea key={key} {...common} /> : <Field key={key} {...common} required={key === "title"} autoComplete="off" />;
      })}
      <Problem>{error}</Problem>
      <div className="sticky bottom-0 -mx-1 flex gap-2 bg-(--glass-thick) px-1 pt-3 pb-1">
        <Button type="submit" variant="primary" size="lg" className="flex-1" disabled={busy}>{busy ? "Encrypting…" : "Save"}</Button>
        <Button size="lg" onClick={onDone}>Cancel</Button>
      </div>
    </form>
  );
}

export function EntryPanel({ draft, onClose, inspect }: { draft: Draft | null; onClose: () => void; inspect: boolean }) {
  const [editing, setEditing] = useState(false);
  const { remove, entries, record } = useVault();
  const { busy, error, run } = useAction();
  const entry = draft?.entry ? (entries.find((one) => one.id === draft.entry!.id) as AssetEntry | undefined) : undefined;
  const row = record?.items.find((one) => one.id === entry?.id);
  const close = () => {
    setEditing(false);
    onClose();
  };
  if (!draft) return <Panel open={false} onOpenChange={close} title="">{null}</Panel>;
  const spec = PILLAR_SPECS[draft.pillar];
  const form = !draft.entry || editing;
  return (
    <Panel open onOpenChange={(open) => !open && close()} className="md:w-[460px]" title={form ? (draft.entry ? "Edit" : `Add ${spec.one}`) : (entry?.content.title ?? "")} description={form ? "Encrypted on this device before it is saved." : entry ? kindLabel(draft.pillar, entry.content.kind) : undefined}>
      {form ? <Form key={draft.entry?.id ?? draft.kind ?? draft.pillar} draft={{ ...draft, entry }} onDone={() => (draft.entry ? setEditing(false) : close())} /> : entry ? (
        <>
          <AssetDetails pillar={draft.pillar} asset={entry.content} />
          {inspect && row ? <Cipher row={row} lines={8} /> : null}
          <p className="mt-4 text-xs text-faint">Last changed on {formatDay(entry.updatedAt)}</p>
          <div className="mt-5 flex flex-wrap gap-2">
            <Button variant="primary" onClick={() => setEditing(true)}><Pencil />Edit</Button>
            {entry.content.number ? <CopyButton text={entry.content.number} className="h-11 rounded-xl px-4 text-sm">Copy number</CopyButton> : null}
            <Twice variant="ghost" ask="Delete for good?" disabled={busy} onConfirm={() => void run(() => remove(entry.id)).then((ok) => ok && close())}>Delete</Twice>
          </div>
          <div className="mt-3 empty:hidden"><Problem>{error}</Problem></div>
        </>
      ) : null}
    </Panel>
  );
}
