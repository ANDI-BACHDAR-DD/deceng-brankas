import { readdirSync, readFileSync } from "node:fs";
import { PGlite } from "@electric-sql/pglite";
import { pgcrypto } from "@electric-sql/pglite/contrib/pgcrypto";
import { beforeAll, describe, expect, it } from "vitest";
import { type Bytes, toHex } from "@/lib/crypto/bytes";
import { combineShares, splitSecret } from "@/lib/crypto/shamir";
import { decodeShare, encodeShare } from "@/lib/crypto/share-code";
import { itemKey, locatorOf, marksOf, newVaultKey, openItem, sealItem, verifierOf, wrapVaultKey } from "@/lib/crypto/vault";

const andi = { id: "00000000-0000-4000-8000-000000000001", email: "andi@example.com" };
const siti = { id: "00000000-0000-4000-8000-000000000002", email: "siti@example.com" };
const budi = "00000000-0000-4000-8000-000000000003";
const ITEM = "10000000-0000-4000-8000-000000000001";
const LETTER = "10000000-0000-4000-8000-000000000002";
const HEIR = "20000000-0000-4000-8000-000000000001";

let db: PGlite;
let vaultKey: Bytes;

/** Runs a statement the way the Data API does: with the role and the token of whoever asks. */
async function as<T = Record<string, unknown>>(who: { id: string; email: string } | null, sql: string, params: unknown[] = []): Promise<T[]> {
  return db.transaction(async (tx) => {
    await tx.query("select set_config('request.jwt.claims', $1, true)", [JSON.stringify(who ? { sub: who.id, email: who.email } : {})]);
    await tx.exec(`set local role ${who ? "authenticated" : "anon"}`);
    return (await tx.query<T>(sql, params)).rows;
  });
}
const codesOf = async (key: Bytes): Promise<string[]> => {
  const locator = await locatorOf(key);
  return splitSecret(key).map((share) => encodeShare({ ...share, locator }));
};
const statusOf = async (key: Bytes) => (await as<{ answer: { status: string; share: string | null; full_name: string } | null }>(null, "select deceng_brankas_emergency_status($1) as answer", [toHex(await locatorOf(key))]))[0]!.answer;
const vaultOf = async (key: Bytes, verifier?: string) =>
  (await as<{ answer: { items: { id: string; category: string; ciphertext_b64: string | null; iv_b64: string | null; unlock_date: string | null }[] } | null }>(null, "select deceng_brankas_emergency_vault($1, $2) as answer", [toHex(await locatorOf(key)), verifier ?? toHex(await verifierOf(key))]))[0]!.answer;
/** Moves the last check-in into the past, which only the owner of the database can do. */
const daysAgo = (days: number) => db.query("update deceng_brankas.heartbeat_configs set last_checkin_at = now() - make_interval(days => $1) where owner_id = $2", [days, andi.id]);

async function createVault(who: typeof andi, key: Bytes) {
  const row = { id: who.id, email: who.email, full_name: "Andi", ...(await wrapVaultKey(key, "sawah pagi kopi tenang")), ...(await marksOf(key)) };
  const names = Object.keys(row);
  await as(who, `insert into deceng_brankas_profiles (${names.join(", ")}) values (${names.map((_, at) => `$${at + 1}`).join(", ")})`, Object.values(row));
}

beforeAll(async () => {
  db = new PGlite({ extensions: { pgcrypto } });
  // The parts of a Supabase project that the migrations rely on, open default grants on public included.
  await db.exec(`
    create role anon nologin; create role authenticated nologin;
    create schema auth; grant usage on schema auth, public to anon, authenticated;
    alter default privileges in schema public grant all on tables to anon, authenticated;
    alter default privileges in schema public grant execute on functions to anon, authenticated;
    create table auth.users (id uuid primary key, email text);
    create function auth.jwt() returns jsonb language sql stable as $$ select nullif(current_setting('request.jwt.claims', true), '')::jsonb $$;
    create function auth.uid() returns uuid language sql stable as $$ select (auth.jwt() ->> 'sub')::uuid $$;
    insert into auth.users values ('${andi.id}', '${andi.email}'), ('${siti.id}', '${siti.email}'), ('${budi}', 'budi@example.com');
    create schema extensions; create extension pgcrypto with schema extensions;
    create schema vault; create table vault.decrypted_secrets (name text, decrypted_secret text);
    create function vault.create_secret(secret text, name text, note text) returns void language sql as $$ insert into vault.decrypted_secrets values (name, secret) $$;
  `);
  const folder = new URL("../supabase/migrations/", import.meta.url);
  for (const file of readdirSync(folder).sort()) if (!file.includes("cron")) await db.exec(readFileSync(new URL(file, folder), "utf8"));
  vaultKey = newVaultKey();
  await createVault(andi, vaultKey);
  await createVault(siti, newVaultKey());
});

describe("a vault", () => {
  it("belongs to one person", async () => {
    expect(await as(andi, "select email from deceng_brankas_profiles")).toEqual([{ email: andi.email }]);
    const row = { ...(await wrapVaultKey(vaultKey, "x")), ...(await marksOf(newVaultKey())) };
    const names = Object.keys(row);
    const insert = `insert into deceng_brankas_profiles (id, email, ${names.join(", ")}) values ($1, $2, ${names.map((_, at) => `$${at + 3}`).join(", ")})`;
    await expect(as(andi, insert, [budi, andi.email, ...Object.values(row)])).rejects.toThrow(/row-level security/);
    await expect(as({ id: budi, email: "budi@example.com" }, insert, [budi, andi.email, ...Object.values(row)])).rejects.toThrow(/row-level security/);
  });
  it("cannot be moved to another key by an update", async () => {
    await expect(as(andi, "update deceng_brankas_profiles set key_verifier_hash = repeat('0', 64)")).rejects.toThrow(/permission denied/);
    await expect(as(andi, "update deceng_brankas_profiles set shares_made_at = null")).rejects.toThrow(/permission denied/);
  });
  it("refuses a weak derivation", async () => {
    await expect(as(andi, "update deceng_brankas_profiles set kdf_iterations = 1000")).rejects.toThrow(/check constraint/);
  });
});

describe("entries", () => {
  const insert = "insert into deceng_brankas_items (id, category, ciphertext_b64, iv_b64, unlock_date) values ($1, $2, $3, $4, $5)";
  it("hold ciphertext, and refuse a readable note", async () => {
    const key = await itemKey(vaultKey);
    const sealed = await sealItem(key, ITEM, "BANKING", { title: "Tabungan BCA" });
    await as(andi, insert, [ITEM, "BANKING", sealed.ciphertext_b64, sealed.iv_b64, null]);
    const letter = await sealItem(key, LETTER, "CAPSULE", { title: "Untuk ulang tahunmu yang ke-17" });
    await as(andi, insert, [LETTER, "CAPSULE", letter.ciphertext_b64, letter.iv_b64, "2090-01-01"]);
    const other = "10000000-0000-4000-8000-00000000000f";
    for (const note of ["Rekening BCA di laci atas", '{"title":"BCA"}', "BCA"]) await expect(as(andi, insert, [other, "BANKING", note, sealed.iv_b64, null])).rejects.toThrow(/check constraint/);
    await expect(as(andi, insert, [other, "BANKING", sealed.ciphertext_b64, sealed.iv_b64, "2090-01-01"])).rejects.toThrow(/check constraint/);
    const { rows } = await db.query<{ all: string }>("select string_agg(t::text, '') as all from deceng_brankas.vault_items t");
    expect(rows[0]!.all).not.toMatch(/BCA|ulang tahun/);
  });
  it("are private to their owner", async () => {
    expect(await as(siti, "select * from deceng_brankas_items")).toEqual([]);
    expect(await as(siti, "delete from deceng_brankas_items returning id")).toEqual([]);
    await expect(as(siti, "insert into deceng_brankas_items (id, owner_id, category, ciphertext_b64, iv_b64) values (gen_random_uuid(), $1, 'BANKING', 'AAAA', 'AAAA')", [andi.id])).rejects.toThrow(/permission denied/);
    expect(await as(andi, "select id from deceng_brankas_items order by id")).toEqual([{ id: ITEM }, { id: LETTER }]);
  });
  it("stop at 500", async () => {
    await as(siti, "insert into deceng_brankas_items (id, category, ciphertext_b64, iv_b64) select gen_random_uuid(), 'BANKING', 'AAAA', 'AAAA' from generate_series(1, 500)");
    await expect(as(siti, "insert into deceng_brankas_items (id, category, ciphertext_b64, iv_b64) values (gen_random_uuid(), 'BANKING', 'AAAA', 'AAAA')")).rejects.toThrow(/500 entries/);
  });
});

describe("the handover", () => {
  let codes: string[];
  it("starts with share 3 in escrow, where not even the owner can read it", async () => {
    expect(await statusOf(vaultKey)).toBeNull();
    const sealed = await sealItem(await itemKey(vaultKey), HEIR, "HEIR", { name: "Siti" });
    await as(andi, "insert into deceng_brankas_heirs (id, ciphertext_b64, iv_b64, share_index) values ($1, $2, $3, 2)", [HEIR, sealed.ciphertext_b64, sealed.iv_b64]);
    codes = await codesOf(vaultKey);
    await expect(as(andi, "select deceng_brankas_deposit_share('my passphrase')")).rejects.toThrow(/not a share/);
    await as(andi, "select deceng_brankas_deposit_share($1)", [codes[2]]);
    await expect(as(andi, "select deceng_brankas_deposit_share($1)", [codes[2]])).rejects.toThrow(/already has shares/);
    await expect(as(andi, "select * from deceng_brankas.escrow_shares")).rejects.toThrow(/permission denied/);
    await expect(as(andi, "select deceng_brankas.escrow_key()")).rejects.toThrow(/permission denied/);
    const { rows } = await db.query<{ all: string }>("select encode(share_ciphertext, 'escape') as all from deceng_brankas.escrow_shares");
    expect(rows[0]!.all).not.toContain(codes[2]);
  });
  it("keeps share 3 while the owner checks in, and through three reminders", async () => {
    for (const [days, status] of [[0, "ACTIVE"], [29, "ACTIVE"], [31, "WARNING"], [44, "WARNING"]] as const) {
      await daysAgo(days);
      expect(await statusOf(vaultKey)).toMatchObject({ status, share: null, full_name: "Andi" });
    }
  });
  it("releases share 3 after that, and share 2 with it opens the vault", async () => {
    await daysAgo(46);
    const answer = await statusOf(vaultKey);
    expect(answer).toMatchObject({ status: "TRIGGERED", share: codes[2] });
    const [two, three] = [decodeShare(codes[1]!), decodeShare(answer!.share!)];
    if (!two.ok || !three.ok) throw new Error("unreadable");
    const rebuilt = combineShares([two.share, three.share]);
    expect(rebuilt).toEqual(vaultKey);
    const vault = await vaultOf(rebuilt);
    const [bank, letter] = vault!.items;
    expect(await openItem(await itemKey(rebuilt), ITEM, "BANKING", { ciphertext_b64: bank!.ciphertext_b64!, iv_b64: bank!.iv_b64! })).toEqual({ title: "Tabungan BCA" });
    // The letter for a birthday to come is announced, and stays on the server.
    expect(letter).toMatchObject({ id: LETTER, ciphertext_b64: null, iv_b64: null });
    expect(letter!.unlock_date).toContain("2090");
  });
  it("tells the owner what happened, once for each event", async () => {
    await statusOf(vaultKey);
    await vaultOf(vaultKey);
    await as(null, "select deceng_brankas_tick()");
    const events = await as<{ kind: string }>(andi, "select kind from deceng_brankas_events order by id");
    expect(events.map((event) => event.kind)).toEqual(["SHARES_MADE", "SHARE_RELEASED", "VAULT_OPENED", "TRIGGERED"]);
    expect(await as(siti, "select * from deceng_brankas_events")).toEqual([]);
  });
  it("gives no ciphertext without the proof", async () => {
    expect(await vaultOf(vaultKey, "00".repeat(32))).toBeNull();
    expect(await vaultOf(vaultKey, "x")).toBeNull();
    expect(await vaultOf(newVaultKey())).toBeNull();
  });
  it("closes again when the owner checks in", async () => {
    await as(andi, "select deceng_brankas_check_in()");
    expect(await statusOf(vaultKey)).toMatchObject({ status: "ACTIVE", share: null });
    expect(await as(andi, "select share_released_at is not null as released from deceng_brankas_profiles")).toEqual([{ released: true }]);
  });
  it("can be started by the owner at once, and by nobody else", async () => {
    await expect(as(null, "select deceng_brankas_release_now()")).rejects.toThrow(/permission denied/);
    await as(andi, "select deceng_brankas_release_now()");
    expect(await statusOf(vaultKey)).toMatchObject({ status: "TRIGGERED", share: codes[2] });
    await as(andi, "select deceng_brankas_check_in()");
  });
  it("cannot be tampered with through the settings", async () => {
    await as(andi, "update deceng_brankas_heartbeats set interval_days = 60");
    expect(await as(andi, "select next_due_at = last_checkin_at + interval '60 days' as moved from deceng_brankas_heartbeats")).toEqual([{ moved: true }]);
    await expect(as(andi, "update deceng_brankas_heartbeats set status = 'ACTIVE'")).rejects.toThrow(/permission denied/);
    await expect(as(andi, "update deceng_brankas_heartbeats set interval_days = 3650")).rejects.toThrow(/check constraint/);
    await expect(as(null, "select * from deceng_brankas.by_locator('x')")).rejects.toThrow(/permission denied/);
  });
});

describe("new shares", () => {
  it("come with a new key, and the old shares open nothing any more", async () => {
    const next = newVaultKey();
    const key = await itemKey(next);
    const items = await Promise.all([[ITEM, "BANKING"], [LETTER, "CAPSULE"]].map(async ([id, category]) => ({ id, ...(await sealItem(key, id!, category!, "baru")) })));
    const heirs = [{ id: HEIR, ...(await sealItem(key, HEIR, "HEIR", "baru")) }];
    const profile = { ...(await wrapVaultKey(next, "sawah pagi kopi tenang")), ...(await marksOf(next)) };
    const codes = await codesOf(next);
    const rotate = "select deceng_brankas_rotate($1, $2, $3, $4)";
    await expect(as(andi, rotate, [profile, JSON.stringify(items.slice(1)), JSON.stringify(heirs), codes[2]])).rejects.toThrow(/changed on another device/);
    expect(await vaultOf(vaultKey)).not.toBeNull();
    await as(andi, rotate, [profile, JSON.stringify(items), JSON.stringify(heirs), codes[2]]);
    expect(await vaultOf(vaultKey)).toBeNull();
    expect(await statusOf(vaultKey)).toBeNull();
    expect((await vaultOf(next))!.items).toHaveLength(2);
    expect(await as(andi, "select share_released_at from deceng_brankas_profiles")).toEqual([{ share_released_at: null }]);
  });
});

describe("guests", () => {
  it.each(["profiles", "items", "heirs", "heartbeats", "events"])("cannot read %s", async (view) => {
    await expect(as(null, `select * from deceng_brankas_${view}`)).rejects.toThrow(/permission denied/);
  });
  it("can read the demo vault, and not change it", async () => {
    await as(null, "select record from deceng_brankas_demo");
    await expect(as(null, "delete from deceng_brankas_demo")).rejects.toThrow(/permission denied/);
    await expect(as(andi, "update deceng_brankas_demo set record = '{}'")).rejects.toThrow(/permission denied/);
  });
});

describe("removing a vault", () => {
  it("leaves nothing behind", async () => {
    await as(andi, "delete from deceng_brankas_profiles");
    for (const table of ["vault_items", "trusted_heirs", "escrow_shares", "heartbeat_configs", "handover_events"]) {
      expect((await db.query(`select 1 from deceng_brankas.${table} where owner_id = $1`, [andi.id])).rows).toEqual([]);
    }
  });
});
