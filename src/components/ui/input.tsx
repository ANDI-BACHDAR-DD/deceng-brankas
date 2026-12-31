"use client";

import { useId, type ComponentProps } from "react";
import { cn } from "@/lib/utils";

export function Field({ label, hint, className, id, ...props }: ComponentProps<"input"> & { label: string; hint?: string }) {
  const own = useId();
  const name = id ?? own;
  return (
    <div>
      <label htmlFor={name} className="mb-1.5 block text-[13px] font-medium text-muted">{label}</label>
      <input
        id={name}
        aria-describedby={hint ? `${name}-hint` : undefined}
        className={cn(
          // 16px on phones: anything smaller makes iOS zoom into the page.
          "h-12 w-full rounded-xl border border-line-strong bg-well px-3.5 text-base text-ink transition-colors placeholder:text-faint hover:border-faint focus:border-gold focus:outline-2 focus:outline-offset-0 focus:outline-gold/40 sm:text-[15px]",
          className,
        )}
        {...props}
      />
      {hint ? <p id={`${name}-hint`} className="mt-1.5 text-xs leading-relaxed text-faint">{hint}</p> : null}
    </div>
  );
}
