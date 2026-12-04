#!/usr/bin/env node
// Where each reader task answer sits, in viewport heights (docs/redesign/TASKS.md). Usage: node scripts/measure-tasks.mjs http://localhost:3100
import { chromium } from "@playwright/test";
const base = process.argv[2] ?? "http://localhost:3100";
const VP = { 375: [375, 812], 768: [768, 1024], 1440: [1440, 900] };
const b = await chromium.launch();
const out = {};
for (const [w, [vw, vh]] of Object.entries(VP)) {
  const p = await (await b.newContext({ viewport: { width: vw, height: vh } })).newPage();
  const at = async (sel) => {
    const el = p.locator(sel).first();
    if (!(await el.count())) return null;
    const r = await el.evaluate((e) => { const b = e.getBoundingClientRect(); return [b.top + scrollY, b.bottom + scrollY]; });
    return `${(r[0] / vh).toFixed(2)}–${(r[1] / vh).toFixed(2)}`;
  };
  await p.goto(base + "/", { waitUntil: "networkidle" });
  out[`home ${w}`] = {
    "T1 figures": await at("[data-testid=answer-figures], dl"),
    "T1 chart": await at("[data-hour='23']"),
    "T2 per-run saving": await at("[data-testid=move-result] p"),
    "T3 gap/nettarif": await at("[data-testid=gap]") ?? ("readout " + await at("[data-figure=grid]")),
    "page height": (await p.evaluate(() => document.documentElement.scrollHeight / innerHeight)).toFixed(2),
  };
  await p.goto(base + "/netselskab/radius-elnet", { waitUntil: "networkidle" });
  out[`company ${w}`] = {
    "T1 figures": await at("[data-testid=answer-figures], dl"),
    "T1 chart": await at("[data-hour='23']"),
    "T3 gap/nettarif": await at("[data-testid=gap]") ?? ("readout " + await at("[data-figure=grid]")),
    "T5 rank": await at("[data-figure=rank]"),
    "T5 published table": await at("#perioder ~ * table, section[aria-labelledby=perioder] table"),
    "page height": (await p.evaluate(() => document.documentElement.scrollHeight / innerHeight)).toFixed(2),
  };
}
await b.close();
console.log(JSON.stringify(out, null, 1));
