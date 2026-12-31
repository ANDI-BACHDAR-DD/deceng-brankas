"use client";

import { Check, Copy, Eye, EyeOff } from "lucide-react";
import { useId, useState, type ComponentProps, type ReactNode } from "react";
import { formatRupiah, parseRupiah } from "@/lib/format";
import { cn } from "@/lib/utils";
import { Button } from "./button";
import { Field } from "./input";

const BOX = "w-full rounded-xl border border-line-strong bg-well px-3.5 text-base text-ink transition-colors placeholder:text-faint hover:border-faint focus:border-gold focus:outline-2 focus:outline-offset-0 focus:outline-gold/40 sm:text-[15px]";

export function TextArea({ label, hint, className, ...props }: ComponentProps<"textarea"> & { label: string; hint?: string }) {
  const id = useId();
  return (
    <div>
      <label htmlFor={id} className="mb-1.5 block text-[13px] font-medium text-muted">{label}</label>
      <textarea id={id} rows={3} aria-describedby={hint ? `${id}-hint` : undefined} className={cn(BOX, "block resize-y py-3 leading-relaxed", className)} {...props} />
      {hint ? <p id={`${id}-hint`} className="mt-1.5 text-xs leading-relaxed text-faint">{hint}</p> : null}
    </div>
  );
}

export function Select({ label, options, className, ...props }: ComponentProps<"select"> & { label: string; options: readonly { value: string; label: string }[] }) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-[13px] font-medium text-muted">{label}</span>
      <select className={cn(BOX, "h-12 appearance-none bg-raised pr-9", className)} style={{ backgroundImage: "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' fill='none' stroke='%238f8a7d' stroke-width='2' stroke-linecap='round' viewBox='0 0 24 24'%3E%3Cpath d='m7 10 5 5 5-5'/%3E%3C/svg%3E\")", backgroundPosition: "right 10px center", backgroundSize: "20px", backgroundRepeat: "no-repeat" }} {...props}>
        {options.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
      </select>
    </label>
  );
}

/** Rupiah, with the dots in place while somebody types. */
export function Money({ label, hint, value, onChange, ...props }: { label: string; hint?: string; value: number | null; onChange: (value: number | null) => void } & Omit<ComponentProps<"input">, "value" | "onChange">) {
  return <Field label={label} hint={hint} inputMode="numeric" autoComplete="off" placeholder="Rp 0" className="font-mono tabular-nums" value={value === null ? "" : formatRupiah(value)} onChange={(event) => onChange(parseRupiah(event.target.value))} {...props} />;
}

export function Passphrase({ label, hint, ...props }: ComponentProps<"input"> & { label: string; hint?: string }) {
  const [shown, setShown] = useState(false);
  const id = useId();
  return (
    <div>
      <label htmlFor={id} className="mb-1.5 block text-[13px] font-medium text-muted">{label}</label>
      <div className="relative">
        <input id={id} type={shown ? "text" : "password"} spellCheck={false} autoCapitalize="none" autoCorrect="off" aria-describedby={hint ? `${id}-hint` : undefined} className={cn(BOX, "h-12 pr-12")} {...props} />
        <button type="button" aria-pressed={shown} aria-label={shown ? "Hide the passphrase" : "Show the passphrase"} onClick={() => setShown(!shown)} className="absolute inset-y-0 right-0 grid w-12 place-items-center rounded-r-xl text-muted hover:text-ink">{shown ? <EyeOff className="size-[18px]" /> : <Eye className="size-[18px]" />}</button>
      </div>
      {hint ? <p id={`${id}-hint`} className="mt-1.5 text-xs leading-relaxed text-faint">{hint}</p> : null}
    </div>
  );
}

export function CopyButton({ text, children = "Copy", className }: { text: string; children?: ReactNode; className?: string }) {
  const [state, setState] = useState<"idle" | "copied" | "failed">("idle");
  async function copy() {
    const next = await navigator.clipboard.writeText(text).then(() => "copied" as const, () => "failed" as const);
    setState(next);
    setTimeout(() => setState("idle"), 2200);
  }
  return <Button size="sm" className={className} onClick={() => void copy()} aria-live="polite">{state === "copied" ? <><Check className="text-sage-ink" />Copied</> : state === "failed" ? "Copying is blocked here" : <><Copy />{children}</>}</Button>;
}

export function Problem({ children }: { children: ReactNode }) {
  return children ? <p role="alert" className="text-sm leading-relaxed font-medium text-coral-ink">{children}</p> : null;
}

/** A small number that people change by one. */
export function Stepper({ label, hint, value, onChange, min = 0, max = 12 }: { label: string; hint?: string; value: number; onChange: (value: number) => void; min?: number; max?: number }) {
  const button = "grid size-10 place-items-center rounded-lg text-xl leading-none text-muted transition-colors hover:bg-raised-2 hover:text-ink disabled:opacity-35 disabled:hover:bg-transparent";
  return (
    <div role="group" aria-label={label} className="flex items-center justify-between gap-3 py-1.5">
      <span className="text-[14px]">{label}{hint ? <span className="block text-xs text-faint">{hint}</span> : null}</span>
      <span className="flex shrink-0 items-center rounded-xl border bg-well">
        <button type="button" className={button} aria-label={`Fewer: ${label}`} disabled={value <= min} onClick={() => onChange(value - 1)}>−</button>
        <output className="w-7 text-center font-mono text-[15px] tabular-nums">{value}</output>
        <button type="button" className={button} aria-label={`More: ${label}`} disabled={value >= max} onClick={() => onChange(value + 1)}>+</button>
      </span>
    </div>
  );
}
