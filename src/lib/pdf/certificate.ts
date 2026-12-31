import { formatDay } from "@/lib/format";
import { drawSeal, GOLD, INK, LINE, MARGIN, newDocument, SOFT, write } from "./document";

export interface Certificate {
  index: 1 | 2;
  code: string;
  link: string;
  owner: string;
  keeper: string;
  fingerprint: string;
  madeAt: string;
}

/** One share on one sheet: readable by a phone, and by a person who has to type it. In both languages, because heirs differ. */
export async function certificatePdf({ index, code, link, owner, keeper, fingerprint, madeAt }: Certificate): Promise<Blob> {
  const [pdf, { default: QRCode }] = await Promise.all([newDocument(`Share ${index} of 3, vault of ${owner}`), import("qrcode")]);
  const right = 210 - MARGIN;
  drawSeal(pdf, MARGIN + 13, 34, 11, index);
  write(pdf, `Share ${index} of 3`, MARGIN + 34, 32, { size: 27, bold: true });
  write(pdf, `Vault of ${owner}. Kept by ${keeper}.`, MARGIN + 34, 41, { size: 11.5, color: SOFT });

  const qr = QRCode.create(link, { errorCorrectionLevel: "M" });
  const side = 58;
  const cell = side / qr.modules.size;
  pdf.setFillColor(...INK);
  for (let row = 0; row < qr.modules.size; row += 1) for (let column = 0; column < qr.modules.size; column += 1) if (qr.modules.get(row, column)) pdf.rect(MARGIN + column * cell, 60 + row * cell, cell + 0.02, cell + 0.02, "F");
  write(pdf, "Scan with a phone camera", MARGIN, 60 + side + 7, { size: 9.5, color: SOFT });

  // Nineteen groups in rows of four, with a number in front of each row to keep the place while typing.
  const groups = code.split("-");
  const left = MARGIN + side + 14;
  write(pdf, "Or type the code", left, 63, { size: 9.5, color: SOFT });
  for (let row = 0; row * 4 < groups.length; row += 1) {
    const y = 74 + row * 10.4;
    write(pdf, String(row + 1), left, y, { size: 9, color: GOLD, bold: true });
    pdf.setFont("courier", "bold");
    pdf.setFontSize(16);
    pdf.setTextColor(...INK);
    groups.slice(row * 4, row * 4 + 4).forEach((group, at) => pdf.text(group, left + 8 + at * 24, y));
  }
  write(pdf, "The code has no letters I, L, O or U.", left, 74 + 5 * 10.4 - 1, { size: 8.5, color: SOFT });

  pdf.setDrawColor(...LINE);
  pdf.setLineWidth(0.3);
  pdf.line(MARGIN, 136, right, 136);
  const half = (right - MARGIN - 10) / 2;
  const column = (x: number, title: string, parts: string[]) => {
    let y = write(pdf, title, x, 147, { size: 12, bold: true, width: half }) + 2;
    for (const part of parts) y = write(pdf, part, x, y, { size: 9.8, width: half }) + 2.6;
  };
  column(MARGIN, "What to do with this sheet", [
    index === 1 ? "Keep it where your family will look, in a safe or a fireproof folder. Don't keep it together with share 2." : "Keep it in a safe place. On its own it opens nothing and says nothing about the vault.",
    "Any two of the three shares open the vault. Share 3 is held back, and is released when the owner has not checked in for a long time.",
    "In an emergency, scan the code or open deceng-brankas.vercel.app/emergency-unlock and enter this share. The page tells you what else you need.",
    "Never send two shares in the same message.",
  ]);
  column(MARGIN + half + 10, "Yang perlu dilakukan dengan lembar ini", [
    index === 1 ? "Simpan di tempat yang akan dicari keluarga Anda, seperti brankas atau map tahan api. Jangan disimpan bersama bagian 2." : "Simpan di tempat aman. Sendirian, lembar ini tidak membuka apa pun dan tidak mengungkap isi brankas.",
    "Dua dari tiga bagian cukup untuk membuka brankas. Bagian 3 ditahan, dan baru dilepas bila pemiliknya lama tidak memberi kabar.",
    "Dalam keadaan darurat, pindai kode di atas atau buka deceng-brankas.vercel.app/emergency-unlock lalu masukkan bagian ini. Halaman itu memberi tahu apa lagi yang diperlukan.",
    "Jangan pernah mengirim dua bagian dalam pesan yang sama.",
  ]);
  pdf.line(MARGIN, 262, right, 262);
  write(pdf, `Made on ${formatDay(madeAt)}. Only shares with the same fingerprint fit together.`, MARGIN, 270, { size: 9, color: SOFT });
  write(pdf, `Vault fingerprint  ${fingerprint}`, MARGIN, 276, { size: 9.5, bold: true });
  return pdf.output("blob");
}
