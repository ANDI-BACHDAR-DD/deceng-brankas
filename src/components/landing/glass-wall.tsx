"use client";

import { useEffect, useRef, useState } from "react";

/** What somebody types, and what the server would get for it, at the same moment. */
export function GlassWall() {
  const [text, setText] = useState("House certificate: bedroom wardrobe, top drawer, blue folder");
  const [sealed, setSealed] = useState("");
  const key = useRef<Promise<CryptoKey> | null>(null);
  useEffect(() => {
    let current = true;
    void import("@/lib/crypto/vault").then(async (vault) => {
      key.current ??= vault.itemKey(vault.newVaultKey());
      const answer = await vault.sealItem(await key.current, "wall", "PROPERTY", text);
      if (current) setSealed(answer.ciphertext_b64);
    }).catch(() => undefined);
    return () => {
      current = false;
    };
  }, [text]);
  return (
    <div className="grid overflow-hidden rounded-3xl border md:grid-cols-2">
      <label className="block bg-raised p-6 sm:p-8">
        <span className="text-[15px] font-semibold">You write</span>
        <textarea value={text} maxLength={220} rows={4} spellCheck={false} onChange={(event) => setText(event.target.value)} className="mt-3 block w-full resize-none rounded-lg bg-transparent text-[19px] leading-relaxed outline-none focus-visible:outline-2 focus-visible:outline-offset-8 focus-visible:outline-gold-ink sm:text-[21px]" />
      </label>
      <div className="border-t bg-well p-6 sm:p-8 md:border-t-0 md:border-l">
        <p className="text-[15px] font-semibold">The server gets</p>
        <p className="mt-3 h-[132px] overflow-hidden font-mono text-[14px] leading-[1.75] break-all text-sage-ink" aria-label="Ciphertext">{sealed}</p>
      </div>
    </div>
  );
}
