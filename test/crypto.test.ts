import { describe, expect, it } from "vitest";
import { fromBase64, random, sha256, toBase64, toHex, utf8 } from "@/lib/crypto/bytes";
import { combineShares, invert, multiply, splitSecret } from "@/lib/crypto/shamir";
import { CODE_LENGTH, cleanCode, decodeLocator, decodeShare, encodeLocator, encodeShare } from "@/lib/crypto/share-code";
import { strengthOf } from "@/lib/crypto/strength";
import { fingerprintOf, itemKey, KDF_ITERATIONS, locatorOf, marksOf, newVaultKey, openItem, sealItem, unwrapVaultKey, verifierOf, wrapVaultKey, WrongKeyError } from "@/lib/crypto/vault";

describe("AES-256-GCM", () => {
  it("opens what it sealed, in any language", async () => {
    const key = await itemKey(newVaultKey());
    const note = { title: "Rumah Sleman", access: "Laci atas lemari, map biru 📁", value: 850_000_000 };
    expect(await openItem(key, "a", "PROPERTY", await sealItem(key, "a", "PROPERTY", note))).toEqual(note);
  });
  it("never uses a nonce twice, and never gives the same ciphertext for the same note", async () => {
    const key = await itemKey(newVaultKey());
    const sealed = await Promise.all(Array.from({ length: 200 }, () => sealItem(key, "a", "BANKING", "sama")));
    expect(new Set(sealed.map((one) => one.iv_b64)).size).toBe(200);
    expect(new Set(sealed.map((one) => one.ciphertext_b64)).size).toBe(200);
    expect(fromBase64(sealed[0]!.iv_b64)).toHaveLength(12);
  });
  it("refuses another key, a changed byte, and ciphertext moved to another item", async () => {
    const key = await itemKey(newVaultKey());
    const sealed = await sealItem(key, "a", "BANKING", "BCA");
    await expect(openItem(await itemKey(newVaultKey()), "a", "BANKING", sealed)).rejects.toThrow(WrongKeyError);
    const bytes = fromBase64(sealed.ciphertext_b64);
    bytes[0]! ^= 1;
    await expect(openItem(key, "a", "BANKING", { ...sealed, ciphertext_b64: toBase64(bytes) })).rejects.toThrow(WrongKeyError);
    await expect(openItem(key, "b", "BANKING", sealed)).rejects.toThrow(WrongKeyError);
    await expect(openItem(key, "a", "INSURANCE", sealed)).rejects.toThrow(WrongKeyError);
  });
  it("keeps the item key inside the browser", async () => {
    const key = await itemKey(newVaultKey());
    expect(key.extractable).toBe(false);
    await expect(crypto.subtle.exportKey("raw", key)).rejects.toThrow();
  });
});

describe("the passphrase", () => {
  it("derives with the PBKDF2-SHA256 that everybody else has", async () => {
    // Published vector for PBKDF2-HMAC-SHA256: "password", "salt", 4096 rounds.
    const words = await crypto.subtle.importKey("raw", utf8("password"), "PBKDF2", false, ["deriveBits"]);
    const bits = await crypto.subtle.deriveBits({ name: "PBKDF2", hash: "SHA-256", salt: utf8("salt"), iterations: 4096 }, words, 256);
    expect(toHex(new Uint8Array(bits))).toBe("c5e478d59288c841aa530db6845c4c8d962893a001ce4e11a4963873aa98134a");
    expect(KDF_ITERATIONS).toBe(600_000);
  });
  it("opens the vault key, and nothing else does", async () => {
    const vaultKey = newVaultKey();
    const wrapped = await wrapVaultKey(vaultKey, "sawah pagi kopi tenang");
    expect(wrapped.kdf_iterations).toBe(600_000);
    expect(fromBase64(wrapped.kdf_salt_b64)).toHaveLength(16);
    expect(await unwrapVaultKey(wrapped, "sawah pagi kopi tenang")).toEqual(vaultKey);
    await expect(unwrapVaultKey(wrapped, "sawah pagi kopi tenanG")).rejects.toThrow(WrongKeyError);
    await expect(unwrapVaultKey({ ...wrapped, kdf_iterations: 1 }, "sawah pagi kopi tenang")).rejects.toThrow(WrongKeyError);
  });
  it("is the same on keyboards that write é in two ways", async () => {
    const wrapped = await wrapVaultKey(newVaultKey(), "caf\u00e9 di Prawirotaman");
    await expect(unwrapVaultKey(wrapped, "cafe\u0301 di Prawirotaman")).resolves.toHaveLength(32);
  });
  it.each([["pendek", "short"], ["aaaaaaaaaaaaaa", "weak"], ["password1234", "weak"], ["sawah pagi kopi tenang", "good"], ["sawah pagi kopi tenang layang 47", "strong"], ["kT9#vQ2!mX7$pL4&", "strong"]])("rates %s as %s", (words, strength) => {
    expect(strengthOf(words)).toBe(strength);
  });
});

describe("marks of a key", () => {
  it("are one-way, stable and different from each other", async () => {
    const vaultKey = newVaultKey();
    const [marks, again, verifier, locator] = await Promise.all([marksOf(vaultKey), marksOf(vaultKey), verifierOf(vaultKey), locatorOf(vaultKey)]);
    expect(marks).toEqual(again);
    expect(marks.key_verifier_hash).toBe(toHex(await sha256(verifier)));
    expect(new Set([toHex(vaultKey), toHex(verifier), marks.key_verifier_hash, marks.locator_hash]).size).toBe(4);
    expect(toHex(verifier)).not.toContain(toHex(locator));
    expect(await fingerprintOf(vaultKey)).toMatch(/^([0-9A-F]{4} ){3}[0-9A-F]{4}$/);
  });
});

describe("GF(256)", () => {
  it("multiplies as FIPS 197 does", () => {
    expect(multiply(0x57, 0x83)).toBe(0xc1);
    expect(multiply(0x57, 0x13)).toBe(0xfe);
  });
  it("has an inverse for everything but zero", () => {
    for (let a = 1; a < 256; a += 1) expect(multiply(a, invert(a))).toBe(1);
    expect(invert(0x53)).toBe(0xca);
  });
});

describe("Shamir 2 of 3", () => {
  it.each([[1, 2], [1, 3], [2, 3], [2, 1], [3, 1], [3, 2]])("shares %i and %i rebuild the key", (a, b) => {
    for (let round = 0; round < 50; round += 1) {
      const secret = random(32);
      const shares = splitSecret(secret);
      expect(combineShares([shares[a - 1]!, shares[b - 1]!])).toEqual(secret);
    }
  });
  it("all three work too", () => {
    const secret = random(32);
    expect(combineShares(splitSecret(secret))).toEqual(secret);
  });
  it("one share fits every possible secret", () => {
    // For a fixed share 1, each of the 256 values of share 2 leads to a different secret: share 1 alone rules out none of them.
    const secrets = new Set(Array.from({ length: 256 }, (_, value) => combineShares([{ index: 1, data: new Uint8Array([0x5a]) }, { index: 2, data: new Uint8Array([value]) }])[0]));
    expect(secrets.size).toBe(256);
  });
  it("splits differently every time", () => {
    const secret = random(32);
    expect(splitSecret(secret)[0]!.data).not.toEqual(splitSecret(secret)[0]!.data);
  });
  it("mixing shares of two vaults gives a wrong key", () => {
    const secret = random(32);
    expect(combineShares([splitSecret(secret)[0]!, splitSecret(secret)[1]!])).not.toEqual(secret);
  });
  it("needs two different shares", () => {
    const [one] = splitSecret(random(32));
    expect(() => combineShares([one!])).toThrow(/Two shares/);
    expect(() => combineShares([one!, one!])).toThrow(/copies of the same/);
    expect(() => splitSecret(random(32), 3, 4)).toThrow(RangeError);
  });
  it("also does 3 of 5", () => {
    const secret = random(32);
    const shares = splitSecret(secret, 5, 3);
    expect(combineShares([shares[4]!, shares[0]!, shares[2]!])).toEqual(secret);
    expect(combineShares([shares[4]!, shares[0]!])).not.toEqual(secret);
  });
});

describe("share codes", () => {
  const share = { index: 2, locator: random(10), data: random(32) };
  const code = encodeShare(share);
  it("survive paper, a phone call and a QR code", () => {
    expect(cleanCode(code)).toHaveLength(CODE_LENGTH);
    expect(code.split("-")).toHaveLength(19);
    for (const way of [code, code.toLowerCase(), code.replaceAll("-", " "), `  ${code}\n`, code.replaceAll("0", "O").replaceAll("1", "l"), `https://deceng-brankas.vercel.app/emergency-unlock#${code}`]) expect(decodeShare(way)).toEqual({ ok: true, share });
  });
  it("notice every single wrong character", () => {
    const clean = cleanCode(code);
    for (let at = 0; at < clean.length; at += 1) {
      const wrong = `${clean.slice(0, at)}${clean[at] === "7" ? "8" : "7"}${clean.slice(at + 1)}`;
      expect(decodeShare(wrong).ok).toBe(false);
    }
  });
  it("notice swapped neighbours, missing and extra characters", () => {
    const clean = cleanCode(code);
    const at = [...clean].findIndex((letter, place) => letter !== clean[place + 1]);
    expect(decodeShare(clean.slice(0, at) + clean[at + 1] + clean[at] + clean.slice(at + 2)).ok).toBe(false);
    expect(decodeShare(clean.slice(3))).toEqual({ ok: false, problem: `3 characters are missing. A share has ${CODE_LENGTH}.` });
    expect(decodeShare(`${clean}0`).ok).toBe(false);
  });
  it("carry the way to the vault", () => {
    expect(decodeLocator(encodeLocator(share.locator))).toEqual(share.locator);
    expect(decodeLocator("nope")).toBeNull();
  });
});
