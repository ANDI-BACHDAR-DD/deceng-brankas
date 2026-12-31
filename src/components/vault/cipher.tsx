import type { ItemRow } from "@/lib/vault/types";

/** The row as the server has it. Nothing here was opened. */
export function Cipher({ row, lines = 3 }: { row: Pick<ItemRow, "iv_b64" | "ciphertext_b64">; lines?: number }) {
  return (
    <span className="mt-2.5 block rounded-xl bg-well p-3 text-left font-mono text-[11px] leading-[1.6] break-all text-sage-ink">
      <span className="block text-muted">iv_b64 <span className="text-sage-ink">{row.iv_b64}</span></span>
      <span className="block text-muted">ciphertext_b64</span>
      <span className="block overflow-hidden" style={{ display: "-webkit-box", WebkitBoxOrient: "vertical", WebkitLineClamp: lines }}>{row.ciphertext_b64}</span>
    </span>
  );
}
