"use client";

import { ArrowUpRight, RefreshCw } from "lucide-react";
import Link from "next/link";
import { useState, type FormEvent, type ReactNode } from "react";
import { Seal } from "@/components/brand/seal";
import { Button } from "@/components/ui/button";
import { Passphrase, Problem } from "@/components/ui/field";
import { Panel } from "@/components/ui/panel";
import { useAction } from "@/hooks/use-action";
import { useNow } from "@/hooks/use-now";
import { formatDay } from "@/lib/format";
import { DEMO_PASSPHRASE } from "@/lib/demo/content";
import { beatAt } from "@/lib/vault/heartbeat";
import type { Settings } from "@/lib/vault/types";
import { useVault } from "@/stores/vault";
import { Heartbeat } from "./heartbeat";
import { Heirs } from "./heirs";
import { ShareCard } from "./share-card";

function Piece({ index, title, text, children }: { index: 1 | 2 | 3; title: string; text: string; children?: ReactNode }) {
  return (
    <li className="flex gap-4 py-5 first:pt-0 last:pb-0 sm:gap-5">
      <Seal lit={[index === 1, index === 2, index === 3]} open={false} label={`Share ${index}`} className="size-14 shrink-0 sm:size-16" />
      <div className="min-w-0 flex-1"><h3 className="text-[16px] font-semibold tracking-[-0.01em]">{title}</h3><p className="mt-1 text-[14.5px] leading-relaxed text-muted">{text}</p>{children}</div>
    </li>
  );
}

function Replace({ released }: { released: boolean }) {
  const { makeShares, mode } = useVault();
  const [open, setOpen] = useState(false);
  const { busy, error, run } = useAction();
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const words = String(new FormData(event.currentTarget).get("passphrase") ?? "");
    if (await run(() => makeShares(words))) setOpen(false);
  }
  return (
    <>
      <Button size={released ? "md" : "sm"} variant={released ? "primary" : "ghost"} onClick={() => setOpen(true)}><RefreshCw />Replace all shares</Button>
      <Panel open={open} onOpenChange={setOpen} title="Replace all shares" description="The vault gets a new key, and everything in it is encrypted again.">
        <p className="mt-2 text-[15px] leading-relaxed text-muted">The old shares then open nothing, wherever they are. Print the new certificate, give share 2 out again, and shred the old sheets.</p>
        <form onSubmit={(event) => void submit(event)} className="mt-5 space-y-4">
          <Passphrase label="Your passphrase" name="passphrase" autoComplete="current-password" defaultValue={mode === "demo" ? DEMO_PASSPHRASE : ""} required />
          <Problem>{error}</Problem>
          <Button type="submit" variant="primary" size="lg" className="w-full" disabled={busy}>{busy ? "Encrypting everything again…" : "Replace all shares"}</Button>
        </form>
      </Panel>
    </>
  );
}

export function Handover() {
  const { record, heirs, entries, fingerprint, makeShares, mode } = useVault();
  const { busy, error, run } = useAction();
  const now = useNow();
  if (!record) return null;
  const made = record.profile.shares_made_at;
  const released = record.profile.share_released_at;
  const fired = beatAt(record.heartbeat, now).status === "TRIGGERED";
  const codes = (entries.find((entry) => entry.category === "SETTINGS")?.content as Settings | undefined)?.shares ?? [];
  const keeper = heirs.find((heir) => heir.shareIndex === 2);
  const informed = heirs.filter((heir) => heir.shareIndex === 3).map((heir) => heir.name.split(" ")[0]).join(" and ");
  return (
    <div className="space-y-5 lg:space-y-6">
      <div className="lg:max-w-[calc(100%-220px)]">
        <h1 className="text-[32px] leading-[1.05] font-bold tracking-[-0.04em] text-balance sm:text-[40px]">Any two of three open the vault</h1>
        <p className="mt-2 max-w-[62ch] text-[15px] leading-relaxed text-muted">One share alone says nothing about the key. So you can give one away, lose one, and let the server hold one.</p>
      </div>
      {released ? (
        <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-coral/50 bg-coral/10 px-5 py-4">
          <p className="max-w-[60ch] text-[15px] leading-relaxed">Share 3 was picked up on {formatDay(released)}. {record.heartbeat.status === "TRIGGERED" ? "If you are well, check in and then replace all shares." : "Whoever has it needs only one more share. Replace all of them now."}</p>
          <Replace released />
        </div>
      ) : null}
      <div className="grid grid-cols-1 items-start gap-5 min-[1180px]:grid-cols-[minmax(0,1fr)_minmax(0,1.12fr)] lg:gap-6">
        <div className="space-y-5 lg:space-y-6">
          <section aria-label="Shares" className="glass rounded-3xl p-6">
            {made && codes.length === 2 ? (
              <>
                <ul className="divide-y">
                  <Piece index={1} title="Share 1 is yours" text="On paper, in a safe or a fireproof folder at home."><ShareCard index={1} code={codes[0]!} keeper={record.profile.full_name ?? "the owner"} /></Piece>
                  <Piece index={2} title={keeper ? `Share 2 is with ${keeper.name}` : "Share 2 is for somebody you trust"} text={keeper ? "Safe to send, because it opens nothing alone." : "Add that person below, and the message is written for you."}><ShareCard index={2} code={codes[1]!} keeper={keeper?.name ?? "somebody the owner trusts"} heir={keeper} /></Piece>
                  <Piece index={3} title={fired ? "Share 3 is out" : "Share 3 waits on the server"} text={fired ? "Your heirs can fetch it on the page for heirs. Checking in closes that door again." : `Locked away until you miss your check-ins. ${informed ? `${informed} should know about it.` : "Then it goes to whoever holds another share."}`} />
                </ul>
                <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t pt-4 text-[13px] text-muted">
                  <span>Fingerprint <span className="ml-1 font-mono text-ink">{fingerprint}</span></span>
                  {released ? null : <Replace released={false} />}
                </div>
              </>
            ) : (
              <div className="text-center">
                <Seal lit={[false, false, false]} open={false} label="No shares yet" className="mx-auto w-32" />
                <h2 className="mt-5 text-xl font-semibold tracking-[-0.02em]">Split the key into three</h2>
                <p className="mx-auto mt-2 max-w-[42ch] text-[15px] leading-relaxed text-muted">It happens on this device. Two shares stay with you to give away, the third goes into escrow.</p>
                <div className="mt-3"><Problem>{error}</Problem></div>
                <Button variant="primary" size="lg" className="mt-5" disabled={busy} onClick={() => void run(() => makeShares(""))}>{busy ? "Splitting…" : "Make three shares"}</Button>
              </div>
            )}
          </section>
          <Heirs />
        </div>
        <div className="space-y-5 lg:space-y-6">
          <Heartbeat />
          <Link href="/emergency-unlock" target={mode === "demo" ? "_blank" : undefined} className="group flex items-center justify-between gap-4 rounded-2xl border bg-raised/60 px-5 py-4 transition-colors hover:border-line-strong">
            <span><span className="block text-[15px] font-semibold">See what your heirs will see</span><span className="mt-0.5 block text-sm text-muted">The page where two shares become the key again</span></span>
            <ArrowUpRight className="size-5 shrink-0 text-faint" aria-hidden="true" />
          </Link>
        </div>
      </div>
    </div>
  );
}
