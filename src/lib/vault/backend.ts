import type { ShareEnvelope } from "./rotation";
import type { GraceDays, HeirRow, IntervalDays, ItemRow, ProfileRow, VaultRecord } from "./types";

export type NewItem = Pick<ItemRow, "id" | "category" | "ciphertext_b64" | "iv_b64" | "unlock_date">;
export type NewHeir = Pick<HeirRow, "id" | "ciphertext_b64" | "iv_b64" | "share_index">;
export type KeyRow = Omit<ProfileRow, "full_name" | "shares_made_at" | "share_released_at" | "created_at">;
export type Rewrapped = Pick<ProfileRow, "kdf_salt_b64" | "kdf_iterations" | "wrapped_key_b64" | "wrapped_key_iv_b64">;

/** Where the ciphertext lives: the database for a personal vault, this browser for the demo. Neither ever sees a key. */
export interface Backend {
  load: () => Promise<VaultRecord | null>;
  create: (key: KeyRow, fullName: string) => Promise<void>;
  saveItem: (item: NewItem) => Promise<void>;
  removeItem: (id: string) => Promise<void>;
  saveHeir: (heir: NewHeir) => Promise<void>;
  removeHeir: (id: string) => Promise<void>;
  rewrap: (key: Rewrapped) => Promise<void>;
  depositShare: (code: string) => Promise<void>;
  rotate: (next: ShareEnvelope) => Promise<void>;
  checkIn: () => Promise<void>;
  plan: (interval: IntervalDays, grace: GraceDays) => Promise<void>;
  releaseNow: () => Promise<void>;
  removeVault: () => Promise<void>;
}

/** What an heir gets to know about a vault before it is open. */
export interface EmergencyStatus {
  full_name: string | null;
  status: VaultRecord["heartbeat"]["status"];
  share: string | null;
  release_at: string;
}
export type EmergencyItem = Omit<ItemRow, "ciphertext_b64" | "iv_b64"> & { ciphertext_b64: string | null; iv_b64: string | null };
export interface EmergencyDesk {
  status: (locator: string) => Promise<EmergencyStatus | null>;
  vault: (locator: string, verifier: string) => Promise<{ full_name: string | null; items: EmergencyItem[] } | null>;
}
