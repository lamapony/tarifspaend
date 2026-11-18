#!/usr/bin/env node
// Renders the static Open Graph image public/og.png (1200x630) with Playwright. Run once by hand: node scripts/make-og.mjs
// The image carries no figures, only the name and the question, so it never goes stale.
import { chromium } from "@playwright/test";
const bars = [1, 1, 1, 1, 1, 1, 3, 3, 3, 3, 3, 3, 3, 3, 3, 3, 3, 9, 9, 9, 9, 3, 3, 3];
const html = `<html><body style="margin:0;width:1200px;height:630px;background:#eef1f3;font-family:'IBM Plex Sans',Helvetica,Arial,sans-serif;color:#10181e;display:flex;flex-direction:column;justify-content:space-between;padding:72px;box-sizing:border-box">
<div style="font-size:40px;font-weight:600">Tarifspænd</div>
<div style="font-size:68px;font-weight:600;line-height:1.08;max-width:980px">Hvad koster en kWh hos dit netselskab, time for time?</div>
<div style="display:flex;align-items:flex-end;gap:8px;height:120px">${bars.map((b, i) => `<div style="flex:1;height:${b * 12 + 10}px;border-radius:4px;background:${i >= 17 && i < 21 ? "#eb6834" : "#f0a37f"}"></div>`).join("")}</div>
</body></html>`;
const b = await chromium.launch();
const p = await b.newPage({ viewport: { width: 1200, height: 630 } });
await p.setContent(html);
await p.screenshot({ path: new URL("../public/og.png", import.meta.url).pathname });
await b.close();
console.log("public/og.png written");
