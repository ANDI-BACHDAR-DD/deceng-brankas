"use client";

import { AnimatePresence, motion } from "framer-motion";
import { Check, QrCode } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { Seal } from "@/components/brand/seal";
import { Button } from "@/components/ui/button";
import { Problem, TextArea } from "@/components/ui/field";
import { useAction } from "@/hooks/use-action";
import { toHex } from "@/lib/crypto/bytes";
import { decodeLocator, decodeShare, groupCode, type ShareCode } from "@/lib/crypto/share-code";
import { itemKey, verifierOf } from "@/lib/crypto/vault";
import { demoDesk, watchDemo } from "@/lib/demo/store";
import { formatDay } from "@/lib/format";
import type { EmergencyDesk, EmergencyStatus } from "@/lib/vault/backend";
import { cloudDesk } from "@/lib/vault/cloud-backend";
import { joinShares, openRow } from "@/lib/vault/seal";
import type { ItemRow } from "@/lib/vault/types";
import { OpenedVault, type Opened } from "./opened-vault";
import { Scanner } from "./scanner";

interface Found {
  locator: string;
  desk: EmergencyDesk;
  status: EmergencyStatus;
}
/** The demo lives in this browser, so it is asked first. Everything else is a question for the database. */
async function find(locator: string): Promise<Found | null> {
  const demo = await demoDesk.status(locator);
  if (demo) return { locator, desk: demoDesk, status: demo };
  const status = await cloudDesk.status(locator);
  return status ? { locator, desk: cloudDesk, status } : null;
}

const readShare = (text: string): ShareCode | null => {
  const decoded = decodeShare(text);
  return decoded.ok ? decoded.share : null;
};
const WHO: Record<number, string> = { 1: "Share 1, from the owner's certificate", 2: "Share 2, from the person the owner trusts", 3: "Share 3, released by the switch" };

function Slot({ at, text, onChange, onScan }: { at: 0 | 1; text: string; onChange: (text: string) => void; onScan: () => void }) {
  const decoded = text.trim() ? decodeShare(text) : null;
  return (
    <div className="glass rounded-3xl p-5 sm:p-6">
      <div className="mb-3 flex min-h-9 items-center justify-between gap-3">
        <p className="flex items-center gap-2 text-[15px] font-semibold">{decoded?.ok ? <><Check className="size-[18px] text-sage-ink" />{WHO[decoded.share.index]}</> : at === 0 ? "One share" : "A second share"}</p>
        {decoded?.ok ? <button type="button" className="text-[13px] font-semibold text-muted hover:text-ink" onClick={() => onChange("")}>Clear</button> : <Button size="sm" onClick={onScan}><QrCode />Scan</Button>}
      </div>
      {decoded?.ok ? <p className="rounded-xl bg-well p-3.5 font-mono text-[13px] leading-[1.8] break-words text-muted">{groupCode(text.slice(text.lastIndexOf("#") + 1)).replaceAll("-", " ")}</p> : (
        <TextArea label="Paste or type the code" rows={4} spellCheck={false} autoCapitalize="characters" autoCorrect="off" className="font-mono text-base sm:text-[14px]" value={text} onChange={(event) => onChange(event.target.value)} hint={decoded && !decoded.ok ? decoded.problem : "19 groups of four characters. Spaces and dashes don't matter."} />
      )}
    </div>
  );
}

/** Where a family arrives. One share finds the vault, two open it. */
export function Portal({ token }: { token?: string }) {
  const [texts, setTexts] = useState<[string, string]>(["", ""]);
  const [scanning, setScanning] = useState<0 | 1 | null>(null);
  const [found, setFound] = useState<Found | "none" | "offline" | null>(null);
  const [opened, setOpened] = useState<Opened | null>(null);
  const [turning, setTurning] = useState(false);
  const { busy, error, setError, run } = useAction();
  const shares = [readShare(texts[0]), readShare(texts[1])] as const;
  const first = shares[0] ?? shares[1];
  const fromLink = token ? decodeLocator(token) : null;
  const locator = first ? toHex(first.locator) : fromLink ? toHex(fromLink) : null;

  const put = useCallback((at: 0 | 1, text: string) => {
    setError(null);
    setTexts((now) => (at === 0 ? [text, now[1]] : [now[0], text]));
  }, [setError]);

  // A certificate that was scanned with the phone camera arrives with its share behind the #. It is taken out of the address at once.
  useEffect(() => {
    const take = () => {
      const code = location.hash.slice(1);
      if (!code || code === "content") return;
      history.replaceState(null, "", location.pathname);
      setTexts((now) => (readShare(now[0]) ? [now[0], code] : [code, now[1]]));
    };
    take();
    window.addEventListener("hashchange", take);
    return () => window.removeEventListener("hashchange", take);
  }, []);

  const lookUp = useRef<() => void>(() => undefined);
  useEffect(() => {
    if (!locator) return setFound(null);
    let current = true;
    const look = () => void find(locator).then((answer) => current && setFound(answer ?? "none"), () => current && setFound("offline"));
    lookUp.current = look;
    look();
    const stop = watchDemo(look);
    return () => {
      current = false;
      stop();
    };
  }, [locator]);

  const vault = found && typeof found === "object" ? found : null;
  // Once the switch has fired, the second share comes by itself.
  const released = vault?.status.share ?? null;
  const releasedShare = released ? readShare(released) : null;
  const other = first && releasedShare && !shares.some((share) => share?.index === releasedShare.index);
  const empty = shares[0] ? 1 : 0;
  useEffect(() => {
    if (released && other && !texts[empty].trim()) put(empty, released);
  }, [released, other, empty, texts, put]);

  async function open() {
    await run(async () => {
      const joined = await joinShares(texts[0], texts[1]);
      if (!joined.ok) throw new Error(joined.problem);
      const place = vault ?? (await find(toHex(joined.locator)));
      if (!place) throw new Error("No vault belongs to these shares. The owner may have replaced them with newer ones.");
      const answer = await place.desk.vault(toHex(joined.locator), toHex(await verifierOf(joined.vaultKey)));
      if (!answer) throw new Error("The key fits together, but the vault it belongs to has been removed or replaced.");
      const key = await itemKey(joined.vaultKey);
      const rows = answer.items.filter((item): item is ItemRow => item.ciphertext_b64 !== null && item.iv_b64 !== null);
      const entries = await Promise.all(rows.map((row) => openRow(key, row)));
      joined.vaultKey.fill(0);
      setTurning(true);
      setTimeout(() => {
        window.scrollTo({ top: 0 });
        setOpened({ owner: answer.full_name ?? "", entries, sealed: answer.items.filter((item) => item.ciphertext_b64 === null).map((item) => ({ id: item.id, unlockDate: item.unlock_date ?? "" })) });
      }, 750);
    });
  }

  if (opened) return <OpenedVault opened={opened} />;
  const lit: [boolean, boolean, boolean] = [1, 2, 3].map((index) => shares.some((share) => share?.index === index)) as [boolean, boolean, boolean];
  const both = shares[0] !== null && shares[1] !== null;
  const owner = vault?.status.full_name;
  const title = turning ? "The shares fit" : both ? "Both shares are here" : owner ? `This share opens ${owner}'s vault` : "Two shares open the vault";
  const text = turning ? "Opening the vault." : both ? (released ? "The owner has not checked in for a long time, so share 3 was released to you." : "The key is put together on this device. It is not sent anywhere.")
    : found === "none" ? "No vault belongs to this share any more. Look for a newer certificate."
    : found === "offline" ? "The share is right, but the server can't be reached. Check your connection."
    : vault ? (vault.status.status === "TRIGGERED" ? "The switch has fired, and share 3 is waiting. Add the share you have." : `You need one more. Look for ${first?.index === 2 ? "the owner's certificate, share 1, in a safe or a folder at home" : first?.index === 1 ? "share 2, which somebody the owner trusts keeps" : "the owner's certificate, or for the person who keeps share 2"}. Share 3 is released on ${formatDay(vault.status.release_at)}, unless the owner checks in before.`)
    : token && !fromLink ? "This link is incomplete. Enter your share below." : "Start with the one you have: a certificate, a message, or a QR code. This page then tells you what else you need.";

  return (
    <div className="mx-auto grid grid-cols-1 max-w-[1080px] items-start gap-x-16 gap-y-8 pt-4 pb-10 lg:grid-cols-[400px_1fr] lg:pt-14">
      <div className="text-center lg:sticky lg:top-24 lg:text-left">
        <Seal lit={lit} open={turning} label={`${lit.filter(Boolean).length} of 2 shares are here`} className="mx-auto w-44 sm:w-56 lg:mx-0 lg:w-72" />
        <h1 className="mt-7 text-[30px] leading-[1.08] font-bold tracking-[-0.04em] text-balance sm:text-[38px]" aria-live="polite">{title}</h1>
        <p className="mx-auto mt-3 max-w-[44ch] leading-relaxed text-muted lg:mx-0" aria-live="polite">{text}</p>
        {found === "offline" ? <Button className="mt-4" onClick={() => lookUp.current()}>Try again</Button> : null}
      </div>
      <div className="space-y-4">
        <AnimatePresence initial={false}>
          {([0, 1] as const).map((at) => <motion.div key={at} layout="position"><Slot at={at} text={texts[at]} onChange={(value) => put(at, value)} onScan={() => setScanning(at)} /></motion.div>)}
        </AnimatePresence>
        <Problem>{error}</Problem>
        <Button variant="primary" size="lg" className="w-full" disabled={!both || busy || turning} onClick={() => void open()}>{busy ? "Opening…" : "Open the vault"}</Button>
        <p className="pt-2 text-sm leading-relaxed text-muted">Mencari versi bahasa Indonesia? Masukkan dua dari tiga bagian kunci di atas: dari lembar sertifikat, dari pesan yang dikirim pemilik brankas, atau dengan memindai kode QR-nya. Setelah terbuka, seluruh isi brankas bisa disimpan sebagai PDF berbahasa Indonesia.</p>
      </div>
      <Scanner open={scanning !== null} onOpenChange={(open) => !open && setScanning(null)} onFound={(found) => { if (scanning !== null) put(scanning, found); setScanning(null); }} />
    </div>
  );
}
