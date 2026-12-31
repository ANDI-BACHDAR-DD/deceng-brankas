import { type Bytes, random } from "./bytes";

/**
 * Shamir's Secret Sharing over GF(2^8), the field of AES: polynomials modulo x^8 + x^4 + x^3 + x + 1 (0x11B).
 *
 * Every byte of the secret is the value at x = 0 of a random line (for a threshold of two). A share holds the value at its own x for every
 * byte. Two points fix a line, one point fits a line through every possible secret, so a single share says nothing at all.
 */
export interface Share {
  /** The x of the share, from 1 to 255. */
  index: number;
  data: Bytes;
}

/** Without tables and without branches on the values, so that the time it takes says nothing about them. */
export function multiply(a: number, b: number): number {
  let product = 0;
  for (let bit = 0; bit < 8; bit += 1) {
    product ^= a & -((b >> bit) & 1);
    a = ((a << 1) ^ (0x11b & -((a >> 7) & 1))) & 0xff;
  }
  return product;
}
/** a^254, which is 1/a in this field, because a^255 = 1. */
export function invert(a: number): number {
  let result = 1;
  let power = a;
  for (let bit = 0; bit < 8; bit += 1) {
    if ((254 >> bit) & 1) result = multiply(result, power);
    power = multiply(power, power);
  }
  return result;
}

export function splitSecret(secret: Uint8Array, count = 3, threshold = 2): Share[] {
  if (secret.length === 0) throw new RangeError("There is nothing to split.");
  if (threshold < 2 || threshold > count || count > 255) throw new RangeError("The threshold has to lie between 2 and the number of shares, and there are at most 255.");
  // coefficients[k] holds the factor of x^(k+1) for every byte of the secret.
  const coefficients = Array.from({ length: threshold - 1 }, () => random(secret.length));
  return Array.from({ length: count }, (_, place) => {
    const index = place + 1;
    const data = secret.map((byte, at) => {
      let value = 0;
      for (let power = coefficients.length - 1; power >= 0; power -= 1) value = multiply(value ^ coefficients[power]![at]!, index);
      return value ^ byte;
    });
    return { index, data: new Uint8Array(data) };
  });
}

/** Lagrange interpolation at x = 0. It can't notice wrong shares: that is up to the checksum of a share and to AES-GCM. */
export function combineShares(shares: readonly Share[]): Bytes {
  const [first] = shares;
  if (!first || shares.length < 2) throw new RangeError("Two shares are needed.");
  if (new Set(shares.map((share) => share.index)).size !== shares.length) throw new RangeError("These are copies of the same share. A different one is needed.");
  if (shares.some((share) => share.index < 1 || share.index > 255 || share.data.length !== first.data.length)) throw new RangeError("These shares don't belong together.");
  const secret = new Uint8Array(first.data.length);
  for (const share of shares) {
    let weight = 1;
    for (const other of shares) if (other !== share) weight = multiply(weight, multiply(other.index, invert(other.index ^ share.index)));
    for (let at = 0; at < secret.length; at += 1) secret[at]! ^= multiply(share.data[at]!, weight);
  }
  return secret;
}
