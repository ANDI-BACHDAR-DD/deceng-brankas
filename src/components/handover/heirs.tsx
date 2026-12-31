"use client";

import { Pencil, UserPlus } from "lucide-react";
import { useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Problem } from "@/components/ui/field";
import { Field } from "@/components/ui/input";
import { Panel } from "@/components/ui/panel";
import { Segmented } from "@/components/ui/segmented";
import { Twice } from "@/components/ui/twice";
import { useAction } from "@/hooks/use-action";
import type { HeirEntry } from "@/lib/vault/types";
import { useVault } from "@/stores/vault";

function HeirForm({ heir, first, onDone }: { heir: HeirEntry | null; first: 2 | 3; onDone: () => void }) {
  const { saveHeir, removeHeir } = useVault();
  const [index, setIndex] = useState<"2" | "3">(String(heir?.shareIndex ?? first) as "2" | "3");
  const { busy, error, run } = useAction();
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const text = (name: string) => String(form.get(name) ?? "").trim();
    if (await run(() => saveHeir({ name: text("name"), relationship: text("relationship"), email: text("email"), phone: text("phone") }, index === "2" ? 2 : 3, heir?.id))) onDone();
  }
  return (
    <form onSubmit={(event) => void submit(event)} className="space-y-4 pt-1">
      <Field label="Name" name="name" defaultValue={heir?.name} required maxLength={120} autoComplete="off" />
      <Field label="Relationship" name="relationship" defaultValue={heir?.relationship} maxLength={60} placeholder="Wife, brother, notary" autoComplete="off" />
      <Field label="WhatsApp number" name="phone" type="tel" defaultValue={heir?.phone} maxLength={30} placeholder="0812 3456 7890" autoComplete="off" />
      <Field label="Email" name="email" type="email" defaultValue={heir?.email} maxLength={200} autoComplete="off" />
      <Segmented label="Role" value={index} onChange={setIndex} options={[{ value: "2", label: "Keeps share 2" }, { value: "3", label: "Knows about share 3" }] as const} />
      <Problem>{error}</Problem>
      <div className="flex gap-2 pt-1">
        <Button type="submit" variant="primary" size="lg" className="flex-1" disabled={busy}>{busy ? "Encrypting…" : "Save"}</Button>
        {heir ? <Twice size="lg" variant="ghost" ask="Remove?" onConfirm={() => void run(() => removeHeir(heir.id)).then((ok) => ok && onDone())}>Remove</Twice> : null}
      </div>
    </form>
  );
}

export function Heirs() {
  const heirs = useVault((state) => state.heirs);
  const [editing, setEditing] = useState<HeirEntry | "new" | null>(null);
  return (
    <section aria-labelledby="heirs-title" className="glass rounded-3xl p-6">
      <div className="flex items-start justify-between gap-4">
        <div><h2 id="heirs-title" className="text-lg font-semibold tracking-[-0.02em]">People you trust</h2><p className="mt-0.5 text-sm text-muted">Names and numbers are encrypted too.</p></div>
        <Button size="sm" onClick={() => setEditing("new")}><UserPlus />Add</Button>
      </div>
      {heirs.length === 0 ? <p className="mt-5 text-[15px] text-muted">Nobody yet. Add the person who will keep share 2.</p> : (
        <ul className="mt-3 divide-y">
          {heirs.map((heir) => (
            <li key={heir.id} className="flex items-center gap-3 py-3">
              <span className="min-w-0 flex-1"><span className="block truncate text-[15px] font-semibold">{heir.name}</span><span className="block truncate text-[13px] text-muted">{[heir.relationship, heir.shareIndex === 2 ? "keeps share 2" : "knows about share 3"].filter(Boolean).join(", ")}</span></span>
              <Button size="icon" variant="ghost" aria-label={`Edit ${heir.name}`} onClick={() => setEditing(heir)}><Pencil /></Button>
            </li>
          ))}
        </ul>
      )}
      <Panel open={editing !== null} onOpenChange={(open) => !open && setEditing(null)} title={editing === "new" ? "Add somebody you trust" : "Edit"} description="Tell them about it in person first.">
        {editing ? <HeirForm key={editing === "new" ? "new" : editing.id} heir={editing === "new" ? null : editing} first={heirs.some((heir) => heir.shareIndex === 2) ? 3 : 2} onDone={() => setEditing(null)} /> : null}
      </Panel>
    </section>
  );
}
