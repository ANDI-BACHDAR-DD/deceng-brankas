import type { Asset, AssetEntry, Pillar } from "./types";
import { PILLARS } from "./types";

/**
 * The readiness score: could the family act on what is written here? Each pillar asks the same weight of questions, and a question that
 * doesn't apply to this family (no loans, no car) leaves the sum.
 */
export interface Check {
  id: string;
  pillar: Pillar;
  /** What to do, as an instruction. */
  todo: string;
  done: string;
  /** The words of the button that takes a question out. Questions about quality have none. */
  skip?: string;
  kinds: readonly string[];
  test: (assets: readonly Asset[]) => boolean;
}

const has = (...kinds: string[]) => ({ kinds, test: (assets: readonly Asset[]) => assets.some((asset) => kinds.includes(asset.kind)) });
/** True when every entry it concerns passes. With no entries there is nothing to praise yet. */
const every = (pass: (asset: Asset) => boolean, concerns: (asset: Asset) => boolean = () => true) => ({
  kinds: [],
  test: (assets: readonly Asset[]) => assets.some(concerns) && assets.filter(concerns).every(pass),
});
const loan = (asset: Asset) => asset.kind !== "RECEIVABLE";

export const CHECKS: readonly Check[] = [
  { id: "bank-account", pillar: "BANKING", todo: "Add the account your family lives from", done: "Main account", ...has("ACCOUNT") },
  { id: "bank-savings", pillar: "BANKING", todo: "Add deposits and investments", done: "Deposits and investments", skip: "We have none", ...has("DEPOSIT", "INVESTMENT", "CRYPTO") },
  { id: "bank-ewallet", pillar: "BANKING", todo: "Add your e-wallets", done: "E-wallets", skip: "We have none", ...has("EWALLET") },
  { id: "bank-steps", pillar: "BANKING", todo: "Say how your family gets access to each account", done: "Way in to every account", ...every((asset) => asset.steps.trim() !== "") },
  { id: "ins-bpjs-kes", pillar: "INSURANCE", todo: "Add BPJS Kesehatan", done: "BPJS Kesehatan", skip: "We have none", ...has("BPJS_KES") },
  { id: "ins-bpjs-tk", pillar: "INSURANCE", todo: "Add BPJS Ketenagakerjaan, which pays a death benefit", done: "BPJS Ketenagakerjaan", skip: "We have none", ...has("BPJS_TK") },
  { id: "ins-private", pillar: "INSURANCE", todo: "Add life and health insurance", done: "Life or health insurance", skip: "We have none", ...has("LIFE", "HEALTH") },
  { id: "ins-steps", pillar: "INSURANCE", todo: "Say how to claim each policy", done: "Way to claim every policy", ...every((asset) => asset.steps.trim() !== "") },
  { id: "prop-land", pillar: "PROPERTY", todo: "Add land and house certificates", done: "Land and house", skip: "We have none", ...has("LAND") },
  { id: "prop-vehicle", pillar: "PROPERTY", todo: "Add the BPKB of your vehicles", done: "Vehicles", skip: "We have none", ...has("VEHICLE") },
  { id: "prop-location", pillar: "PROPERTY", todo: "Say where the original of each paper is", done: "Place of every original", ...every((asset) => asset.location.trim() !== "") },
  { id: "debt-loan", pillar: "LIABILITIES", todo: "Add loans that are still open", done: "Open loans", skip: "We have none", ...has("MORTGAGE", "VEHICLE_LOAN", "CREDIT") },
  { id: "debt-receivable", pillar: "LIABILITIES", todo: "Add money that people owe you", done: "Money owed to you", skip: "Nobody owes us", ...has("RECEIVABLE") },
  { id: "debt-cover", pillar: "LIABILITIES", todo: "Say which loans credit life insurance pays off", done: "Insurance cover of every loan", ...every((asset) => asset.creditLife !== "", loan) },
];

export interface PillarScore {
  pillar: Pillar;
  /** From 0 to 1. */
  score: number;
  checks: { check: Check; state: "done" | "open" | "skipped" }[];
}
export interface Readiness {
  percent: number;
  pillars: PillarScore[];
  /** The most useful things to do next: one from each pillar first, the emptiest pillar ahead. */
  next: Check[];
}

export function readinessOf(entries: readonly AssetEntry[], notApplicable: readonly string[]): Readiness {
  const pillars = PILLARS.map((pillar): PillarScore => {
    const assets = entries.filter((entry) => entry.category === pillar).map((entry) => entry.content);
    const mine = CHECKS.filter((check) => check.pillar === pillar);
    const skipped = (check: Check) => check.skip !== undefined && notApplicable.includes(check.id) && !check.test(assets);
    // With no loans at all, there is no cover to ask about either.
    const presence = mine.filter((check) => check.kinds.length > 0);
    const nothing = assets.length === 0 && presence.every(skipped);
    const onlyOwed = pillar === "LIABILITIES" && !assets.some(loan) && skipped(mine.find((check) => check.id === "debt-loan")!);
    const checks = mine.map((check) => ({
      check,
      state: check.test(assets) ? ("done" as const) : skipped(check) || (check.kinds.length === 0 && (nothing || onlyOwed)) ? ("skipped" as const) : ("open" as const),
    }));
    const counted = checks.filter((one) => one.state !== "skipped");
    return { pillar, checks, score: counted.length === 0 ? 1 : counted.filter((one) => one.state === "done").length / counted.length };
  });
  const percent = Math.round((pillars.reduce((sum, one) => sum + one.score, 0) / pillars.length) * 100);
  const open = [...pillars].sort((a, b) => a.score - b.score).map((one) => one.checks.filter((entry) => entry.state === "open").map((entry) => entry.check));
  const next: Check[] = [];
  for (let round = 0; open.some((list) => list.length > round); round += 1) for (const list of open) if (list[round]) next.push(list[round]!);
  return { percent, pillars, next };
}
