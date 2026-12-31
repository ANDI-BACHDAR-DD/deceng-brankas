import type { Bytes } from "@/lib/crypto/bytes";
import { itemKey, marksOf, newVaultKey, wrapVaultKey } from "@/lib/crypto/vault";
import type { KeyRow } from "./backend";
import { makeShares, sealHeir, sealRow } from "./seal";
import type { Entry, HeirEntry } from "./types";

type Resealed = { id: string; ciphertext_b64: string; iv_b64: string };
export interface ShareEnvelope {
  profile: KeyRow;
  items: Resealed[];
  heirs: Resealed[];
  escrow: string;
}

/** A new vault key with everything locked again under it. Old shares then lead to a key that opens nothing. */
export async function rotateVault(entries: readonly Entry[], heirs: readonly HeirEntry[], passphrase: string): Promise<{ vaultKey: Bytes; key: CryptoKey; envelope: ShareEnvelope; shares: [string, string] }> {
  const vaultKey = newVaultKey();
  const key = await itemKey(vaultKey);
  const [one, two, three] = await makeShares(vaultKey);
  const reseal = async (entry: Entry): Promise<Resealed> => {
    const content = entry.category === "SETTINGS" ? { ...entry.content, shares: [one, two] } : entry.content;
    const { id, ciphertext_b64, iv_b64 } = await sealRow(key, entry.id, entry.category, content);
    return { id, ciphertext_b64, iv_b64 };
  };
  const [items, sealedHeirs, wrapped, marks] = await Promise.all([Promise.all(entries.map(reseal)), Promise.all(heirs.map((heir) => sealHeir(key, heir.id, heir))), wrapVaultKey(vaultKey, passphrase), marksOf(vaultKey)]);
  return { vaultKey, key, envelope: { profile: { ...wrapped, ...marks }, items, heirs: sealedHeirs, escrow: three }, shares: [one, two] };
}
