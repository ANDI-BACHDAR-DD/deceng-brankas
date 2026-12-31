import jsQR from "jsqr";
import QRCode from "qrcode";
import { describe, expect, it } from "vitest";
import { DEMO_MEDICAL } from "@/lib/demo/content";
import { cardBytes, MAX_BYTES, medicalCard, medicalText, missing } from "@/lib/ice/card";
import { EMPTY_MEDICAL } from "@/lib/vault/types";

/** Draws a code the way the app does, and reads it back with another library. */
function scan(text: string, level: "L" | "M"): string | undefined {
  const { modules } = QRCode.create(text, { errorCorrectionLevel: level });
  const cell = 4;
  const side = (modules.size + 8) * cell;
  const pixels = new Uint8ClampedArray(side * side * 4).fill(255);
  for (let y = 0; y < side; y += 1) for (let x = 0; x < side; x += 1) {
    const [row, column] = [Math.floor(y / cell) - 4, Math.floor(x / cell) - 4];
    if (row >= 0 && column >= 0 && row < modules.size && column < modules.size && modules.get(row, column)) pixels.set([0, 0, 0], (y * side + x) * 4);
  }
  return jsQR(pixels, side, side)?.data;
}

describe("the medical card", () => {
  it("survives the way through a QR code, on a screen and on paper", () => {
    for (const text of [medicalCard(DEMO_MEDICAL), medicalText(DEMO_MEDICAL)]) for (const level of ["L", "M"] as const) expect(scan(text, level)).toBe(text);
  });
  it("is a vCard with numbers to call, and says everything again in the note", () => {
    const lines = medicalCard(DEMO_MEDICAL).split("\r\n");
    expect(lines.slice(0, 5)).toEqual(["BEGIN:VCARD", "VERSION:3.0", "N:Raka Pratama;;;ICE;", "FN:ICE Raka Pratama", "item1.TEL:+6281200002210"]);
    expect(lines.at(-1)).toBe("END:VCARD");
    const note = lines.find((line) => line.startsWith("NOTE:"))!;
    for (const part of ["Blood type: O+", "Penicillin\\, peanuts", "Asthma", "Call Sari Wulandari (Wife): +62 812-0000-2210"]) expect(note).toContain(part);
  });
  it("can't be broken by what people type", () => {
    const card = medicalCard({ ...DEMO_MEDICAL, allergies: "a;b,c\\d\r\nEND:VCARD" });
    expect(card.split("\r\n").filter((line) => line === "END:VCARD")).toHaveLength(1);
    expect(card).toContain("a\\;b\\,c\\\\d\\nEND:VCARD");
  });
  it("leaves out what is empty, and says what is missing", () => {
    expect(medicalCard({ ...EMPTY_MEDICAL, fullName: "Siti" })).not.toMatch(/Allergies|TEL/);
    expect(missing(EMPTY_MEDICAL)).toEqual(["your name", "one emergency contact with a number"]);
    expect(missing(DEMO_MEDICAL)).toEqual([]);
  });
  it("stays small enough to be scanned", () => {
    expect(cardBytes(medicalCard(DEMO_MEDICAL))).toBeLessThan(MAX_BYTES);
    expect(QRCode.create("x".repeat(MAX_BYTES), { errorCorrectionLevel: "M" }).modules.size).toBeLessThanOrEqual(97);
  });
});
