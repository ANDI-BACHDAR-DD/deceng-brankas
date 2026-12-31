import { readFileSync } from "node:fs";
import { getDocument } from "pdfjs-dist/legacy/build/pdf.mjs";
import { beforeAll, describe, expect, it, vi } from "vitest";
import { itemKey, unwrapVaultKey } from "@/lib/crypto/vault";
import { DEMO_NAME, DEMO_PASSPHRASE } from "@/lib/demo/content";
import sealed from "@/lib/demo/sealed.json";
import type { DemoRecord } from "@/lib/demo/store";
import { binderPdf } from "@/lib/pdf/binder";
import { certificatePdf } from "@/lib/pdf/certificate";
import { openRow } from "@/lib/vault/seal";
import type { Entry } from "@/lib/vault/types";

async function pagesOf(blob: Blob): Promise<string[]> {
  const pdf = await getDocument({ data: new Uint8Array(await blob.arrayBuffer()), verbosity: 0 }).promise;
  return Promise.all(Array.from({ length: pdf.numPages }, async (_, at) => {
    const { items } = await (await pdf.getPage(at + 1)).getTextContent();
    return items.map((item) => ("str" in item ? item.str : "")).join(" ").replace(/\s+/g, " ");
  }));
}
let entries: Entry[];
beforeAll(async () => {
  vi.stubGlobal("fetch", (path: string) => Promise.resolve(new Response(readFileSync(`public${path}`))));
  const demo = sealed as DemoRecord;
  const key = await itemKey(await unwrapVaultKey(demo.profile, DEMO_PASSPHRASE));
  entries = await Promise.all(demo.items.map((row) => openRow(key, row)));
});

describe("the family binder", () => {
  it("puts people and first steps on page one, then every entry, then the checklist", async () => {
    const pages = await pagesOf(await binderPdf(entries, DEMO_NAME, "id", new Date("2026-12-31T03:00:00Z")));
    expect(pages).toHaveLength(6);
    for (const part of ["Map keluarga", "31 Desember 2026", "Sari Wulandari", "+62 812-0000-2210", "Penicillin"]) expect(pages[0]).toContain(part);
    const all = pages.join(" ");
    for (const part of ["BCA salary account", "Rp 38.500.000", "Prudential life insurance", "House in Sleman (SHM)", "Ya, pinjaman dilunasi asuransi", "Halaman 6 dari 6"]) expect(all).toContain(part);
    expect(pages[5]).toContain("Daftar periksa dokumen asli");
  });
  it("lists the letters without their words, and never prints a share", async () => {
    const all = (await pagesOf(await binderPdf(entries, DEMO_NAME, "en"))).join(" ");
    expect(all).toContain("For Nala, on her 17th birthday");
    expect(all).toContain("Opens on 17 August 2038");
    expect(all).not.toMatch(/gudeg|thank-you notes/);
    const { shares } = entries.find((entry) => entry.category === "SETTINGS")!.content as { shares: string[] };
    for (const share of shares) expect(all).not.toContain(share.slice(0, 9));
  });
  it("breaks pages for a long vault, and drops signs that the font lacks", async () => {
    const bank = entries.find((entry) => entry.category === "BANKING")!;
    const many = Array.from({ length: 30 }, (_, at) => ({ ...bank, id: String(at), content: { ...bank.content, title: `Rekening ${at + 1} 📁` } }) as Entry);
    const pages = await pagesOf(await binderPdf(many, DEMO_NAME, "id"));
    expect(pages.length).toBeGreaterThan(8);
    for (let at = 1; at <= 30; at += 1) expect(pages.join(" ")).toMatch(new RegExp(`Rekening ${at}(?!\\d)`));
  });
});

describe("the certificate", () => {
  it("fits on one sheet, with every group of the code in order", async () => {
    const groups = Array.from({ length: 19 }, (_, at) => `Z${String(at).padStart(3, "0")}`);
    const pages = await pagesOf(await certificatePdf({ index: 1, code: groups.join("-"), link: `https://deceng-brankas.vercel.app/emergency-unlock#${groups.join("")}`, owner: DEMO_NAME, keeper: DEMO_NAME, fingerprint: "0A1B 2C3D 4E5F 6071", madeAt: "2026-12-31T00:00:00Z" }));
    expect(pages).toHaveLength(1);
    expect(pages[0]!.match(/Z\d{3}/g)).toEqual(groups);
    for (const part of ["Share 1 of 3", "0A1B 2C3D 4E5F 6071", "Jangan pernah mengirim dua bagian"]) expect(pages[0]).toContain(part);
  });
});
