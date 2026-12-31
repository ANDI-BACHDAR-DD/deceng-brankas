import type { jsPDF as JsPdf } from "jspdf";
import { toBase64 } from "@/lib/crypto/bytes";

export const INK: [number, number, number] = [32, 27, 17];
export const SOFT: [number, number, number] = [104, 95, 76];
export const GOLD: [number, number, number] = [168, 118, 8];
export const LINE: [number, number, number] = [222, 212, 190];
export const MARGIN = 18;

let fonts: Promise<[string, string]> | null = null;
/** Inter from this site, so that names in any Latin spelling print as they were typed. */
function loadFonts(): Promise<[string, string]> {
  fonts ??= Promise.all(["regular", "bold"].map(async (weight) => {
    const response = await fetch(`/fonts/inter-${weight}.ttf`);
    if (!response.ok) throw new Error("The font for the PDF couldn't be loaded. Check your connection and try again.");
    return toBase64(new Uint8Array(await response.arrayBuffer()));
  })).then(([regular, bold]): [string, string] => [regular!, bold!]).catch((problem: unknown) => {
    fonts = null;
    throw problem;
  });
  return fonts;
}
export async function newDocument(title: string): Promise<JsPdf> {
  const [{ jsPDF }, [regular, bold]] = await Promise.all([import("jspdf"), loadFonts()]);
  const pdf = new jsPDF({ unit: "mm", format: "a4", compress: true });
  pdf.addFileToVFS("inter-regular.ttf", regular);
  pdf.addFont("inter-regular.ttf", "Inter", "normal");
  pdf.addFileToVFS("inter-bold.ttf", bold);
  pdf.addFont("inter-bold.ttf", "Inter", "bold");
  pdf.setFont("Inter", "normal");
  pdf.setProperties({ title, creator: "Deceng Brankas" });
  return pdf;
}
/** Emoji and other signs that the font lacks would print as boxes. */
export const printable = (text: string): string => text.replace(/[\u{1F000}-\u{1FFFF}\u{2600}-\u{27BF}\u{FE0F}\u{200D}]/gu, "").replace(/\t/g, "  ").trim();

export function write(pdf: JsPdf, text: string, x: number, y: number, options: { size?: number; bold?: boolean; color?: [number, number, number]; width?: number; leading?: number; align?: "left" | "center" | "right" } = {}): number {
  const { size = 10.5, bold = false, color = INK, width = 210 - MARGIN * 2, leading = 1.45, align = "left" } = options;
  pdf.setFont("Inter", bold ? "bold" : "normal");
  pdf.setFontSize(size);
  pdf.setTextColor(...color);
  const lines = pdf.splitTextToSize(printable(text), width) as string[];
  const step = (size * leading) / 2.835;
  lines.forEach((line, at) => pdf.text(line, x, y + at * step, { align }));
  return y + lines.length * step;
}
/** The three pieces of the seal, drawn as lines so that they stay sharp on paper. */
export function drawSeal(pdf: JsPdf, x: number, y: number, radius: number, lit?: number): void {
  pdf.setLineWidth(radius * 0.26);
  pdf.setLineCap("butt");
  for (let piece = 0; piece < 3; piece += 1) {
    pdf.setDrawColor(...(lit === undefined || lit === piece + 1 ? GOLD : LINE));
    const from = piece * 120 + 6;
    const points = Array.from({ length: 37 }, (_, at) => {
      const angle = ((from + (at * 108) / 36 - 90) * Math.PI) / 180;
      return [x + radius * Math.cos(angle), y + radius * Math.sin(angle)] as const;
    });
    pdf.lines(points.slice(1).map(([px, py], at) => [px - points[at]![0], py - points[at]![1]]), points[0]![0], points[0]![1]);
  }
  pdf.setLineWidth(0.25);
}
