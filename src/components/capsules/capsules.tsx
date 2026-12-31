"use client";

import { Hourglass, LifeBuoy, Pencil, Plus } from "lucide-react";
import { useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Problem } from "@/components/ui/field";
import { Field } from "@/components/ui/input";
import { Segmented } from "@/components/ui/segmented";
import { SwitchField } from "@/components/ui/switch";
import { Twice } from "@/components/ui/twice";
import { useAction } from "@/hooks/use-action";
import { formatDay } from "@/lib/format";
import { isLetter, type Letter, type LetterEntry } from "@/lib/vault/types";
import { Cipher } from "@/components/vault/cipher";
import { useVault } from "@/stores/vault";
import { LetterPaper } from "./letter-paper";

const BLANK: Letter = { title: "", recipient: "", body: "", release: "EMERGENCY", date: "" };
/** Something to push against, for people who sit in front of an empty sheet. */
const STARTS = [
  { label: "A first evening", text: "If you are reading this, start with …\n\nEverything else can wait.\n\n" },
  { label: "A birthday", text: "Today you are …\n\nTwo things I learned late: \n\n" },
  { label: "Something I never said", text: "I never told you this, because …\n\n" },
];
const tomorrow = () => {
  const day = new Date(Date.now() + 86_400_000);
  return `${day.getFullYear()}-${String(day.getMonth() + 1).padStart(2, "0")}-${String(day.getDate()).padStart(2, "0")}`;
};

function Desk({ entry, onDone }: { entry: LetterEntry | null; onDone: () => void }) {
  const { save, remove } = useVault();
  const [letter, setLetter] = useState<Letter>(entry?.content ?? BLANK);
  const { busy, error, run } = useAction();
  const set = (patch: Partial<Letter>) => setLetter((now) => ({ ...now, ...patch }));
  async function submit(event: FormEvent) {
    event.preventDefault();
    if (await run(() => save("CAPSULE", { ...letter, date: letter.release === "DATE" ? letter.date : "" }, entry?.id))) onDone();
  }
  return (
    <form onSubmit={(event) => void submit(event)} className="grid grid-cols-1 items-start gap-5 lg:grid-cols-[minmax(0,1fr)_340px] lg:gap-6">
      <div className="rounded-[6px] bg-[#fbf6ea] px-6 py-8 text-[#2a2314] shadow-glass sm:px-12 sm:py-11">
        <input aria-label="Title" value={letter.title} onChange={(event) => set({ title: event.target.value })} required maxLength={160} placeholder="For Nala, on her 17th birthday" className="w-full bg-transparent font-letter text-[25px] leading-tight font-medium outline-none placeholder:text-[#8c7f63] sm:text-[30px]" />
        <textarea aria-label="Letter" value={letter.body} onChange={(event) => set({ body: event.target.value })} required maxLength={60000} rows={15} placeholder="Write as you talk." className="mt-6 block w-full resize-y bg-transparent font-letter text-[18.5px] leading-[1.65] outline-none placeholder:text-[#8c7f63] sm:text-[20px]" />
        {letter.body === "" ? <div className="mt-2 flex flex-wrap gap-2">{STARTS.map((start) => <button key={start.label} type="button" onClick={() => set({ body: start.text })} className="rounded-full border border-[#2a2314]/25 px-3.5 py-1.5 text-[13px] font-semibold text-[#5c4f35] hover:border-[#2a2314]/60">{start.label}</button>)}</div> : null}
      </div>
      <div className="glass space-y-5 rounded-3xl p-5 sm:p-6">
        <Field label="Who it is for" value={letter.recipient} onChange={(event) => set({ recipient: event.target.value })} required maxLength={120} autoComplete="off" />
        <Segmented label="When it opens" value={letter.release} onChange={(release) => set({ release })} options={[{ value: "EMERGENCY", label: "With the vault" }, { value: "DATE", label: "On a date" }] as const} />
        {letter.release === "DATE" ? <Field label="Date" type="date" value={letter.date} min={tomorrow()} onChange={(event) => set({ date: event.target.value })} required hint="The server keeps the letter from your heirs until this day. For that it needs to know the date, and only the date." /> : <p className="text-[13px] leading-relaxed text-faint">Your heirs can read it as soon as two shares have opened the vault.</p>}
        <Problem>{error}</Problem>
        <div className="flex gap-2"><Button type="submit" variant="primary" size="lg" className="flex-1" disabled={busy}>{busy ? "Encrypting…" : "Seal letter"}</Button><Button size="lg" onClick={onDone}>Cancel</Button></div>
        {entry ? <Twice variant="ghost" size="sm" ask="Delete for good?" onConfirm={() => void run(() => remove(entry.id)).then((ok) => ok && onDone())}>Delete letter</Twice> : null}
      </div>
    </form>
  );
}

export function Capsules() {
  const { entries, record } = useVault();
  const [desk, setDesk] = useState<LetterEntry | "new" | null>(null);
  const [reading, setReading] = useState<LetterEntry | null>(null);
  const [inspect, setInspect] = useState(false);
  const letters = entries.filter(isLetter);
  if (desk) {
    return (
      <div className="space-y-6">
        <h1 className="text-[32px] leading-[1.05] font-bold tracking-[-0.04em] sm:text-[40px]">{desk === "new" ? "Write a letter" : "Edit the letter"}</h1>
        <Desk key={desk === "new" ? "new" : desk.id} entry={desk === "new" ? null : desk} onDone={() => setDesk(null)} />
      </div>
    );
  }
  return (
    <div className="space-y-6 lg:space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-4">
        <div>
          <h1 className="text-[32px] leading-[1.05] font-bold tracking-[-0.04em] sm:text-[40px]">Letters for later</h1>
          <p className="mt-2 max-w-[56ch] text-[15px] leading-relaxed text-muted">For the day your family opens the vault, or for a birthday many years from now.</p>
        </div>
        <Button variant="primary" onClick={() => setDesk("new")}><Plus />Write a letter</Button>
      </div>
      {letters.length === 0 ? (
        <button type="button" onClick={() => setDesk("new")} className="w-full rounded-3xl border border-dashed border-line-strong px-8 py-16 text-center transition-colors hover:border-gold"><span className="font-letter text-2xl">There is a sheet of paper here.</span><span className="mt-2 block text-[15px] text-muted">Three sentences are enough for a first letter.</span></button>
      ) : (
        <>
          <ul className="grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-3">
            {letters.map((entry) => {
              const { title, recipient, body, release, date } = entry.content;
              const row = record?.items.find((one) => one.id === entry.id);
              const dated = release === "DATE" && date;
              return (
                <li key={entry.id} className="flex flex-col">
                  {/* An envelope seen from the back: the flap, and a seal on its tip. */}
                  <button type="button" onClick={() => setReading(entry)} aria-label={`Read “${title}”`} className="group relative aspect-[1.55] w-full overflow-hidden rounded-[10px] bg-[#efe6d0] text-left text-[#2a2314] shadow-[0_10px_24px_-10px_rgb(0_0_0/0.55)] transition-transform duration-200 hover:-translate-y-0.5">
                    <svg viewBox="0 0 310 200" preserveAspectRatio="none" aria-hidden="true" className="absolute inset-0 size-full"><path d="M0 200 118 88h74l118 112Z" fill="#f6efdd" /><path d="M0 0h310L170 106q-15 11-30 0Z" fill="#fbf6ea" stroke="#d8c9a5" strokeWidth="1" /></svg>
                    <span className="absolute top-[53%] left-1/2 grid size-11 -translate-1/2 place-items-center rounded-full bg-[#a8760f] text-[#fff3cf] shadow-[0_2px_6px_rgb(60_40_0/0.4)]">{dated ? <Hourglass className="size-5" strokeWidth={1.75} /> : <LifeBuoy className="size-5" strokeWidth={1.75} />}</span>
                    <span className="absolute inset-x-5 bottom-4 truncate text-center font-letter text-lg">{recipient}</span>
                  </button>
                  <div className="flex items-start justify-between gap-2 px-1 pt-3.5">
                    <div className="min-w-0"><h2 className="truncate text-[15px] font-semibold">{title}</h2><p className="mt-0.5 text-[13px] text-muted">{dated ? `Opens on ${formatDay(`${date}T00:00:00`)}` : "Opens with the vault"}, {body.trim().split(/\s+/).length} words</p></div>
                    <Button size="icon" variant="ghost" aria-label={`Edit “${title}”`} onClick={() => setDesk(entry)}><Pencil /></Button>
                  </div>
                  {inspect && row ? <Cipher row={row} /> : null}
                </li>
              );
            })}
          </ul>
          <div className="max-w-[420px] border-t pt-5"><SwitchField label="Show what the server sees" checked={inspect} onChange={setInspect} /></div>
        </>
      )}
      <LetterPaper letter={reading?.content ?? null} onClose={() => setReading(null)} />
    </div>
  );
}
