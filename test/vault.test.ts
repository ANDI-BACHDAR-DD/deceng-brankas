import { beforeEach, describe, expect, it, vi } from "vitest";
import { fromBase64, toHex } from "@/lib/crypto/bytes";
import { itemKey, unwrapVaultKey, verifierOf } from "@/lib/crypto/vault";
import { DEMO_ASSETS, DEMO_LETTERS, DEMO_MEDICAL, DEMO_PASSPHRASE } from "@/lib/demo/content";
import sealed from "@/lib/demo/sealed.json";
import { demoBackend, demoDesk, resetDemo, skipDays, type DemoRecord } from "@/lib/demo/store";
import { beatAt, calendarFile } from "@/lib/vault/heartbeat";
import { CHECKS, readinessOf } from "@/lib/vault/readiness";
import { rotateVault } from "@/lib/vault/rotation";
import { joinShares, makeShares, openHeir, openRow, sealRow } from "@/lib/vault/seal";
import { EMPTY_ASSET, isAsset, type Asset, type AssetEntry, type HeartbeatRow, type Pillar } from "@/lib/vault/types";

const demo = sealed as DemoRecord;
const openDemo = async () => {
  const vaultKey = await unwrapVaultKey(demo.profile, DEMO_PASSPHRASE);
  const key = await itemKey(vaultKey);
  return { vaultKey, key, entries: await Promise.all(demo.items.map((row) => openRow(key, row))), heirs: await Promise.all(demo.heirs.map((row) => openHeir(key, row))) };
};

beforeEach(async () => {
  await resetDemo();
});

describe("the demo vault", () => {
  it("opens with the passphrase on the site, and holds the invented family", async () => {
    const { entries, heirs } = await openDemo();
    expect(entries.filter(isAsset).map((entry) => entry.content)).toEqual(DEMO_ASSETS.map((asset) => asset.content));
    expect(entries.filter((entry) => entry.category === "CAPSULE").map((entry) => entry.content)).toEqual(DEMO_LETTERS);
    expect(entries.find((entry) => entry.category === "MEDICAL")?.content).toEqual(DEMO_MEDICAL);
    expect(heirs.map((heir) => heir.name)).toEqual(["Sari Wulandari", "Dimas Pratama"]);
  });
  it("shows the server nothing but ciphertext", () => {
    const seen = JSON.stringify(demo);
    for (const word of ["BCA", "Mandiri", "Prudential", "Sari", "laci", "blue folder", DEMO_PASSPHRASE, "Penicillin"]) {
      expect(seen).not.toContain(word);
      expect(demo.items.some((item) => new TextDecoder().decode(fromBase64(item.ciphertext_b64)).includes(word))).toBe(false);
    }
  });
});

describe("shares of a vault", () => {
  it("open it in every pair, in any order", async () => {
    const { vaultKey } = await openDemo();
    const codes = await makeShares(vaultKey);
    for (const [a, b] of [[0, 1], [0, 2], [1, 2], [2, 1], [2, 0], [1, 0]] as const) {
      const joined = await joinShares(codes[a], codes[b]);
      expect(joined.ok && toHex(joined.vaultKey)).toBe(toHex(vaultKey));
    }
  });
  it("say what is wrong with a pair", async () => {
    const { vaultKey } = await openDemo();
    const [codes, older] = await Promise.all([makeShares(vaultKey), makeShares(vaultKey)]);
    const other = await makeShares(crypto.getRandomValues(new Uint8Array(32)));
    expect(await joinShares(codes[0], codes[0])).toMatchObject({ ok: false, problem: expect.stringContaining("Both are share 1") as string });
    expect(await joinShares(codes[0], other[1])).toMatchObject({ ok: false, problem: expect.stringContaining("different vaults") as string });
    expect(await joinShares(codes[0], older[1])).toMatchObject({ ok: false, problem: expect.stringContaining("older set") as string });
    expect(await joinShares(codes[0], "AB")).toMatchObject({ ok: false, problem: expect.stringContaining("Second share: 74 characters") as string });
  });
});

describe("the handover in the demo", () => {
  it("runs from silence to an open vault", async () => {
    const { vaultKey, entries } = await openDemo();
    const settings = entries.find((entry) => entry.category === "SETTINGS")!.content as { shares: string[] };
    const locator = await import("@/lib/crypto/vault").then(({ locatorOf }) => locatorOf(vaultKey)).then(toHex);
    expect(await demoDesk.status(locator)).toMatchObject({ status: "ACTIVE", share: null });
    await skipDays(25);
    expect(await demoDesk.status(locator)).toMatchObject({ status: "WARNING", share: null });
    await skipDays(15);
    const { share } = (await demoDesk.status(locator))!;
    const joined = await joinShares(settings.shares[1]!, share!);
    if (!joined.ok) throw new Error(joined.problem);
    const vault = await demoDesk.vault(toHex(joined.locator), toHex(await verifierOf(joined.vaultKey)));
    expect(vault!.items).toHaveLength(9);
    expect(vault!.items.filter((item) => item.ciphertext_b64 === null).map((item) => item.unlock_date?.slice(0, 4))).toEqual(["2038"]);
    expect(await demoDesk.vault(toHex(joined.locator), "00".repeat(32))).toBeNull();
    const events = (await demoBackend.load())!.events.map((event) => event.kind);
    expect(events.slice(0, 3)).toEqual(["VAULT_OPENED", "SHARE_RELEASED", "TRIGGERED"]);
  });
  it("new shares lock out the old ones", async () => {
    const { entries, heirs, vaultKey } = await openDemo();
    const old = await makeShares(vaultKey);
    const next = await rotateVault(entries, heirs, "sawah pagi kopi tenang");
    await demoBackend.rotate(next.envelope);
    const record = (await demoBackend.load())!;
    const key = await itemKey(await unwrapVaultKey(record.profile, "sawah pagi kopi tenang"));
    const again = await Promise.all(record.items.map((row) => openRow(key, row)));
    expect(again.filter((entry) => entry.category !== "SETTINGS").map((entry) => entry.content)).toEqual(entries.filter((entry) => entry.category !== "SETTINGS").map((entry) => entry.content));
    expect((again.find((entry) => entry.category === "SETTINGS")!.content as { shares: string[] }).shares).toEqual(next.shares);
    const joined = await joinShares(old[0], old[1]);
    if (!joined.ok) throw new Error(joined.problem);
    expect(await demoDesk.status(toHex(joined.locator))).toBeNull();
    await expect(openRow(await itemKey(joined.vaultKey), record.items[0]!)).rejects.toThrow();
  });
});

describe("letters", () => {
  it("carry their date in readable form only when they have one", async () => {
    const { key } = await openDemo();
    const letter = { title: "a", recipient: "b", body: "c", release: "DATE", date: "2038-08-17" } as const;
    expect((await sealRow(key, "x", "CAPSULE", letter)).unlock_date).toBe(new Date("2038-08-17T00:00:00").toISOString());
    expect((await sealRow(key, "x", "CAPSULE", { ...letter, release: "EMERGENCY" })).unlock_date).toBeNull();
  });
});

describe("the heartbeat", () => {
  const start = Date.parse("2026-01-01T00:00:00Z");
  const row: HeartbeatRow = { interval_days: 30, grace_days: 15, last_checkin_at: new Date(start).toISOString(), next_due_at: "", status: "ACTIVE", triggered_at: null };
  const after = (days: number) => beatAt(row, start + days * 86_400_000);
  it.each([[0, "ACTIVE", 0, 30], [29.5, "ACTIVE", 0, 1], [30, "WARNING", 1, 15], [35, "WARNING", 2, 10], [40, "WARNING", 3, 5], [44.9, "WARNING", 3, 1], [45, "TRIGGERED", 3, 0]] as const)("after %d days is %s with reminder %i", (days, status, reminder, daysLeft) => {
    expect(after(days)).toMatchObject({ status, reminder, daysLeft });
  });
  it("puts itself into a calendar", () => {
    const file = calendarFile(row, "https://deceng-brankas.vercel.app/dashboard/handover");
    expect(file).toContain("DTSTART;VALUE=DATE:20260129");
    expect(file).toContain("RRULE:FREQ=DAILY;INTERVAL=30");
    expect(file.split("\r\n").every((line) => line.length <= 150)).toBe(true);
  });
});

describe("the readiness score", () => {
  let id = 0;
  const entry = (category: Pillar, parts: Partial<Asset>): AssetEntry => ({ id: String((id += 1)), category, content: { ...EMPTY_ASSET, ...parts }, createdAt: "", updatedAt: "" });
  it("starts at zero and asks for the basics of every pillar first", () => {
    const { percent, next } = readinessOf([], []);
    expect(percent).toBe(0);
    expect(new Set(next.slice(0, 4).map((check) => check.pillar)).size).toBe(4);
    expect(next).toHaveLength(CHECKS.length);
  });
  it("reaches 100 for a family without a house, a car or a loan", () => {
    const skips = CHECKS.filter((check) => check.skip && !["ins-bpjs-kes"].includes(check.id)).map((check) => check.id);
    const entries = [entry("BANKING", { kind: "ACCOUNT", steps: "a" }), entry("INSURANCE", { kind: "BPJS_KES", steps: "a" })];
    expect(readinessOf(entries, skips)).toMatchObject({ percent: 100, next: [] });
  });
  it("counts quality, not only presence", () => {
    const before = readinessOf([entry("PROPERTY", { kind: "LAND" })], []).pillars[2]!.score;
    const later = readinessOf([entry("PROPERTY", { kind: "LAND", location: "Laci atas" })], []).pillars[2]!.score;
    expect([before, later]).toEqual([1 / 3, 2 / 3]);
  });
  it("does not ask about insurance cover when the only entry is money owed to you", () => {
    const [, , , debts] = readinessOf([entry("LIABILITIES", { kind: "RECEIVABLE" })], ["debt-loan"]).pillars;
    expect(debts!.score).toBe(1);
  });
  it("shows the demo family well on its way", async () => {
    const { entries } = await openDemo();
    expect(readinessOf(entries.filter(isAsset), []).percent).toBe(71);
  });
});

vi.stubGlobal("localStorage", undefined);

