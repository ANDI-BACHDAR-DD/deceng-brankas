"use client";

import { FileDown, ImageDown } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Problem, Select } from "@/components/ui/field";
import { Field } from "@/components/ui/input";
import { Segmented } from "@/components/ui/segmented";
import { useAction } from "@/hooks/use-action";
import { BLOOD_TYPES, cardBytes, MAX_BYTES, medicalCard, medicalText, missing } from "@/lib/ice/card";
import { drawWallpaper, drawWalletCard, pageFont, WALLET, walletPdf, WALLPAPER, type Look } from "@/lib/ice/draw";
import { fileName, saveBlob } from "@/lib/save";
import { EMPTY_MEDICAL, type EmergencyContact, type Medical } from "@/lib/vault/types";
import { useVault } from "@/stores/vault";

const toPng = (canvas: HTMLCanvasElement): Promise<Blob> => new Promise((resolve, reject) => canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error("The picture couldn't be made. Close other tabs and try again."))), "image/png"));

export function IceStudio() {
  const { entries, save, record } = useVault();
  const stored = entries.find((entry) => entry.category === "MEDICAL");
  const [medical, setMedical] = useState<Medical>(() => (stored?.content as Medical | undefined) ?? { ...EMPTY_MEDICAL, fullName: record?.profile.full_name ?? "" });
  const [look, setLook] = useState<Look>("obsidian");
  const [kind, setKind] = useState<"card" | "text">("card");
  const [form, setForm] = useState<"phone" | "wallet">("phone");
  const wallpaper = useRef<HTMLCanvasElement>(null);
  const wallet = useRef<HTMLCanvasElement>(null);
  const { busy, error, run } = useAction();
  const lacking = missing(medical);
  const code = kind === "card" ? medicalCard(medical) : medicalText(medical);
  const tooLong = cardBytes(code) > MAX_BYTES;
  const changed = JSON.stringify(stored?.content) !== JSON.stringify(medical);

  useEffect(() => {
    if (tooLong) return;
    let current = true;
    void pageFont().then((family) => {
      const [phone, card] = [wallpaper.current?.getContext("2d"), wallet.current?.getContext("2d")];
      if (!current || !phone || !card) return;
      drawWallpaper(phone, medical, code, look, family);
      drawWalletCard(card, medical, code, look, family);
    });
    return () => {
      current = false;
    };
  }, [medical, code, look, tooLong]);

  const set = (patch: Partial<Medical>) => setMedical((now) => ({ ...now, ...patch }));
  const setContact = (at: 0 | 1, patch: Partial<EmergencyContact>) => {
    const [one, two] = medical.contacts;
    set({ contacts: at === 0 ? [{ ...one, ...patch }, two] : [one, { ...two, ...patch }] });
  };
  const text = (key: "fullName" | "allergies" | "conditions" | "medications" | "insuranceId", label: string, more: { placeholder?: string; hint?: string } = {}) => <Field label={label} value={medical[key]} maxLength={120} autoComplete="off" onChange={(event) => set({ [key]: event.target.value })} {...more} />;
  const ready = lacking.length === 0 && !tooLong;
  return (
    <div className="space-y-6">
      <div className="lg:max-w-[calc(100%-220px)]">
        <h1 className="text-[32px] leading-[1.05] font-bold tracking-[-0.04em] text-balance sm:text-[40px]">A lock screen that speaks for you</h1>
        <p className="mt-2 max-w-[60ch] text-[15px] leading-relaxed text-muted">A paramedic can read it without unlocking your phone, and scan it without internet. Anybody who picks up the phone can read it too, so write down only what helps in an emergency.</p>
      </div>
      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[minmax(0,1fr)_400px] lg:gap-10">
        <div className="glass space-y-7 rounded-3xl p-5 sm:p-7">
          <section aria-label="About you" className="grid gap-4 sm:grid-cols-2">
            <div className="sm:col-span-2">{text("fullName", "Full name")}</div>
            <Select label="Blood type" value={medical.bloodType} onChange={(event) => set({ bloodType: event.target.value })} options={[{ value: "", label: "Not sure" }, ...BLOOD_TYPES.map((type) => ({ value: type, label: type }))]} />
            {text("insuranceId", "BPJS or insurance number")}
            {text("allergies", "Allergies", { placeholder: "Penicillin, peanuts" })}
            {text("conditions", "Medical conditions", { placeholder: "Asthma, diabetes type 1" })}
            <div className="sm:col-span-2">{text("medications", "Medicines you take", { placeholder: "Salbutamol inhaler" })}</div>
          </section>
          {([0, 1] as const).map((at) => (
            <section key={at} aria-label={`Emergency contact ${at + 1}`} className="grid gap-4 border-t pt-6 sm:grid-cols-2">
              <h2 className="text-[17px] font-semibold tracking-[-0.01em] sm:col-span-2">{at === 0 ? "Call first" : "Then call"}</h2>
              <Field label="Name" value={medical.contacts[at].name} maxLength={60} autoComplete="off" onChange={(event) => setContact(at, { name: event.target.value })} />
              <Field label="Relationship" value={medical.contacts[at].relationship} maxLength={30} autoComplete="off" onChange={(event) => setContact(at, { relationship: event.target.value })} />
              <div className="sm:col-span-2"><Field label="Phone number" type="tel" value={medical.contacts[at].phone} maxLength={24} autoComplete="off" onChange={(event) => setContact(at, { phone: event.target.value })} hint={at === 0 ? "With +62, so that it also works on a foreign phone." : undefined} /></div>
            </section>
          ))}
          <div className="flex flex-wrap items-center gap-4 border-t pt-6">
            <Button disabled={busy || !changed} onClick={() => void run(() => save("MEDICAL", medical, stored?.id))}>{busy ? "Encrypting…" : changed ? "Save in the vault" : "Saved in the vault"}</Button>
            <p className="min-w-[200px] flex-1 text-[13px] leading-relaxed text-faint">Encrypted like everything else. The binder prints these contacts on its first page.</p>
          </div>
        </div>

        <div className="lg:sticky lg:top-24">
          <Segmented label="Make a" value={form} onChange={setForm} options={[{ value: "phone", label: "Lock screen" }, { value: "wallet", label: "Wallet card" }] as const} />
          <div className="mt-4 grid grid-cols-2 gap-3">
            <Segmented label="Color" value={look} onChange={setLook} options={[{ value: "obsidian", label: "Dark" }, { value: "ivory", label: "Light" }] as const} />
            <Segmented label="QR code" value={kind} onChange={setKind} options={[{ value: "card", label: "Contact" }, { value: "text", label: "Text" }] as const} />
          </div>
          <div className={form === "phone" ? "relative mx-auto mt-6 w-[252px] rounded-[42px] border border-line-strong bg-black p-[7px] shadow-float" : "hidden"}>
            <canvas ref={wallpaper} width={WALLPAPER.width} height={WALLPAPER.height} role="img" aria-label="Preview of the lock screen" className="block w-full rounded-[35px]" />
            {/* The clock and buttons of a phone, to show that nothing hides behind them. They are not part of the picture. */}
            <div aria-hidden="true" className={`pointer-events-none absolute inset-[7px] text-center ${look === "obsidian" ? "text-white/85" : "text-black/70"}`}>
              <span className="absolute top-[11px] left-1/2 h-[19px] w-[68px] -translate-x-1/2 rounded-full bg-black" />
              <p className="mt-[48px] text-[11px] font-semibold">Thursday, 31 December</p><p className="text-[56px] leading-[1.05] font-semibold tracking-[-0.03em]">09:41</p>
              <span className="absolute bottom-[26px] left-[28px] size-[34px] rounded-full bg-current opacity-20" /><span className="absolute right-[28px] bottom-[26px] size-[34px] rounded-full bg-current opacity-20" />
            </div>
          </div>
          <canvas ref={wallet} width={WALLET.width} height={WALLET.height} role="img" aria-label="Preview of the wallet card" className={form === "wallet" ? "mt-6 block w-full rounded-2xl shadow-float" : "hidden"} />
          <div className="mt-5 empty:hidden">
            {lacking.length > 0 ? <p className="text-sm text-muted">Still missing: {lacking.join(" and ")}.</p> : tooLong ? <Problem>Too much text for a code that a phone can read. Shorten the longest field.</Problem> : null}
            <Problem>{error}</Problem>
          </div>
          <div className="mt-4 flex gap-2">
            {form === "phone"
              ? <Button variant="primary" size="lg" className="flex-1" disabled={!ready || busy} onClick={() => void run(async () => saveBlob(await toPng(wallpaper.current!), fileName("lock-screen", `${medical.fullName}.png`)))}><ImageDown />Save wallpaper</Button>
              : <><Button variant="primary" size="lg" className="flex-1" disabled={!ready || busy} onClick={() => void run(async () => saveBlob(await walletPdf(wallet.current!, medical.fullName), fileName("wallet-card", `${medical.fullName}.pdf`)))}><FileDown />PDF to print</Button><Button size="lg" disabled={!ready || busy} onClick={() => void run(async () => saveBlob(await toPng(wallet.current!), fileName("wallet-card", `${medical.fullName}.png`)))}>PNG</Button></>}
          </div>
          <p className="mt-3 text-[13px] leading-relaxed text-faint">{form === "phone" ? "1170 × 2532 pixels. After setting it, scan it once with another phone." : "The size of a bank card, twice on one sheet."}</p>
        </div>
      </div>
    </div>
  );
}
