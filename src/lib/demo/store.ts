import { fromHex, sha256, toHex } from "@/lib/crypto/bytes";
import type { Backend, EmergencyDesk } from "@/lib/vault/backend";
import { beatAt } from "@/lib/vault/heartbeat";
import type { EventKind, VaultRecord } from "@/lib/vault/types";
import sealed from "./sealed.json";

/** The demo vault as its server keeps it, share 3 included. */
export type DemoRecord = VaultRecord & { escrow: string | null };
const KEY = "deceng-brankas-demo";
const DAY = 86_400_000;

let memory: DemoRecord | null = null;

/** Nine days after the last check-in, whenever somebody looks. */
function fresh(record: DemoRecord): DemoRecord {
  const last = Date.now() - 9 * DAY;
  return {
    ...record,
    heartbeat: { ...record.heartbeat, last_checkin_at: new Date(last).toISOString(), next_due_at: new Date(last + record.heartbeat.interval_days * DAY).toISOString(), status: "ACTIVE", triggered_at: null },
    events: [{ kind: "CHECKED_IN", created_at: new Date(last).toISOString() }, { kind: "SHARES_MADE", created_at: new Date(last - 30 * DAY).toISOString() }],
  };
}
function read(): DemoRecord | null {
  if (memory) return memory;
  try {
    const kept = localStorage.getItem(KEY);
    if (kept) memory = JSON.parse(kept) as DemoRecord;
  } catch {
    // Without storage the demo lives until the page closes.
  }
  return memory;
}
function write(record: DemoRecord): void {
  memory = record;
  try {
    localStorage.setItem(KEY, JSON.stringify(record));
  } catch {
    // As above.
  }
}
function current(): DemoRecord {
  const kept = read();
  if (kept) return kept;
  const start = fresh(sealed as DemoRecord);
  write(start);
  return start;
}
function change(edit: (record: DemoRecord) => DemoRecord): Promise<void> {
  write(edit(current()));
  return Promise.resolve();
}
const event = (record: DemoRecord, kind: EventKind) => [{ kind, created_at: new Date().toISOString() }, ...record.events].slice(0, 50);
const now = () => new Date().toISOString();
const beat = (record: DemoRecord, patch: Partial<DemoRecord["heartbeat"]>): DemoRecord["heartbeat"] => {
  const heartbeat = { ...record.heartbeat, ...patch };
  return { ...heartbeat, next_due_at: new Date(Date.parse(heartbeat.last_checkin_at) + heartbeat.interval_days * DAY).toISOString() };
};

/** Starts over. The copy in the database wins over the bundled one, so what the inspector shows did come from there. */
export async function resetDemo(remote?: () => Promise<unknown>): Promise<"database" | "bundled"> {
  try {
    const answer = remote ? await remote() : null;
    if (answer && typeof answer === "object" && "profile" in answer && "items" in answer) {
      write(fresh(answer as DemoRecord));
      return "database";
    }
  } catch {
    // Offline, or the database is asleep. The bundled copy is the same ciphertext.
  }
  write(fresh(sealed as DemoRecord));
  return "bundled";
}
export const demoStarted = (): boolean => read() !== null;
/** Another tab may have pressed the switch. */
export function watchDemo(listener: () => void): () => void {
  const changed = (storage: StorageEvent) => {
    if (storage.key !== KEY) return;
    memory = null;
    listener();
  };
  window.addEventListener("storage", changed);
  return () => window.removeEventListener("storage", changed);
}

/** The switch of the demo, without the waiting: as if the owner had been silent for that many days. */
export const skipDays = (days: number): Promise<void> =>
  change((record) => {
    const heartbeat = beat(record, { last_checkin_at: new Date(Date.parse(record.heartbeat.last_checkin_at) - days * DAY).toISOString() });
    const { status } = beatAt(heartbeat, Date.now());
    const fired = status === "TRIGGERED" && record.heartbeat.status !== "TRIGGERED";
    return { ...record, heartbeat: { ...heartbeat, status, triggered_at: fired ? now() : heartbeat.triggered_at }, events: fired ? event(record, "TRIGGERED") : record.events };
  });

export const demoBackend: Backend = {
  load: () => Promise.resolve(current()),
  create: () => Promise.reject(new Error("The demo vault exists already.")),
  saveItem: (item) =>
    change((record) => {
      const known = record.items.find((one) => one.id === item.id);
      const row = { ...item, created_at: known?.created_at ?? now(), updated_at: now() };
      return { ...record, items: known ? record.items.map((one) => (one.id === item.id ? row : one)) : [...record.items, row] };
    }),
  removeItem: (id) => change((record) => ({ ...record, items: record.items.filter((item) => item.id !== id) })),
  saveHeir: (heir) =>
    change((record) => {
      const known = record.heirs.find((one) => one.id === heir.id);
      const row = { ...heir, created_at: known?.created_at ?? now() };
      return { ...record, heirs: known ? record.heirs.map((one) => (one.id === heir.id ? row : one)) : [...record.heirs, row] };
    }),
  removeHeir: (id) => change((record) => ({ ...record, heirs: record.heirs.filter((heir) => heir.id !== id) })),
  rewrap: (key) => change((record) => ({ ...record, profile: { ...record.profile, ...key } })),
  depositShare: (code) => change((record) => ({ ...record, escrow: code, profile: { ...record.profile, shares_made_at: now(), share_released_at: null }, heartbeat: beat(record, { last_checkin_at: now(), status: "ACTIVE", triggered_at: null }), events: event(record, "SHARES_MADE") })),
  rotate: ({ profile, items, heirs, escrow }) =>
    change((record) => {
      const again = <Row extends { id: string }>(rows: Row[], sealedAgain: { id: string }[]) => rows.map((row) => ({ ...row, ...sealedAgain.find((one) => one.id === row.id) }));
      return {
        ...record, escrow, items: again(record.items, items), heirs: again(record.heirs, heirs),
        profile: { ...record.profile, ...profile, shares_made_at: now(), share_released_at: null },
        heartbeat: beat(record, { last_checkin_at: now(), status: "ACTIVE", triggered_at: null }), events: event(record, "SHARES_MADE"),
      };
    }),
  checkIn: () => change((record) => ({ ...record, heartbeat: beat(record, { last_checkin_at: now(), status: "ACTIVE", triggered_at: null }), events: event(record, "CHECKED_IN") })),
  plan: (interval_days, grace_days) => change((record) => ({ ...record, heartbeat: beat(record, { interval_days, grace_days }) })),
  releaseNow: () => change((record) => (record.heartbeat.status === "TRIGGERED" ? record : { ...record, heartbeat: { ...record.heartbeat, status: "TRIGGERED", triggered_at: now() }, events: event(record, "TRIGGERED") })),
  removeVault: () => resetDemo().then(() => undefined),
};

/** Answers as the two functions in the database do, so the demo handover runs through the same steps. */
async function mine(locator: string): Promise<DemoRecord | null> {
  const record = current();
  return toHex(await sha256(fromHex(locator))) === record.profile.locator_hash ? record : null;
}
export const demoDesk: EmergencyDesk = {
  async status(locator) {
    const record = await mine(locator);
    if (!record) return null;
    const { status, releaseAt } = beatAt(record.heartbeat, Date.now());
    if (status === "TRIGGERED" && !record.profile.share_released_at) await change((one) => ({ ...one, profile: { ...one.profile, share_released_at: now() }, events: event(one, "SHARE_RELEASED") }));
    return { full_name: record.profile.full_name, status, share: status === "TRIGGERED" ? record.escrow : null, release_at: new Date(releaseAt).toISOString() };
  },
  async vault(locator, verifier) {
    const record = await mine(locator);
    if (!record || toHex(await sha256(fromHex(verifier))) !== record.profile.key_verifier_hash) return null;
    await change((one) => ({ ...one, events: event(one, "VAULT_OPENED") }));
    const sealedStill = (date: string | null) => date !== null && Date.parse(date) > Date.now();
    return { full_name: record.profile.full_name, items: record.items.filter((item) => item.category !== "SETTINGS").map((item) => (sealedStill(item.unlock_date) ? { ...item, ciphertext_b64: null, iv_b64: null } : item)) };
  },
};
