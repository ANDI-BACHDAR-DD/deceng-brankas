import { type Bytes, fromBase64, fromUtf8, random, sha256, toBase64, toHex, utf8 } from "./bytes";

/**
 * How a vault is locked:
 *
 *   passphrase --PBKDF2-SHA256, 600,000 rounds--> wrapping key --AES-256-GCM--> vault key (32 random bytes)
 *   vault key  --AES-256-GCM--> every item       --Shamir 2 of 3--> three shares
 *   vault key  --HKDF--> verifier, locator       (one-way: they say nothing about the key)
 *
 * The passphrase locks the vault key, not the items. It can therefore change without touching the items or the shares, and two shares
 * open a vault whose passphrase nobody remembers.
 */
export const KDF_ITERATIONS = 600_000;
const KEY_BYTES = 32;
const IV_BYTES = 12;
const WRAP_LABEL = "deceng-brankas/v1/vault-key";

export interface Sealed {
  ciphertext_b64: string;
  iv_b64: string;
}
export interface WrappedKey {
  kdf_salt_b64: string;
  kdf_iterations: number;
  wrapped_key_b64: string;
  wrapped_key_iv_b64: string;
}
export interface KeyMarks {
  /** SHA-256 of the verifier. The server compares it before it hands ciphertext to an heir. */
  key_verifier_hash: string;
  /** SHA-256 of the locator, which is part of every share and finds the vault it belongs to. */
  locator_hash: string;
}

/** The words don't open this vault, or the data was changed on the way. AES-GCM can't tell the two apart, and neither can we. */
export class WrongKeyError extends Error {
  constructor() {
    super("This key doesn't open the vault.");
    this.name = "WrongKeyError";
  }
}

async function encrypt(key: CryptoKey, plain: Bytes, label: string): Promise<Sealed> {
  const iv = random(IV_BYTES);
  const sealed = await crypto.subtle.encrypt({ name: "AES-GCM", iv, additionalData: utf8(label) }, key, plain);
  return { ciphertext_b64: toBase64(new Uint8Array(sealed)), iv_b64: toBase64(iv) };
}
async function decrypt(key: CryptoKey, sealed: Sealed, label: string): Promise<Bytes> {
  try {
    const plain = await crypto.subtle.decrypt({ name: "AES-GCM", iv: fromBase64(sealed.iv_b64), additionalData: utf8(label) }, key, fromBase64(sealed.ciphertext_b64));
    return new Uint8Array(plain);
  } catch {
    throw new WrongKeyError();
  }
}

/** The same words can reach us in two forms of Unicode, depending on the keyboard. NFKC makes them one. */
async function wrappingKey(passphrase: string, salt: Bytes, iterations: number): Promise<CryptoKey> {
  const words = await crypto.subtle.importKey("raw", utf8(passphrase.normalize("NFKC")), "PBKDF2", false, ["deriveKey"]);
  return crypto.subtle.deriveKey({ name: "PBKDF2", hash: "SHA-256", salt, iterations }, words, { name: "AES-GCM", length: 256 }, false, ["encrypt", "decrypt"]);
}

export const newVaultKey = (): Bytes => random(KEY_BYTES);

export async function wrapVaultKey(vaultKey: Bytes, passphrase: string): Promise<WrappedKey> {
  const salt = random(16);
  const sealed = await encrypt(await wrappingKey(passphrase, salt, KDF_ITERATIONS), vaultKey, WRAP_LABEL);
  return { kdf_salt_b64: toBase64(salt), kdf_iterations: KDF_ITERATIONS, wrapped_key_b64: sealed.ciphertext_b64, wrapped_key_iv_b64: sealed.iv_b64 };
}
export async function unwrapVaultKey(wrapped: WrappedKey, passphrase: string): Promise<Bytes> {
  // A server that lies about the rounds could ask for a weak derivation, and collect nothing by it, but there is no reason to go along.
  if (wrapped.kdf_iterations < KDF_ITERATIONS) throw new WrongKeyError();
  const key = await wrappingKey(passphrase, fromBase64(wrapped.kdf_salt_b64), wrapped.kdf_iterations);
  return decrypt(key, { ciphertext_b64: wrapped.wrapped_key_b64, iv_b64: wrapped.wrapped_key_iv_b64 }, WRAP_LABEL);
}

/** For the items. It can't be read back out of the browser's key store. */
export const itemKey = (vaultKey: Bytes): Promise<CryptoKey> => crypto.subtle.importKey("raw", vaultKey, "AES-GCM", false, ["encrypt", "decrypt"]);

/** Ties ciphertext to its place, so that a server can't show the note of one item under the name of another. */
const place = (id: string, category: string): string => `deceng-brankas/v1/${category}/${id}`;

export const sealItem = (key: CryptoKey, id: string, category: string, value: unknown): Promise<Sealed> => encrypt(key, utf8(JSON.stringify(value)), place(id, category));
export async function openItem(key: CryptoKey, id: string, category: string, sealed: Sealed): Promise<unknown> {
  return JSON.parse(fromUtf8(await decrypt(key, sealed, place(id, category))));
}

async function expand(vaultKey: Bytes, purpose: string, length: number): Promise<Bytes> {
  const key = await crypto.subtle.importKey("raw", vaultKey, "HKDF", false, ["deriveBits"]);
  return new Uint8Array(await crypto.subtle.deriveBits({ name: "HKDF", hash: "SHA-256", salt: new Uint8Array(0), info: utf8(`deceng-brankas/v1/${purpose}`) }, key, length * 8));
}
/** Proof that somebody holds the vault key. Sent to the server by an heir, who gets the ciphertext for it. */
export const verifierOf = (vaultKey: Bytes): Promise<Bytes> => expand(vaultKey, "verifier", 32);
export const LOCATOR_BYTES = 10;
export const locatorOf = (vaultKey: Bytes): Promise<Bytes> => expand(vaultKey, "locator", LOCATOR_BYTES);
/** For people to compare by eye on a certificate and on the screen. */
export async function fingerprintOf(vaultKey: Bytes): Promise<string> {
  const hex = toHex(await expand(vaultKey, "fingerprint", 8)).toUpperCase();
  return hex.match(/.{4}/g)!.join(" ");
}
export async function marksOf(vaultKey: Bytes): Promise<KeyMarks> {
  const [verifier, locator] = await Promise.all([verifierOf(vaultKey), locatorOf(vaultKey)]);
  return { key_verifier_hash: toHex(await sha256(verifier)), locator_hash: toHex(await sha256(locator)) };
}
