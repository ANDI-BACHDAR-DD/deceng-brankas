import type { KeyMarks, Sealed, WrappedKey } from "@/lib/crypto/vault";

export const PILLARS = ["BANKING", "INSURANCE", "PROPERTY", "LIABILITIES"] as const;
export type Pillar = (typeof PILLARS)[number];
export type Category = Pillar | "CAPSULE" | "MEDICAL" | "SETTINGS";

/** What the server keeps. Ciphertext, and the times it needs for its work. */
export interface ItemRow extends Sealed {
  id: string;
  category: Category;
  unlock_date: string | null;
  created_at: string;
  updated_at: string;
}
export interface HeirRow extends Sealed {
  id: string;
  share_index: 2 | 3;
  created_at: string;
}
export interface ProfileRow extends WrappedKey, KeyMarks {
  full_name: string | null;
  shares_made_at: string | null;
  share_released_at: string | null;
  created_at: string;
}
export type IntervalDays = 15 | 30 | 60 | 90;
export type GraceDays = 6 | 15 | 30;
export type BeatStatus = "ACTIVE" | "WARNING" | "TRIGGERED";
export interface HeartbeatRow {
  interval_days: IntervalDays;
  grace_days: GraceDays;
  last_checkin_at: string;
  next_due_at: string;
  status: BeatStatus;
  triggered_at: string | null;
}
export type EventKind = "SHARES_MADE" | "CHECKED_IN" | "TRIGGERED" | "SHARE_RELEASED" | "VAULT_OPENED";
export interface EventRow {
  kind: EventKind;
  created_at: string;
}
export interface VaultRecord {
  profile: ProfileRow;
  items: ItemRow[];
  heirs: HeirRow[];
  heartbeat: HeartbeatRow;
  events: EventRow[];
}

/** What only the owner and the heirs can read. */
export interface Asset {
  kind: string;
  title: string;
  institution: string;
  number: string;
  holder: string;
  /** In rupiah. */
  value: number | null;
  contact: string;
  location: string;
  /** What the family should do: how to get access, how to claim, whom to call. */
  steps: string;
  creditLife: "" | "YES" | "NO";
  notes: string;
}
export interface Letter {
  title: string;
  recipient: string;
  body: string;
  release: "EMERGENCY" | "DATE";
  /** YYYY-MM-DD, for letters with a date. */
  date: string;
}
export interface EmergencyContact {
  name: string;
  relationship: string;
  phone: string;
}
export interface Medical {
  fullName: string;
  bloodType: string;
  allergies: string;
  conditions: string;
  medications: string;
  insuranceId: string;
  contacts: [EmergencyContact, EmergencyContact];
}
export interface Settings {
  /** Questions of the readiness score that this family can skip, such as a mortgage nobody has. */
  notApplicable: string[];
  /** Shares 1 and 2, so that the owner can print them again. Whoever can read this has the key already. */
  shares: string[];
}
export interface Heir {
  name: string;
  relationship: string;
  email: string;
  phone: string;
}

export interface Contents {
  BANKING: Asset;
  INSURANCE: Asset;
  PROPERTY: Asset;
  LIABILITIES: Asset;
  CAPSULE: Letter;
  MEDICAL: Medical;
  SETTINGS: Settings;
}
export type Entry = { [C in Category]: { id: string; category: C; content: Contents[C]; createdAt: string; updatedAt: string } }[Category];
export type AssetEntry = Extract<Entry, { category: Pillar }>;
export type LetterEntry = Extract<Entry, { category: "CAPSULE" }>;
export interface HeirEntry extends Heir {
  id: string;
  shareIndex: 2 | 3;
}

export const EMPTY_ASSET: Asset = { kind: "", title: "", institution: "", number: "", holder: "", value: null, contact: "", location: "", steps: "", creditLife: "", notes: "" };
export const EMPTY_CONTACT: EmergencyContact = { name: "", relationship: "", phone: "" };
export const EMPTY_MEDICAL: Medical = { fullName: "", bloodType: "", allergies: "", conditions: "", medications: "", insuranceId: "", contacts: [EMPTY_CONTACT, EMPTY_CONTACT] };
export const EMPTY_SETTINGS: Settings = { notApplicable: [], shares: [] };
export const isPillar = (category: Category): category is Pillar => (PILLARS as readonly Category[]).includes(category);
export const isAsset = (entry: Entry): entry is AssetEntry => isPillar(entry.category);
export const isLetter = (entry: Entry): entry is LetterEntry => entry.category === "CAPSULE";
