"use client";

import { FileDown, MessageCircle, QrCode } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { CopyButton, Problem } from "@/components/ui/field";
import { Panel } from "@/components/ui/panel";
import { Qr } from "@/components/ui/qr";
import { useAction } from "@/hooks/use-action";
import { shareLink } from "@/lib/address";
import { whatsappNumber } from "@/lib/format";
import { certificatePdf } from "@/lib/pdf/certificate";
import { fileName, saveBlob } from "@/lib/save";
import type { HeirEntry } from "@/lib/vault/types";
import { useVault } from "@/stores/vault";

/** What goes to the keeper of share 2. In Indonesian, because it is read by the family. */
const message = (heir: HeirEntry, owner: string, code: string): string =>
  `Halo ${heir.name.split(" ")[0]}, aku menitipkan satu bagian kunci brankas digital keluarga kita. Bagian ini sendirian tidak bisa membuka apa pun, jadi aman disimpan.\n\nTolong simpan pesan ini di tempat yang mudah kamu temukan, atau cetak.\n\nBagian 2 dari 3:\n${code}\n\nKalau suatu hari terjadi sesuatu padaku, buka tautan ini. Halamannya akan memandu langkah berikutnya:\n${shareLink(code)}\n\n${owner}`;

export function ShareCard({ index, code, keeper, heir }: { index: 1 | 2; code: string; keeper: string; heir?: HeirEntry }) {
  const { record, fingerprint } = useVault();
  const [open, setOpen] = useState(false);
  const { busy, error, run } = useAction();
  const owner = record?.profile.full_name ?? "";
  const phone = heir ? whatsappNumber(heir.phone) : null;
  const save = () => run(async () => saveBlob(await certificatePdf({ index, code, link: shareLink(code), owner, keeper, fingerprint, madeAt: record?.profile.shares_made_at ?? new Date().toISOString() }), fileName(`share-${index}`, `${owner}.pdf`)));
  return (
    <>
      <div className="mt-4 flex flex-wrap gap-2">
        <Button size="sm" disabled={busy} onClick={() => void save()}><FileDown />{busy ? "Making it…" : "Certificate PDF"}</Button>
        <Button size="sm" variant="ghost" onClick={() => setOpen(true)}><QrCode />Show code</Button>
      </div>
      <div className="mt-2 empty:hidden"><Problem>{error}</Problem></div>
      <Panel open={open} onOpenChange={setOpen} title={`Share ${index}`} description={`Kept by ${keeper}`}>
        <Qr text={shareLink(code)} label={`QR code of share ${index}`} className="mx-auto mt-2 max-w-[250px]" />
        <p className="mt-5 rounded-2xl bg-well p-4 text-center font-mono text-[15px] leading-[1.9] tracking-wide [word-spacing:0.35em]">{code.replaceAll("-", " ")}</p>
        <div className="mt-4 flex flex-wrap gap-2">
          <CopyButton text={code}>Copy code</CopyButton>
          {index === 2 && heir ? <CopyButton text={message(heir, owner, code)}>Copy message</CopyButton> : null}
          {index === 2 && heir && phone ? <Button asChild size="sm"><a href={`https://wa.me/${phone}?text=${encodeURIComponent(message(heir, owner, code))}`} target="_blank" rel="noopener noreferrer"><MessageCircle />WhatsApp</a></Button> : null}
        </div>
        <p className="mt-5 text-sm leading-relaxed text-muted">{index === 1 ? "Print this one and put it where your family will look. Don't send it to whoever keeps share 2, because the two together open the vault at once." : "One share alone opens nothing, so it may travel by message. Never send it together with share 1."}</p>
      </Panel>
    </>
  );
}
