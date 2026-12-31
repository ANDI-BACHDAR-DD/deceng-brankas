/** Exact fractions. Shares of an inheritance have to add up to one, not to 0.9999999. */
export interface Fraction {
  n: number;
  d: number;
}
const gcd = (a: number, b: number): number => (b === 0 ? Math.abs(a) : gcd(b, a % b));
export function fraction(n: number, d = 1): Fraction {
  const common = gcd(n, d) || 1;
  return { n: n / common, d: d / common };
}
export const ZERO = fraction(0);
export const ONE = fraction(1);
export const add = (a: Fraction, b: Fraction): Fraction => fraction(a.n * b.d + b.n * a.d, a.d * b.d);
export const subtract = (a: Fraction, b: Fraction): Fraction => fraction(a.n * b.d - b.n * a.d, a.d * b.d);
export const times = (a: Fraction, b: Fraction): Fraction => fraction(a.n * b.n, a.d * b.d);
export const over = (a: Fraction, b: Fraction): Fraction => fraction(a.n * b.d, a.d * b.n);
export const compare = (a: Fraction, b: Fraction): number => a.n * b.d - b.n * a.d;
export const sum = (list: readonly Fraction[]): Fraction => list.reduce(add, ZERO);
export const toNumber = (value: Fraction): number => value.n / value.d;
export const show = (value: Fraction): string => (value.d === 1 ? String(value.n) : `${value.n}/${value.d}`);
