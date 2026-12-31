// Draws every size of the app icon from one mark. Run it after a change to the logo: npm run icons
import { mkdirSync, writeFileSync } from "node:fs";
import sharp from "sharp";

const mark = `<path d="M 111.89 24.94 A 76 76 0 0 1 170.95 127.24" fill="none" stroke="#EAB308" stroke-width="26"/><path d="M 159.06 147.83 A 76 76 0 0 1 40.94 147.83" fill="none" stroke="#EAB308" stroke-width="26"/><path d="M 29.05 127.24 A 76 76 0 0 1 88.11 24.94" fill="none" stroke="#EAB308" stroke-width="26"/><path d="M100 72a17 17 0 0 0-8 32l-6 24h28l-6-24a17 17 0 0 0-8-32Z" fill="#F6F2E9"/>`;
/** @param {number} radius @param {number} scale share of the icon that the mark takes */
const icon = (radius, scale) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200"><rect width="200" height="200" rx="${radius}" fill="#0F121A"/><g transform="translate(${100 - 100 * scale} ${100 - 100 * scale}) scale(${scale})">${mark}</g></svg>`;
const out = new URL("../public/icons/", import.meta.url);
mkdirSync(out, { recursive: true });
writeFileSync(new URL("icon.svg", out), icon(46, 0.78));
const png = (svg, size, name) => sharp(Buffer.from(svg), { density: 1200 }).resize(size, size).png().toFile(new URL(name, out).pathname);
await png(icon(46, 0.78), 192, "icon-192.png");
await png(icon(46, 0.78), 512, "icon-512.png");
// Android and iOS cut these to their own shape, so they fill the square and keep the mark clear of the edge.
await png(icon(0, 0.62), 512, "maskable-512.png");
await png(icon(0, 0.72), 180, "apple-touch-icon.png");
