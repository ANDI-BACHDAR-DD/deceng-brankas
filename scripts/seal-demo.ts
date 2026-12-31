// Encrypts the demo family with the code of the app, and writes what the server may see of it: once for the app, so that the demo also
// opens offline, and once as a migration. Run it after a change to src/lib/demo/content.ts: npm run demo
import { randomUUID } from "node:crypto";
import { writeFileSync } from "node:fs";
import { itemKey, marksOf, newVaultKey, wrapVaultKey } from "../src/lib/crypto/vault";
import { DEMO_ASSETS, DEMO_HEIRS, DEMO_LETTERS, DEMO_MEDICAL, DEMO_NAME, DEMO_PASSPHRASE } from "../src/lib/demo/content";
import type { DemoRecord } from "../src/lib/demo/store";
import { makeShares, sealHeir, sealRow } from "../src/lib/vault/seal";
import type { Category, Contents, ItemRow } from "../src/lib/vault/types";

const START = Date.parse("2026-12-31T01:00:00Z");
const vaultKey = newVaultKey();
const key = await itemKey(vaultKey);
const [one, two, three] = await makeShares(vaultKey);
const items: ItemRow[] = [];
async function put<C extends Category>(category: C, content: Contents[C]) {
  const at = new Date(START + items.length * 60_000).toISOString();
  items.push({ ...(await sealRow(key, randomUUID(), category, content)), created_at: at, updated_at: at });
}
for (const { category, content } of DEMO_ASSETS) await put(category, content);
for (const letter of DEMO_LETTERS) await put("CAPSULE", letter);
await put("MEDICAL", DEMO_MEDICAL);
await put("SETTINGS", { notApplicable: [], shares: [one, two] });

const at = new Date(START).toISOString();
const record: DemoRecord = {
  profile: { full_name: DEMO_NAME, ...(await wrapVaultKey(vaultKey, DEMO_PASSPHRASE)), ...(await marksOf(vaultKey)), shares_made_at: at, share_released_at: null, created_at: at },
  items,
  heirs: await Promise.all(DEMO_HEIRS.map(async (heir) => ({ ...(await sealHeir(key, randomUUID(), heir)), share_index: heir.shareIndex, created_at: at }))),
  heartbeat: { interval_days: 30, grace_days: 15, last_checkin_at: at, next_due_at: new Date(START + 30 * 86_400_000).toISOString(), status: "ACTIVE", triggered_at: null },
  events: [{ kind: "SHARES_MADE", created_at: at }],
  escrow: three,
};
const json = JSON.stringify(record);
const root = new URL("..", import.meta.url);
writeFileSync(new URL("src/lib/demo/sealed.json", root), `${JSON.stringify(record, null, 2)}\n`);
writeFileSync(
  new URL("supabase/migrations/0006_deceng_brankas_demo.sql", root),
  `-- Written by scripts/seal-demo.ts. An invented family, encrypted with the passphrase that is printed on the site.\ninsert into deceng_brankas.demo_vault (id, record) values (1, '${json.replaceAll("'", "''")}'::jsonb)\n  on conflict (id) do update set record = excluded.record;\n`,
);
console.log(`Sealed ${items.length} entries and ${record.heirs.length} heirs, ${json.length} characters`);
