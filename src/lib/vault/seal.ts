import { type Bytes } from "@/lib/crypto/bytes";
import { combineShares, splitSecret } from "@/lib/crypto/shamir";
import { decodeShare, encodeShare, type ShareCode } from "@/lib/crypto/share-code";
import { openItem, sealItem, locatorOf } from "@/lib/crypto/vault";
import { EMPTY_ASSET, EMPTY_MEDICAL, EMPTY_SETTINGS, isPillar, type Category, type Contents, type Entry, type Heir, type HeirEntry, type HeirRow, type ItemRow } from "./types";

const record = (value: unknown): Record<string, unknown> => (typeof value === "object" && value !== null ? (value as Record<string, unknown>) : {});

/** Entries written by an older version of the app may lack a field. They open all the same. */
function complete(category: Category, value: unknown): Entry["content"] {
  const known = record(value);
  if (isPillar(category)) return { ...EMPTY_ASSET, ...known };
  if (category === "MEDICAL") return { ...EMPTY_MEDICAL, ...known };
  if (category === "SETTINGS") return { ...EMPTY_SETTINGS, ...known };
  return { title: "", recipient: "", body: "", release: "EMERGENCY", date: "", ...known };
}

export async function openRow(key: CryptoKey, row: ItemRow): Promise<Entry> {
  const content = complete(row.category, await openItem(key, row.id, row.category, row));
  return { id: row.id, category: row.category, content, createdAt: row.created_at, updatedAt: row.updated_at } as Entry;
}
export async function sealRow<C extends Category>(key: CryptoKey, id: string, category: C, content: Contents[C]): Promise<Pick<ItemRow, "id" | "category" | "ciphertext_b64" | "iv_b64" | "unlock_date">> {
  const letter = category === "CAPSULE" ? (content as Contents["CAPSULE"]) : null;
  // Midnight where the owner is. The server needs this one date in readable form, to keep the letter back until then.
  const unlock = letter?.release === "DATE" && letter.date ? new Date(`${letter.date}T00:00:00`).toISOString() : null;
  return { id, category, ...(await sealItem(key, id, category, content)), unlock_date: unlock };
}

export async function openHeir(key: CryptoKey, row: HeirRow): Promise<HeirEntry> {
  const heir = record(await openItem(key, row.id, "HEIR", row));
  const text = (name: string) => (typeof heir[name] === "string" ? heir[name] : "");
  return { id: row.id, shareIndex: row.share_index, name: text("name"), relationship: text("relationship"), email: text("email"), phone: text("phone") };
}
export const sealHeir = async (key: CryptoKey, id: string, heir: Heir) => ({ id, ...(await sealItem(key, id, "HEIR", { name: heir.name, relationship: heir.relationship, email: heir.email, phone: heir.phone })) });

/** The three codes of a vault key: the owner's, the heir's, and the one for escrow. */
export async function makeShares(vaultKey: Bytes): Promise<[string, string, string]> {
  const locator = await locatorOf(vaultKey);
  const codes = splitSecret(vaultKey).map((share) => encodeShare({ ...share, locator }));
  return [codes[0]!, codes[1]!, codes[2]!];
}

export type Joined = { ok: true; vaultKey: Bytes; locator: Bytes } | { ok: false; problem: string };
/** Two codes back into the vault key. Everything that can be known to be wrong is said before the server is asked. */
export async function joinShares(first: string, second: string): Promise<Joined> {
  const shares: ShareCode[] = [];
  for (const [at, text] of [first, second].entries()) {
    const decoded = decodeShare(text);
    if (!decoded.ok) return { ok: false, problem: `${at === 0 ? "First" : "Second"} share: ${decoded.problem}` };
    shares.push(decoded.share);
  }
  const [a, b] = shares as [ShareCode, ShareCode];
  if (a.index === b.index) return { ok: false, problem: `Both are share ${a.index}. You need two different ones.` };
  const same = a.locator.every((byte, at) => byte === b.locator[at]);
  if (!same) return { ok: false, problem: "These shares belong to different vaults, or one of them was replaced by a newer one. Look for the date on the certificate." };
  const vaultKey = combineShares([a, b]);
  const locator = await locatorOf(vaultKey);
  if (!locator.every((byte, at) => byte === a.locator[at])) return { ok: false, problem: "These two shares don't fit together. One of them comes from an older set." };
  return { ok: true, vaultKey, locator };
}
