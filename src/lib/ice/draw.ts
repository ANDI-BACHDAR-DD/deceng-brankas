import QRCode from "qrcode";
import type { Medical } from "@/lib/vault/types";

export type Look = "obsidian" | "ivory";
interface Paint {
  paper: [string, string];
  glow: string;
  ink: string;
  soft: string;
  gold: string;
  line: string;
  coral: string;
}
const PAINT: Record<Look, Paint> = {
  obsidian: { paper: ["#0b0d13", "#07080c"], glow: "rgba(234,179,8,0.20)", ink: "#f8f4ea", soft: "#b9b3a4", gold: "#f3c74f", line: "rgba(255,248,230,0.16)", coral: "#ff6b81" },
  ivory: { paper: ["#faf5ea", "#efe6d2"], glow: "rgba(245,176,30,0.30)", ink: "#1f1a10", soft: "#5f5642", gold: "#855704", line: "rgba(72,56,20,0.20)", coral: "#c01638" },
};
export const WALLPAPER = { width: 1170, height: 2532 } as const;
/** 85.6 by 54 mm, the size of a bank card, at 600 dots per inch. */
export const WALLET = { width: 2022, height: 1276, mm: { width: 85.6, height: 54 } } as const;

type Context = CanvasRenderingContext2D;
const font = (weight: number, size: number, family: string) => `${weight} ${size}px ${family}`;

/** Breaks a text into lines, and ends with an ellipsis when it is still too long. */
function wrap(context: Context, text: string, width: number, limit: number): string[] {
  const lines: string[] = [];
  let line = "";
  for (const word of text.replace(/\s+/g, " ").trim().split(" ")) {
    const next = line ? `${line} ${word}` : word;
    if (context.measureText(next).width <= width || !line) line = next;
    else {
      lines.push(line);
      line = word;
    }
  }
  if (line) lines.push(line);
  if (lines.length > limit) {
    lines.length = limit;
    let last = lines[limit - 1]!;
    while (last && context.measureText(`${last}…`).width > width) last = last.slice(0, -1);
    lines[limit - 1] = `${last.trimEnd()}…`;
  }
  return lines;
}
/** The largest size, up to the one asked for, at which the text fits on one line. */
function fit(context: Context, text: string, width: number, weight: number, size: number, family: string): number {
  let now = size;
  context.font = font(weight, now, family);
  while (now > 24 && context.measureText(text).width > width) {
    now -= 2;
    context.font = font(weight, now, family);
  }
  return now;
}
/** A screen has no scratches, so it needs less repair data than a card in a wallet, and gets larger squares for it. */
function drawQr(context: Context, text: string, x: number, y: number, side: number, level: "L" | "M"): void {
  const { modules } = QRCode.create(text, { errorCorrectionLevel: level });
  const quiet = 4;
  // Whole pixels, so that no square gets a grey edge.
  const cell = Math.floor(side / (modules.size + quiet * 2));
  const drawn = cell * modules.size;
  const start = { x: x + Math.round((side - drawn) / 2), y: y + Math.round((side - drawn) / 2) };
  context.fillStyle = "#ffffff";
  context.beginPath();
  context.roundRect(x, y, side, side, side * 0.055);
  context.fill();
  context.fillStyle = "#000000";
  for (let row = 0; row < modules.size; row += 1) for (let column = 0; column < modules.size; column += 1) if (modules.get(row, column)) context.fillRect(start.x + column * cell, start.y + row * cell, cell, cell);
}
/** The star of life is a registered mark, so this is a plain cross, which everybody reads as medical help. */
function drawCross(context: Context, x: number, y: number, size: number, color: string): void {
  const arm = size / 3;
  context.fillStyle = color;
  context.beginPath();
  context.roundRect(x + arm, y, arm, size, arm * 0.2);
  context.roundRect(x, y + arm, size, arm, arm * 0.2);
  context.fill();
}
function drawPaper(context: Context, width: number, height: number, paint: Paint): void {
  const paper = context.createLinearGradient(0, 0, 0, height);
  paper.addColorStop(0, paint.paper[0]);
  paper.addColorStop(1, paint.paper[1]);
  context.fillStyle = paper;
  context.fillRect(0, 0, width, height);
  const glow = context.createRadialGradient(width * 0.2, height * 0.02, 0, width * 0.2, height * 0.02, width * 1.1);
  glow.addColorStop(0, paint.glow);
  glow.addColorStop(1, "transparent");
  context.fillStyle = glow;
  context.fillRect(0, 0, width, height);
}

/** Loads the typeface of the page before anything is measured with it. */
export async function pageFont(): Promise<string> {
  const family = getComputedStyle(document.body).fontFamily;
  // The stack ends in fonts of the system, and one that is missing makes the whole promise fail. The first one is what counts.
  await Promise.allSettled([500, 600, 700, 800].map((weight) => document.fonts.load(font(weight, 40, family))));
  return family;
}

/**
 * A lock screen of 1170 by 2532 pixels. The clock and widgets of the phone take the upper third, the buttons for light and camera the
 * lowest tenth, so everything a rescuer needs stands between the two.
 */
export function drawWallpaper(context: Context, medical: Medical, code: string, look: Look, family: string): void {
  const { width, height } = WALLPAPER;
  const paint = PAINT[look];
  const left = 92;
  const inner = width - left * 2;
  context.textBaseline = "alphabetic";
  context.textAlign = "left";
  drawPaper(context, width, height, paint);

  drawCross(context, left, 948, 58, paint.coral);
  context.fillStyle = paint.coral;
  context.font = font(700, 42, family);
  context.fillText("Medical emergency card", left + 82, 992);
  context.fillStyle = paint.ink;
  const nameSize = fit(context, medical.fullName, inner, 800, 100, family);
  context.fillText(medical.fullName, left - 3, 1070 + nameSize * 0.36);

  const side = 560;
  const top = 1160;
  drawQr(context, code, left, top, side, "L");
  const x = left + side + 52;
  const column = width - left - x;
  context.fillStyle = paint.soft;
  context.font = font(500, 34, family);
  context.fillText("Blood type", x, top + 34);
  context.fillStyle = paint.ink;
  fit(context, medical.bloodType || "Unknown", column, 800, medical.bloodType ? 190 : 72, family);
  context.fillText(medical.bloodType || "Unknown", x - 6, top + (medical.bloodType ? 205 : 118));
  context.fillStyle = paint.soft;
  context.font = font(500, 34, family);
  wrap(context, "Point a phone camera at the code. It works without internet.", column, 5).forEach((line, at) => context.fillText(line, x, top + 330 + at * 47));

  let y = top + side + 74;
  const facts = ([["Allergies", medical.allergies, paint.coral], ["Conditions", medical.conditions, paint.ink], ["Medicines", medical.medications, paint.ink]] as const).filter(([, text]) => text.trim());
  for (const [label, text, color] of facts) {
    context.fillStyle = paint.soft;
    context.font = font(500, 34, family);
    context.fillText(label, left, y);
    context.fillStyle = color;
    context.font = font(700, 42, family);
    const lines = wrap(context, text, inner - 240, 1);
    lines.forEach((line) => context.fillText(line, left + 240, y));
    y += 66;
  }
  const contacts = medical.contacts.filter((contact) => contact.phone.trim());
  // Never below the buttons for light and camera, however much was written above.
  y = Math.min(y + 14, 2252 - contacts.length * 98);
  for (const contact of contacts) {
    context.fillStyle = paint.line;
    context.fillRect(left, y - 46, inner, 2);
    context.fillStyle = paint.ink;
    context.font = font(700, 42, family);
    const number = contact.phone.trim();
    const numberWidth = context.measureText(number).width;
    context.textAlign = "right";
    context.fillStyle = paint.gold;
    context.fillText(number, width - left, y + 18);
    context.textAlign = "left";
    context.fillStyle = paint.ink;
    context.font = font(600, 40, family);
    context.fillText(wrap(context, [contact.name, contact.relationship].filter((part) => part.trim()).join(", "), inner - numberWidth - 40, 1)[0] ?? "", left, y + 18);
    y += 98;
  }
}

export function drawWalletCard(context: Context, medical: Medical, code: string, look: Look, family: string): void {
  const { width, height } = WALLET;
  const paint = PAINT[look];
  const left = 92;
  context.textBaseline = "alphabetic";
  context.textAlign = "left";
  drawPaper(context, width, height, paint);
  const side = 780;
  const qrX = width - left - side;
  drawQr(context, code, qrX, 148, side, "M");
  context.fillStyle = paint.soft;
  context.font = font(500, 38, family);
  context.textAlign = "center";
  context.fillText("Scan with any phone, also offline", qrX + side / 2, 148 + side + 74);
  context.textAlign = "left";

  const inner = qrX - left - 70;
  drawCross(context, left, 118, 72, paint.coral);
  context.fillStyle = paint.coral;
  context.font = font(700, 50, family);
  context.fillText("Medical emergency card", left + 102, 172);
  context.fillStyle = paint.ink;
  const nameSize = fit(context, medical.fullName, inner, 800, 108, family);
  context.fillText(medical.fullName, left - 3, 262 + nameSize * 0.5);
  let y = 420;
  const facts = ([["Blood type", medical.bloodType || "Unknown", paint.ink], ["Allergies", medical.allergies, paint.coral], ["Conditions", medical.conditions, paint.ink], ["Medicines", medical.medications, paint.ink], ["Insurance", medical.insuranceId, paint.ink]] as const).filter(([, text]) => text.trim());
  for (const [label, text, color] of facts) {
    context.fillStyle = paint.soft;
    context.font = font(500, 40, family);
    context.fillText(label, left, y);
    context.fillStyle = color;
    context.font = font(700, 46, family);
    context.fillText(wrap(context, text, inner - 250, 1)[0] ?? "", left + 250, y);
    y += 74;
  }
  y = Math.max(y + 20, 880);
  for (const contact of medical.contacts.filter((one) => one.phone.trim())) {
    context.fillStyle = paint.line;
    context.fillRect(left, y - 50, inner, 3);
    context.fillStyle = paint.ink;
    context.font = font(600, 42, family);
    context.fillText(wrap(context, [contact.name, contact.relationship].filter((part) => part.trim()).join(", "), inner, 1)[0] ?? "", left, y + 14);
    context.fillStyle = paint.gold;
    context.font = font(700, 54, family);
    context.fillText(contact.phone.trim(), left, y + 80);
    y += 160;
  }
}

/** A4 with the card in its true size, twice, because one gets lost. */
export async function walletPdf(canvas: HTMLCanvasElement, fullName: string): Promise<Blob> {
  const { jsPDF } = await import("jspdf");
  const pdf = new jsPDF({ unit: "mm", format: "a4", compress: true });
  pdf.setProperties({ title: `Medical emergency card, ${fullName}`, creator: "Deceng Brankas" });
  const picture = canvas.toDataURL("image/png");
  const { width, height } = WALLET.mm;
  const x = (210 - width) / 2;
  pdf.setFont("helvetica", "normal");
  pdf.setFontSize(10);
  pdf.setTextColor(90, 82, 66);
  pdf.text("Print at 100 %, cut along the marks, and put one card behind your ID card.", 105, 24, { align: "center" });
  for (const y of [36, 36 + height + 16]) {
    pdf.addImage(picture, "PNG", x, y, width, height, "card");
    pdf.setDrawColor(150, 140, 120);
    pdf.setLineWidth(0.2);
    for (const [cx, sx] of [[x, -1], [x + width, 1]] as const) for (const [cy, sy] of [[y, -1], [y + height, 1]] as const) {
      pdf.line(cx + sx * 1.5, cy, cx + sx * 6, cy);
      pdf.line(cx, cy + sy * 1.5, cx, cy + sy * 6);
    }
  }
  return pdf.output("blob");
}
