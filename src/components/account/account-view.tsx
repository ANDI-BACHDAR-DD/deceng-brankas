"use client";

import Link from "next/link";
import { useEffect, useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Passphrase, Problem } from "@/components/ui/field";
import { Field } from "@/components/ui/input";
import { Twice } from "@/components/ui/twice";
import { NewPassphrase } from "@/components/vault/new-passphrase";
import { useAction } from "@/hooks/use-action";
import { cloud, cloudConfigured } from "@/lib/supabase";
import { useAccount } from "@/stores/account";
import { chooseMode, useVault } from "@/stores/vault";
import { AuthForm, explain } from "./auth-form";

const TITLE = "text-xl font-semibold tracking-[-0.02em]";

function NewPassword({ onDone }: { onDone: () => void }) {
  const { busy, error, run } = useAction();
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const password = String(new FormData(event.currentTarget).get("password") ?? "");
    const ok = await run(async () => {
      const answer = await (await cloud()).auth.updateUser({ password });
      if (answer.error) throw new Error(explain(answer.error.message));
    });
    if (ok) onDone();
  }
  return (
    <form onSubmit={(event) => void submit(event)} className="space-y-4">
      <h2 className={TITLE}>Choose a new password</h2>
      <Field label="New password" name="password" type="password" autoComplete="new-password" minLength={8} hint="At least 8 characters. It is for signing in and doesn't change the passphrase of your vault." required />
      <Problem>{error}</Problem>
      <Button type="submit" variant="primary" size="lg" disabled={busy}>Save password</Button>
    </form>
  );
}

function VaultSettings() {
  const { phase, mode, changePassphrase, removeVault } = useVault();
  const [fresh, setFresh] = useState<string | null>(null);
  const [done, setDone] = useState(0);
  const { busy, error, run } = useAction();
  const removal = useAction();
  if (mode !== "personal" || phase !== "open") {
    return <p className="mt-6 border-t pt-6 text-[15px] leading-relaxed text-muted">Open your vault to change its passphrase or to delete it. <Link href="/dashboard" onClick={() => void chooseMode("personal")} className="font-semibold text-gold-ink underline-offset-4 hover:underline">Open my vault</Link></p>;
  }
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const current = String(new FormData(event.currentTarget).get("current") ?? "");
    if (fresh && (await run(() => changePassphrase(current, fresh)))) {
      setDone((count) => count + 1);
      setFresh(null);
    }
  }
  return (
    <div className="mt-6 border-t pt-6">
      <h3 className="font-semibold">Change the passphrase</h3>
      <p className="mt-1 text-sm leading-relaxed text-muted">Your entries and shares stay as they are.</p>
      <form key={done} onSubmit={(event) => void submit(event)} className="mt-4 space-y-4">
        <Passphrase label="Current passphrase" name="current" autoComplete="current-password" required />
        <NewPassphrase onChange={setFresh} />
        <Problem>{error}</Problem>
        {done > 0 && !busy && !error ? <p role="status" className="text-sm font-medium text-sage-ink">Passphrase changed.</p> : null}
        <Button type="submit" variant="primary" disabled={!fresh || busy}>{busy ? "Changing…" : "Change passphrase"}</Button>
      </form>
      <h3 className="mt-8 border-t pt-6 font-semibold">Delete the vault</h3>
      <p className="mt-1 mb-4 text-sm leading-relaxed text-muted">Every entry, letter, heir and share is removed from the server. Nobody can bring them back.</p>
      <Problem>{removal.error}</Problem>
      <Twice ask="Delete everything?" disabled={removal.busy} onConfirm={() => void removal.run(removeVault)}>Delete my vault</Twice>
    </div>
  );
}

function SignedIn() {
  const { email, signOut } = useAccount();
  const lock = useVault((state) => state.lock);
  return (
    <div>
      <p className="text-sm text-muted">Signed in as</p>
      <p className="mt-0.5 text-lg font-semibold break-all">{email}</p>
      <div className="mt-5 flex flex-wrap gap-2">
        <Button asChild variant="primary"><Link href="/dashboard" onClick={() => void chooseMode("personal")}>Go to my vault</Link></Button>
        <Button onClick={() => { lock(); void signOut().then(() => chooseMode("demo")); }}>Sign out</Button>
      </div>
      <VaultSettings />
    </div>
  );
}

export function AccountView() {
  const status = useAccount((state) => state.status);
  const [choosePassword, setChoosePassword] = useState(false);
  useEffect(() => setChoosePassword(new URLSearchParams(location.search).get("view") === "password"), []);
  return (
    <div className="grid grid-cols-1 gap-10 pt-6 lg:grid-cols-[minmax(0,1fr)_440px] lg:gap-16 lg:pt-12">
      <div>
        <h1 className="max-w-[14ch] text-[38px] leading-[1.02] font-bold tracking-[-0.045em] text-balance sm:text-[54px]">{status === "signed-in" ? "Your account" : "A vault of your own"}</h1>
        <p className="mt-5 max-w-[50ch] text-[17px] leading-relaxed text-muted">An account finds your encrypted vault from any device. It can&apos;t open it. For that there is a passphrase, which stays with you.</p>
        <dl className="mt-10 max-w-[560px] divide-y border-y text-[15px]">
          {[
            ["Readable for us", "Your email address, your name, and when you last checked in"],
            ["Not readable", "Entries, letters, medical data, and the names and numbers of the people you trust"],
            ["Never sent", "Your passphrase and the key of your vault"],
          ].map(([name, text]) => <div key={name} className="grid gap-1 py-4 sm:grid-cols-[150px_1fr]"><dt className="font-semibold">{name}</dt><dd className="leading-relaxed text-muted">{text}</dd></div>)}
        </dl>
        <p className="mt-6 max-w-[56ch] text-sm leading-relaxed text-faint">One account works for Deceng PDF, Deceng Media and Deceng Brankas.</p>
      </div>
      <section aria-label="Account" className="glass self-start rounded-3xl p-6 sm:p-7">
        {!cloudConfigured ? (
          <div>
            <h2 className={TITLE}>Accounts aren&apos;t connected yet</h2>
            <p className="mt-2 text-[15px] leading-relaxed text-muted">The demo vault works without one.</p>
            <Button asChild variant="primary" className="mt-5"><Link href="/dashboard">Open the demo vault</Link></Button>
          </div>
        ) : status === "loading" ? <p role="status" className="py-10 text-center text-sm text-muted">One moment…</p>
          : status === "guest" ? <AuthForm />
          : choosePassword ? <NewPassword onDone={() => { setChoosePassword(false); history.replaceState(null, "", "/account"); }} /> : <SignedIn />}
      </section>
    </div>
  );
}
