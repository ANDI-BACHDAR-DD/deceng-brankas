"use client";

import { create } from "zustand";
import type { Bytes } from "@/lib/crypto/bytes";
import { fingerprintOf, itemKey, marksOf, newVaultKey, unwrapVaultKey, wrapVaultKey, WrongKeyError } from "@/lib/crypto/vault";
import { DEMO_PASSPHRASE } from "@/lib/demo/content";
import { demoBackend, demoStarted, resetDemo, skipDays } from "@/lib/demo/store";
import { ask } from "@/lib/supabase";
import type { Backend } from "@/lib/vault/backend";
import { cloudBackend } from "@/lib/vault/cloud-backend";
import { beatAt } from "@/lib/vault/heartbeat";
import { rotateVault } from "@/lib/vault/rotation";
import { joinShares, makeShares, openHeir, openRow, sealHeir, sealRow } from "@/lib/vault/seal";
import { EMPTY_SETTINGS, type Category, type Contents, type Entry, type GraceDays, type Heir, type HeirEntry, type IntervalDays, type Settings, type VaultRecord } from "@/lib/vault/types";
import { useAccount } from "./account";

export type Mode = "demo" | "personal";
/** loading: asking where the ciphertext is. empty: signed in, no vault yet. failed: it couldn't be reached. */
export type Phase = "loading" | "empty" | "locked" | "open" | "failed";

interface VaultState {
  mode: Mode;
  phase: Phase;
  record: VaultRecord | null;
  entries: Entry[];
  heirs: HeirEntry[];
  fingerprint: string;
  /** Why the vault locked itself, for the screen that comes next. */
  lockedBy: "idle" | null;
  start: (mode: Mode) => Promise<void>;
  unlock: (passphrase: string) => Promise<void>;
  /** For an owner who forgot the passphrase: two shares and a new one. */
  recover: (first: string, second: string, passphrase: string) => Promise<void>;
  create: (passphrase: string, fullName: string) => Promise<void>;
  lock: (by?: "idle") => void;
  save: <C extends Category>(category: C, content: Contents[C], id?: string) => Promise<void>;
  remove: (id: string) => Promise<void>;
  setSettings: (patch: Partial<Settings>) => Promise<void>;
  saveHeir: (heir: Heir, shareIndex: 2 | 3, id?: string) => Promise<void>;
  removeHeir: (id: string) => Promise<void>;
  /** The first shares cost nothing. Later ones come with a new vault key, which has to be locked with the passphrase again. */
  makeShares: (passphrase: string) => Promise<void>;
  changePassphrase: (current: string, next: string) => Promise<void>;
  checkIn: () => Promise<void>;
  plan: (interval: IntervalDays, grace: GraceDays) => Promise<void>;
  releaseNow: () => Promise<void>;
  /** Demo only: as if this many days had gone by without a sign of life. */
  skip: (days: number) => Promise<void>;
  restartDemo: () => Promise<void>;
  removeVault: () => Promise<void>;
  reload: () => Promise<void>;
}

/** The keys stay out of the store, so that no developer tool and no error report can print them. Locking forgets them. */
let vaultKey: Bytes | null = null;
let key: CryptoKey | null = null;
function forget() {
  vaultKey?.fill(0);
  vaultKey = null;
  key = null;
}
const CLOSED = { entries: [], heirs: [], fingerprint: "" } satisfies Partial<VaultState>;
const fromDatabase = async () => (await ask<{ record: unknown }[]>("deceng_brankas_demo?select=record"))[0]?.record;

export const useVault = create<VaultState>((set, get) => {
  const backend = (): Backend => (get().mode === "demo" ? demoBackend : cloudBackend);
  function keys(): { vaultKey: Bytes; key: CryptoKey } {
    if (!vaultKey || !key) throw new Error("The vault is locked. Open it first.");
    return { vaultKey, key };
  }
  /** Reads the ciphertext again and opens it, so that the screen shows what is really stored. */
  async function sync() {
    const record = await backend().load();
    if (!record) return set({ record: null, phase: "empty", ...CLOSED });
    if (!key || !vaultKey) return set({ record });
    const open = key;
    const [entries, heirs, fingerprint] = await Promise.all([Promise.all(record.items.map((row) => openRow(open, row))), Promise.all(record.heirs.map((row) => openHeir(open, row))), fingerprintOf(vaultKey)]);
    set({ record, entries, heirs, fingerprint, phase: "open", lockedBy: null });
  }
  async function openWith(raw: Bytes) {
    vaultKey = raw;
    key = await itemKey(raw);
    try {
      await sync();
    } catch (problem) {
      forget();
      throw problem;
    }
    // Whoever opens the vault with its passphrase is well enough to do so. After a release only a deliberate check-in counts.
    const { mode, record } = get();
    if (mode === "personal" && record?.profile.shares_made_at && beatAt(record.heartbeat, Date.now()).status !== "TRIGGERED") {
      await backend().checkIn().then(sync).catch(() => undefined);
    }
  }
  const settings = () => get().entries.find((entry) => entry.category === "SETTINGS");

  return {
    mode: "demo",
    phase: "loading",
    record: null,
    lockedBy: null,
    ...CLOSED,
    async start(mode) {
      if (mode === get().mode && get().phase !== "loading" && get().phase !== "failed") return;
      forget();
      set({ mode, phase: "loading", record: null, lockedBy: null, ...CLOSED });
      try {
        if (mode === "demo" && !demoStarted()) await resetDemo(fromDatabase);
        const record = await (mode === "demo" ? demoBackend : cloudBackend).load();
        if (get().mode === mode) set({ record, phase: record ? "locked" : "empty" });
      } catch {
        if (get().mode === mode) set({ phase: "failed" });
      }
    },
    async unlock(passphrase) {
      const { record } = get();
      if (!record) throw new Error("There is no vault here yet.");
      let raw: Bytes;
      try {
        raw = await unwrapVaultKey(record.profile, passphrase);
      } catch (problem) {
        if (problem instanceof WrongKeyError) throw new Error("That passphrase doesn't open this vault. Check capitals and spaces.");
        throw problem;
      }
      await openWith(raw);
    },
    async recover(first, second, passphrase) {
      const { record } = get();
      const joined = await joinShares(first, second);
      if (!joined.ok) throw new Error(joined.problem);
      if ((await marksOf(joined.vaultKey)).key_verifier_hash !== record?.profile.key_verifier_hash) throw new Error("These shares belong to another vault, or to an older set of this one.");
      await backend().rewrap(await wrapVaultKey(joined.vaultKey, passphrase));
      await openWith(joined.vaultKey);
    },
    async create(passphrase, fullName) {
      const raw = newVaultKey();
      await cloudBackend.create({ ...(await wrapVaultKey(raw, passphrase)), ...(await marksOf(raw)) }, fullName);
      await openWith(raw);
    },
    lock(by) {
      if (get().phase !== "open") return;
      forget();
      set({ phase: "locked", lockedBy: by ?? null, ...CLOSED });
    },
    async save(category, content, id) {
      await backend().saveItem(await sealRow(keys().key, id ?? crypto.randomUUID(), category, content));
      await sync();
    },
    async remove(id) {
      await backend().removeItem(id);
      await sync();
    },
    async setSettings(patch) {
      const known = settings();
      await get().save("SETTINGS", { ...EMPTY_SETTINGS, ...(known?.content as Settings | undefined), ...patch }, known?.id);
    },
    async saveHeir(heir, shareIndex, id) {
      await backend().saveHeir({ ...(await sealHeir(keys().key, id ?? crypto.randomUUID(), heir)), share_index: shareIndex });
      await sync();
    },
    async removeHeir(id) {
      await backend().removeHeir(id);
      await sync();
    },
    async makeShares(passphrase) {
      const { record } = get();
      const now = keys();
      if (!record) throw new Error("There is no vault here yet.");
      if (!record.profile.shares_made_at) {
        const [one, two, three] = await makeShares(now.vaultKey);
        // Kept first, because a deposit without the other two shares would be a lock without a key.
        await get().setSettings({ shares: [one, two] });
        await backend().depositShare(three);
      } else {
        await get().unlock(passphrase);
        // The page of settings is where shares 1 and 2 go.
        if (!settings()) await get().setSettings({});
        const next = await rotateVault(get().entries, get().heirs, passphrase);
        await backend().rotate(next.envelope);
        forget();
        vaultKey = next.vaultKey;
        key = next.key;
      }
      await sync();
    },
    async changePassphrase(current, next) {
      const { record } = get();
      if (!record) throw new Error("There is no vault here yet.");
      const raw = await unwrapVaultKey(record.profile, current).catch(() => {
        throw new Error("The current passphrase is wrong.");
      });
      await backend().rewrap(await wrapVaultKey(raw, next));
      await sync();
    },
    async checkIn() {
      await backend().checkIn();
      await sync();
    },
    async plan(interval, grace) {
      await backend().plan(interval, grace);
      await sync();
    },
    async releaseNow() {
      await backend().releaseNow();
      await sync();
    },
    async skip(days) {
      if (get().mode !== "demo") return;
      await skipDays(days);
      await sync();
    },
    async restartDemo() {
      forget();
      await resetDemo(fromDatabase);
      set({ record: await demoBackend.load(), phase: "locked", lockedBy: null, ...CLOSED });
      await get().unlock(DEMO_PASSPHRASE);
    },
    async removeVault() {
      await backend().removeVault();
      forget();
      set({ record: null, phase: "empty", ...CLOSED });
    },
    reload: sync,
  };
});

/** Which vault a visitor wants to see: their own once they are signed in, the demo otherwise. */
const MODE_KEY = "deceng-brankas-mode";
export function preferredMode(): Mode {
  if (useAccount.getState().status !== "signed-in") return "demo";
  try {
    return localStorage.getItem(MODE_KEY) === "demo" ? "demo" : "personal";
  } catch {
    return "personal";
  }
}
export function chooseMode(mode: Mode): Promise<void> {
  try {
    localStorage.setItem(MODE_KEY, mode);
  } catch {
    // Then it lasts until the page closes.
  }
  return useVault.getState().start(mode);
}
