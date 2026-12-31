import { type Bytes, concat } from "./bytes";
import type { Share } from "./shamir";
import { LOCATOR_BYTES } from "./vault";

/**
 * A share as people carry it: on paper, in a message, in a QR code.
 *
 *   version and number (1 byte) | locator (10) | share (32) | CRC-32 (4)  =  47 bytes  =  76 characters in 19 groups
 *
 * Crockford's Base32 leaves out I, L, O and U, so a code can be read from paper and over the phone. The checksum catches a typing error at
 * once, instead of after a failed unlock.
 */
const ALPHABET = "0123456789ABCDEFGHJKMNPQRSTVWXYZ";
const VERSION = 1;
const SHARE_BYTES = 32;
const TOTAL = 1 + LOCATOR_BYTES + SHARE_BYTES + 4;
export const CODE_LENGTH = Math.ceil((TOTAL * 8) / 5);

export interface ShareCode extends Share {
  locator: Bytes;
}

function crc32(bytes: Uint8Array): number {
  let crc = ~0;
  for (const byte of bytes) {
    crc ^= byte;
    for (let bit = 0; bit < 8; bit += 1) crc = (crc >>> 1) ^ (0xedb88320 & -(crc & 1));
  }
  return ~crc >>> 0;
}
function toBase32(bytes: Uint8Array): string {
  let text = "";
  let buffer = 0;
  let bits = 0;
  for (const byte of bytes) {
    buffer = (buffer << 8) | byte;
    bits += 8;
    while (bits >= 5) {
      bits -= 5;
      text += ALPHABET[(buffer >> bits) & 31];
    }
    buffer &= (1 << bits) - 1;
  }
  return bits > 0 ? text + ALPHABET[(buffer << (5 - bits)) & 31] : text;
}
function fromBase32(text: string, length: number): Bytes | null {
  const bytes = new Uint8Array(length);
  let buffer = 0;
  let bits = 0;
  let at = 0;
  for (const letter of text) {
    const value = ALPHABET.indexOf(letter);
    if (value < 0) return null;
    buffer = (buffer << 5) | value;
    bits += 5;
    if (bits >= 8) {
      bits -= 8;
      if (at < length) bytes[at] = (buffer >> bits) & 0xff;
      at += 1;
      buffer &= (1 << bits) - 1;
    }
  }
  return at === length && buffer === 0 ? bytes : null;
}

/** What was typed, without spaces and dashes, and with the letters that look like digits read as digits. */
export const cleanCode = (text: string): string => text.toUpperCase().replace(/[^0-9A-Z]/g, "").replace(/[IL]/g, "1").replace(/O/g, "0");
export const groupCode = (code: string): string => cleanCode(code).match(/.{1,4}/g)?.join("-") ?? "";
export const encodeLocator = (locator: Uint8Array): string => toBase32(locator);
export const decodeLocator = (text: string): Bytes | null => (cleanCode(text).length === 16 ? fromBase32(cleanCode(text), LOCATOR_BYTES) : null);

export function encodeShare({ index, locator, data }: ShareCode): string {
  if (index < 1 || index > 15 || locator.length !== LOCATOR_BYTES || data.length !== SHARE_BYTES) throw new RangeError("This is not a share of a vault.");
  const body = concat(new Uint8Array([(VERSION << 4) | index]), locator, data);
  const crc = crc32(body);
  return groupCode(toBase32(concat(body, new Uint8Array([crc >>> 24, crc >>> 16, crc >>> 8, crc]))));
}

export type Decoded = { ok: true; share: ShareCode } | { ok: false; problem: string };
export function decodeShare(text: string): Decoded {
  // The QR code on a certificate holds an address with the share behind the #. Pasting all of it works too.
  const code = cleanCode(text.includes("#") ? text.slice(text.lastIndexOf("#") + 1) : text);
  if (code.length !== CODE_LENGTH) return { ok: false, problem: code.length < CODE_LENGTH ? `${CODE_LENGTH - code.length} characters are missing. A share has ${CODE_LENGTH}.` : `This is ${code.length - CODE_LENGTH} characters too long. Paste one share only.` };
  const bytes = fromBase32(code, TOTAL);
  if (!bytes) return { ok: false, problem: "This isn't a share. Check for a letter U, which shares never contain." };
  const body = bytes.slice(0, TOTAL - 4);
  const crc = crc32(body);
  if (![crc >>> 24, crc >>> 16, crc >>> 8, crc].every((byte, at) => (byte & 0xff) === bytes[TOTAL - 4 + at])) return { ok: false, problem: "One or more characters are wrong. Compare them with the original, group by group." };
  const head = body[0]!;
  if (head >> 4 !== VERSION || (head & 15) < 1) return { ok: false, problem: "This share comes from a newer version of Deceng Brankas. Reload the page and try again." };
  return { ok: true, share: { index: head & 15, locator: body.slice(1, 1 + LOCATOR_BYTES), data: body.slice(1 + LOCATOR_BYTES) } };
}
