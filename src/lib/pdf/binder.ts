import { formatRupiah } from "@/lib/format";
import { isAsset, isLetter, PILLARS, type Asset, type Entry, type Medical, type Pillar } from "@/lib/vault/types";
import { drawSeal, GOLD, INK, LINE, MARGIN, newDocument, printable, SOFT, write } from "./document";

export type Language = "en" | "id";

interface Words {
  title: string;
  of: (name: string) => string;
  made: string;
  private: string;
  first: string;
  steps: string[];
  contacts: string;
  medical: string;
  blood: string;
  allergies: string;
  conditions: string;
  medications: string;
  insurance: string;
  papers: string;
  papersAbout: string;
  noPlace: string;
  letters: string;
  lettersAbout: string;
  letterFor: string;
  opens: { EMERGENCY: string; DATE: (date: string) => string };
  pillars: Record<Pillar, string>;
  kinds: Record<string, string>;
  fields: Record<Exclude<keyof Asset, "title" | "kind">, string>;
  cover: { YES: string; NO: string };
  page: (at: number, all: number) => string;
  locale: string;
}

export const WORDS: Record<Language, Words> = {
  en: {
    title: "Family binder", of: (name) => `For the family of ${name}`, made: "Printed on",
    private: "This document can be read by anybody who holds it. Keep it in a fireproof folder, and shred the old one when you print a new one.",
    first: "The first things to do",
    steps: [
      "Take your time. Nothing in this binder has to be done today, except calling the people below.",
      "Ask for the death certificate (akta kematian) at Dukcapil, with several certified copies. Almost every step needs one.",
      "Get a statement of heirs (surat keterangan ahli waris) from the village office, a notary or the religious court.",
      "Call the insurance agents first. Policies have deadlines, and some loans are paid off by insurance.",
      "Don't pay a loan before you know whether credit life insurance covers it.",
    ],
    contacts: "People to call", medical: "Medical information", blood: "Blood type", allergies: "Allergies", conditions: "Conditions", medications: "Medicines", insurance: "Insurance number",
    papers: "Checklist of original papers", papersAbout: "Tick each paper when you have it in your hands.", noPlace: "No place written down",
    letters: "Letters", lettersAbout: "These letters are in the vault. They are not printed here, so that each reaches only the person it was written for.", letterFor: "For",
    opens: { EMERGENCY: "Opens with the vault", DATE: (date) => `Opens on ${date}` },
    pillars: { BANKING: "Money and accounts", INSURANCE: "Insurance and protection", PROPERTY: "Property and papers", LIABILITIES: "Debts and receivables" },
    kinds: { ACCOUNT: "Bank account", DEPOSIT: "Time deposit", INVESTMENT: "Investment", EWALLET: "E-wallet", CRYPTO: "Crypto", BPJS_KES: "BPJS Kesehatan", BPJS_TK: "BPJS Ketenagakerjaan", LIFE: "Life insurance", HEALTH: "Health insurance", LAND: "Land or house", VEHICLE: "Vehicle", SAFE: "Safe or deposit box", MORTGAGE: "Mortgage", VEHICLE_LOAN: "Vehicle loan", CREDIT: "Loan", RECEIVABLE: "Owed to us", OTHER: "Other" },
    fields: { institution: "Bank or company", number: "Number", holder: "Name on it", value: "Amount", contact: "Contact", location: "Where the original is", steps: "What to do", creditLife: "Credit life insurance", notes: "Notes" },
    cover: { YES: "Yes, it pays off the loan. Claim it.", NO: "No, the loan has to be paid." },
    page: (at, all) => `Page ${at} of ${all}`, locale: "en-GB",
  },
  id: {
    title: "Map keluarga", of: (name) => `Untuk keluarga ${name}`, made: "Dicetak pada",
    private: "Dokumen ini bisa dibaca siapa pun yang memegangnya. Simpan di map tahan api, dan hancurkan cetakan lama saat Anda mencetak yang baru.",
    first: "Yang perlu dilakukan lebih dulu",
    steps: [
      "Tidak perlu terburu-buru. Hari ini cukup hubungi orang-orang di bawah ini.",
      "Urus akta kematian di Dukcapil dan minta beberapa salinan legalisir. Hampir setiap langkah memerlukannya.",
      "Urus surat keterangan ahli waris di kelurahan, notaris, atau pengadilan agama.",
      "Hubungi agen asuransi lebih dulu. Polis punya batas waktu klaim, dan sebagian pinjaman dilunasi oleh asuransi.",
      "Jangan membayar cicilan sebelum tahu apakah asuransi jiwa kredit menanggungnya.",
    ],
    contacts: "Orang yang dihubungi", medical: "Informasi medis", blood: "Golongan darah", allergies: "Alergi", conditions: "Kondisi medis", medications: "Obat rutin", insurance: "Nomor asuransi",
    papers: "Daftar periksa dokumen asli", papersAbout: "Beri tanda centang setelah dokumennya ada di tangan Anda.", noPlace: "Tempatnya belum dicatat",
    letters: "Surat", lettersAbout: "Surat-surat ini ada di dalam brankas dan sengaja tidak dicetak, supaya hanya sampai kepada penerimanya.", letterFor: "Untuk",
    opens: { EMERGENCY: "Terbuka bersama brankas", DATE: (date) => `Terbuka pada ${date}` },
    pillars: { BANKING: "Uang dan rekening", INSURANCE: "Asuransi dan perlindungan", PROPERTY: "Harta dan surat berharga", LIABILITIES: "Utang dan piutang" },
    kinds: { ACCOUNT: "Rekening bank", DEPOSIT: "Deposito", INVESTMENT: "Investasi", EWALLET: "Dompet digital", CRYPTO: "Kripto", BPJS_KES: "BPJS Kesehatan", BPJS_TK: "BPJS Ketenagakerjaan", LIFE: "Asuransi jiwa", HEALTH: "Asuransi kesehatan", LAND: "Tanah atau rumah", VEHICLE: "Kendaraan", SAFE: "Brankas atau safe deposit box", MORTGAGE: "KPR", VEHICLE_LOAN: "Kredit kendaraan", CREDIT: "Pinjaman", RECEIVABLE: "Piutang", OTHER: "Lainnya" },
    fields: { institution: "Bank atau perusahaan", number: "Nomor", holder: "Atas nama", value: "Nilai", contact: "Kontak", location: "Letak dokumen asli", steps: "Yang perlu dilakukan", creditLife: "Asuransi jiwa kredit", notes: "Catatan" },
    cover: { YES: "Ya, pinjaman dilunasi asuransi. Ajukan klaim.", NO: "Tidak, pinjaman tetap harus dibayar." },
    page: (at, all) => `Halaman ${at} dari ${all}`, locale: "id-ID",
  },
};

const ORDER = ["institution", "number", "holder", "value", "creditLife", "contact", "location", "steps", "notes"] as const;
export function assetRows(asset: Asset, words: Words): [string, string][] {
  return ORDER.flatMap((key): [string, string][] => {
    if (key === "value") return asset.value === null ? [] : [[words.fields.value, formatRupiah(asset.value)]];
    if (key === "creditLife") return asset.creditLife && asset.kind !== "RECEIVABLE" ? [[words.fields.creditLife, words.cover[asset.creditLife]]] : [];
    return asset[key].trim() ? [[words.fields[key], printable(asset[key])]] : [];
  });
}

/** The whole vault on paper, made in the memory of the browser. */
export async function binderPdf(entries: readonly Entry[], fullName: string, language: Language, now = new Date()): Promise<Blob> {
  const words = WORDS[language];
  const [pdf, { autoTable }] = await Promise.all([newDocument(`${words.title}, ${fullName}`), import("jspdf-autotable")]);
  const date = (value: Date) => new Intl.DateTimeFormat(words.locale, { day: "numeric", month: "long", year: "numeric" }).format(value);
  const bottom = 297 - 22;
  let y = 0;
  const room = (needed: number) => {
    if (y + needed <= bottom) return;
    pdf.addPage();
    y = 26;
  };
  const heading = (text: string, about?: string) => {
    room(34);
    y = write(pdf, text, MARGIN, y, { size: 16, bold: true }) + 0.5;
    if (about) y = write(pdf, about, MARGIN, y, { size: 9.5, color: SOFT }) + 1;
    pdf.setDrawColor(...GOLD);
    pdf.setLineWidth(0.5);
    pdf.line(MARGIN, y - 1.5, MARGIN + 14, y - 1.5);
    y += 7;
  };
  type Row = [string, string];
  const table = (rows: Row[], options: { columns?: [number, number]; boxes?: boolean } = {}) => {
    const [first, second] = options.columns ?? [46, 128];
    autoTable(pdf, {
      startY: y, body: rows, theme: "plain", margin: { left: MARGIN, right: MARGIN, top: 26, bottom: 24 }, rowPageBreak: "avoid",
      styles: { font: "Inter", fontSize: 10, textColor: INK, cellPadding: { top: 1.7, bottom: 1.7, left: options.boxes ? 8 : 0, right: 3 }, lineColor: LINE, lineWidth: { bottom: 0.2 }, overflow: "linebreak", valign: "top" },
      columnStyles: { 0: options.boxes ? { cellWidth: first, fontStyle: "bold" } : { cellWidth: first, textColor: SOFT }, 1: { cellWidth: second, cellPadding: { top: 1.7, bottom: 1.7, left: 0, right: 0 } } },
      didDrawCell: (data) => {
        if (!options.boxes || data.column.index !== 0) return;
        pdf.setDrawColor(...SOFT);
        pdf.setLineWidth(0.35);
        pdf.rect(data.cell.x + 0.5, data.cell.y + 1.9, 4, 4);
      },
      didDrawPage: (data) => {
        y = data.cursor?.y ?? y;
      },
    });
    y = (pdf as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 8;
  };

  // The first page has to help somebody who is not calm.
  drawSeal(pdf, MARGIN + 9, 31, 8);
  write(pdf, words.title, MARGIN + 25, 30, { size: 25, bold: true });
  write(pdf, words.of(fullName), MARGIN + 25, 38, { size: 12, color: SOFT });
  y = write(pdf, `${words.made} ${date(now)}. ${words.private}`, MARGIN, 52, { size: 9.5, color: SOFT }) + 6;
  heading(words.first);
  words.steps.forEach((step, at) => {
    write(pdf, String(at + 1), MARGIN, y, { bold: true, color: GOLD, size: 12 });
    y = write(pdf, step, MARGIN + 9, y, { width: 165, size: 10.5 }) + 2.2;
  });
  y += 5;

  const medical = entries.find((entry) => entry.category === "MEDICAL")?.content as Medical | undefined;
  const people = medical?.contacts.filter((contact) => contact.name || contact.phone) ?? [];
  if (people.length > 0) {
    heading(words.contacts);
    table(people.map((contact): Row => [contact.relationship || "", `${contact.name}  ${contact.phone}`]));
  }
  if (medical) {
    const rows = ([[words.blood, medical.bloodType], [words.allergies, medical.allergies], [words.conditions, medical.conditions], [words.medications, medical.medications], [words.insurance, medical.insuranceId]] as Row[]).filter(([, value]) => value.trim());
    if (rows.length > 0) {
      heading(words.medical);
      table(rows);
    }
  }

  const assets = entries.filter(isAsset);
  for (const pillar of PILLARS) {
    const mine = assets.filter((entry) => entry.category === pillar);
    if (mine.length === 0) continue;
    pdf.addPage();
    y = 28;
    heading(words.pillars[pillar]);
    for (const { content } of mine) {
      room(40);
      y = write(pdf, content.title, MARGIN, y, { size: 12.5, bold: true });
      y = write(pdf, words.kinds[content.kind] ?? words.kinds.OTHER!, MARGIN, y, { size: 9.5, color: GOLD }) - 1.5;
      table(assetRows(content, words));
    }
  }

  const papers = assets.filter((entry) => entry.category === "PROPERTY" || entry.content.location.trim());
  if (papers.length > 0) {
    pdf.addPage();
    y = 28;
    heading(words.papers, words.papersAbout);
    table(papers.map(({ content }): Row => [content.title, printable(content.location) || words.noPlace]), { boxes: true, columns: [66, 108] });
  }
  const letters = entries.filter(isLetter);
  if (letters.length > 0) {
    heading(words.letters, words.lettersAbout);
    table(letters.map(({ content }): Row => [`${words.letterFor} ${content.recipient}`, `${printable(content.title)}. ${content.release === "DATE" && content.date ? words.opens.DATE(date(new Date(`${content.date}T00:00:00`))) : words.opens.EMERGENCY}.`]));
  }

  const pages = pdf.getNumberOfPages();
  for (let page = 1; page <= pages; page += 1) {
    pdf.setPage(page);
    write(pdf, `${words.title}, ${fullName}`, MARGIN, 285, { size: 8.5, color: SOFT });
    write(pdf, words.page(page, pages), 210 - MARGIN, 285, { size: 8.5, color: SOFT, align: "right" });
  }
  return pdf.output("blob");
}
