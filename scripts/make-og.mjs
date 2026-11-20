#!/usr/bin/env node
// Renders the static Open Graph image public/og.png (1200x630) with Playwright. Run once by hand: node scripts/make-og.mjs
// The image carries no figures, only the name and the question, so it never goes stale.
// Brand: the approved mark (docs/brand/mark.svg, cropped to the bars) next to "Tarifspænd" in the committed Plex font.
import { chromium } from "@playwright/test";
import { readFileSync } from "node:fs";

const root = new URL("..", import.meta.url);
const font = readFileSync(new URL("src/app/fonts/IBMPlexSans-latin-var.woff2", root)).toString("base64");
const mark = readFileSync(new URL("docs/brand/mark.svg", root), "utf8")
  .replace(/viewBox="[^"]*"/, 'viewBox="472 562 1104 930"')
  .replace(/width="512" height="512"/, 'height="54" width="64"');

const bars = [1, 1, 1, 1, 1, 1, 3, 3, 3, 3, 3, 3, 3, 3, 3, 3, 3, 9, 9, 9, 9, 3, 3, 3];
const html = `<html><head><style>@font-face{font-family:Plex;src:url(data:font/woff2;base64,${font}) format("woff2");font-weight:100 700}</style></head>
<body style="margin:0;width:1200px;height:630px;background:#eef1f3;font-family:Plex,sans-serif;color:#10181e;display:flex;flex-direction:column;justify-content:space-between;padding:72px;box-sizing:border-box">
<div style="display:flex;align-items:baseline;gap:20px;font-size:60px;font-weight:600;letter-spacing:-0.01em">${mark}Tarifspænd</div>
<div style="font-size:68px;font-weight:600;line-height:1.08;max-width:980px">Hvad koster en kWh hos dit netselskab, time for time?</div>
<div style="display:flex;align-items:flex-end;gap:8px;height:120px">${bars.map((b, i) => `<div style="flex:1;height:${b * 12 + 10}px;border-radius:4px;background:${i >= 17 && i < 21 ? "#eb6834" : "#f0a37f"}"></div>`).join("")}</div>
</body></html>`;
const b = await chromium.launch();
const p = await b.newPage({ viewport: { width: 1200, height: 630 } });
await p.setContent(html);
await p.evaluate(() => document.fonts.ready);
await p.screenshot({ path: new URL("public/og.png", root).pathname });
await b.close();
console.log("public/og.png written");
