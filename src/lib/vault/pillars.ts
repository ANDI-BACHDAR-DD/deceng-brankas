import type { Asset, Pillar } from "./types";

type TextField = Exclude<keyof Asset, "value" | "kind" | "creditLife">;
export interface FieldSpec {
  key: TextField | "value" | "creditLife";
  label: string;
  hint?: string;
  placeholder?: string;
  long?: boolean;
}
export interface PillarSpec {
  name: string;
  /** One line under the name, in the words of somebody who has to find all of this one day. */
  about: string;
  one: string;
  kinds: { value: string; label: string }[];
  fields: FieldSpec[];
}

const NUMBER_HINT = "Enough for your family to recognize it. The last four digits will do.";

export const PILLAR_SPECS: Record<Pillar, PillarSpec> = {
  BANKING: {
    name: "Money and accounts",
    about: "Where the money is, and how your family reaches it",
    one: "account",
    kinds: [
      { value: "ACCOUNT", label: "Bank account" },
      { value: "DEPOSIT", label: "Time deposit" },
      { value: "INVESTMENT", label: "Investment (RDN, shares, funds)" },
      { value: "EWALLET", label: "E-wallet" },
      { value: "CRYPTO", label: "Crypto" },
    ],
    fields: [
      { key: "title", label: "Name", placeholder: "BCA salary account" },
      { key: "institution", label: "Bank or company", placeholder: "Bank Central Asia, Sleman branch" },
      { key: "number", label: "Account number", hint: NUMBER_HINT },
      { key: "holder", label: "In the name of" },
      { key: "value", label: "Rough value", hint: "Optional. The simulator can add these up." },
      { key: "steps", label: "How your family gets access", hint: "Leave out PINs and passwords. A bank pays heirs who bring the right documents.", placeholder: "Bring the death certificate, the statement of heirs and the passbook to the branch.", long: true },
      { key: "notes", label: "Anything else", long: true },
    ],
  },
  INSURANCE: {
    name: "Insurance and protection",
    about: "What pays out, and how to claim it in time",
    one: "policy",
    kinds: [
      { value: "BPJS_KES", label: "BPJS Kesehatan" },
      { value: "BPJS_TK", label: "BPJS Ketenagakerjaan (JHT, JKM)" },
      { value: "LIFE", label: "Life insurance" },
      { value: "HEALTH", label: "Health insurance" },
      { value: "OTHER", label: "Vehicle, home or other" },
    ],
    fields: [
      { key: "title", label: "Name", placeholder: "Prudential life insurance" },
      { key: "institution", label: "Insurer", placeholder: "Prudential Indonesia" },
      { key: "number", label: "Policy or member number" },
      { key: "holder", label: "Who receives the money" },
      { key: "value", label: "Amount insured" },
      { key: "contact", label: "Agent or call centre", placeholder: "Name and phone number" },
      { key: "steps", label: "How to claim", hint: "Many policies have a deadline. Write it down here.", long: true },
      { key: "notes", label: "Anything else", long: true },
    ],
  },
  PROPERTY: {
    name: "Property and papers",
    about: "What you own, and exactly where the papers are",
    one: "paper",
    kinds: [
      { value: "LAND", label: "Land or house (SHM, HGB)" },
      { value: "VEHICLE", label: "Vehicle (BPKB)" },
      { value: "SAFE", label: "Safe or deposit box" },
      { value: "OTHER", label: "Gold, documents or other" },
    ],
    fields: [
      { key: "title", label: "Name", placeholder: "House in Sleman" },
      { key: "number", label: "Certificate or registration number" },
      { key: "holder", label: "In the name of" },
      { key: "value", label: "Rough value" },
      { key: "location", label: "Where the original is", placeholder: "Bedroom wardrobe, top drawer, blue folder", hint: "Describe it for somebody who has never opened that drawer.", long: true },
      { key: "contact", label: "Who can help", placeholder: "Notary, relative or neighbour" },
      { key: "notes", label: "Anything else", long: true },
    ],
  },
  LIABILITIES: {
    name: "Debts and receivables",
    about: "What has to be paid, what insurance settles, and who owes you",
    one: "debt or receivable",
    kinds: [
      { value: "MORTGAGE", label: "Mortgage (KPR)" },
      { value: "VEHICLE_LOAN", label: "Vehicle loan" },
      { value: "CREDIT", label: "Credit card or other loan" },
      { value: "RECEIVABLE", label: "Somebody owes me" },
    ],
    fields: [
      { key: "title", label: "Name", placeholder: "KPR for the house in Sleman" },
      { key: "institution", label: "Bank or person" },
      { key: "number", label: "Contract number", hint: NUMBER_HINT },
      { key: "value", label: "Amount still open" },
      { key: "creditLife", label: "Does credit life insurance pay it off?", hint: "With asuransi jiwa kredit, a mortgage is often settled when the borrower dies. Families who don't know keep paying." },
      { key: "contact", label: "Contact", placeholder: "Name and phone number" },
      { key: "steps", label: "What your family should do", long: true },
      { key: "notes", label: "Anything else", long: true },
    ],
  },
};
export const kindLabel = (pillar: Pillar, kind: string): string => PILLAR_SPECS[pillar].kinds.find((one) => one.value === kind)?.label ?? "Other";
/** Money that comes in, as opposed to money that goes out. */
export const isReceivable = (asset: Asset): boolean => asset.kind === "RECEIVABLE";
