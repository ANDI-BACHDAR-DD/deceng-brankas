"use client";

import { FileDown } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Problem } from "@/components/ui/field";
import { Panel } from "@/components/ui/panel";
import { Segmented } from "@/components/ui/segmented";
import { useAction } from "@/hooks/use-action";
import type { Language } from "@/lib/pdf/binder";
import { fileName, saveBlob } from "@/lib/save";
import type { Entry } from "@/lib/vault/types";
import { useVault } from "@/stores/vault";

/** Used by the owner, and by heirs once they have the vault open. */
export function BinderPanel({ open, onOpenChange, entries, owner }: { open: boolean; onOpenChange: (open: boolean) => void; entries?: readonly Entry[]; owner?: string }) {
  const mine = useVault((state) => state.entries);
  const name = useVault((state) => state.record?.profile.full_name);
  const [language, setLanguage] = useState<Language>("id");
  const { busy, error, run } = useAction();
  const who = owner ?? name ?? "";
  const make = () => run(async () => {
    const { binderPdf } = await import("@/lib/pdf/binder");
    saveBlob(await binderPdf(entries ?? mine, who, language), fileName(language === "id" ? "map-keluarga" : "family-binder", `${who}.pdf`));
  });
  return (
    <Panel open={open} onOpenChange={onOpenChange} title="Family binder" description="Everything in this vault as one PDF, made on this device.">
      <ul className="mt-2 space-y-2.5 text-[15px] leading-relaxed text-muted">
        <li>The first page says what to do first, and whom to call.</li>
        <li>Then come your entries, and a checklist of the original papers.</li>
        <li>Letters are only listed. Their words stay in the vault.</li>
      </ul>
      <div className="mt-6"><Segmented label="Language of the headings" value={language} onChange={setLanguage} options={[{ value: "id", label: "Bahasa Indonesia" }, { value: "en", label: "English" }] as const} /></div>
      <p className="mt-6 rounded-2xl bg-well p-4 text-sm leading-relaxed"><strong className="font-semibold">The PDF is not encrypted.</strong> Print it, put it in a fireproof folder, and delete the file.</p>
      <div className="mt-3 empty:hidden"><Problem>{error}</Problem></div>
      <Button variant="primary" size="lg" className="mt-6 w-full" disabled={busy} onClick={() => void make()}><FileDown />{busy ? "Making the PDF…" : "Save PDF"}</Button>
    </Panel>
  );
}
