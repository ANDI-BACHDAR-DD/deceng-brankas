/** A rough count of guesses, in bits. It knows no dictionary, so it is careful: words count as words, not as letters. */
export function passphraseBits(passphrase: string): number {
  // DecengAman2026! counts as two words, a number and a sign.
  const parts = passphrase.normalize("NFKC").match(/\p{Lu}?\p{Ll}{2,}|\p{Lu}{3,}|\d+|[^\s]/gu) ?? [];
  const seen = new Set<string>();
  let bits = 0;
  for (const part of parts) {
    const same = part.toLowerCase();
    if (seen.has(same)) continue;
    seen.add(same);
    if (/^\p{L}{3,}$/u.test(part)) bits += 11;
    else if (/^\d+$/.test(part)) bits += new Set(part).size * 3.3;
    else bits += 6 * Math.min(part.length, 2);
  }
  return Math.round(bits);
}
export const MIN_LENGTH = 12;
export const MIN_BITS = 44;
export type Strength = "short" | "weak" | "good" | "strong";
export function strengthOf(passphrase: string): Strength {
  if (passphrase.trim().length < MIN_LENGTH) return "short";
  const bits = passphraseBits(passphrase);
  return bits < MIN_BITS ? "weak" : bits < 60 ? "good" : "strong";
}
