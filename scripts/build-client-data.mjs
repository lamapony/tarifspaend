#!/usr/bin/env node
// Turns the committed data/*.json into one compact file the site reads at build time: public/data/app.json.
// Prices are copied unchanged. The only computation is the spot snapshot: quarter-hours -> average per clock hour
// (src/lib/spot-core.mjs). Run with: npm run data:build (also runs before `npm run build` and `npm test`).
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { gzipSync } from "node:zlib";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { checkedPeriod, dedupeByPeriod, displayRows } from "../src/lib/tariff-core.mjs";
import { hourlyProfile } from "../src/lib/spot-core.mjs";

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const load = async (f) => JSON.parse(await readFile(path.join(ROOT, "data", f), "utf8"));

const manifest = await load("manifest.json");
const { companies, asOf } = await load("companies.json");
const { tariffs, energinet } = await load("tariffs.json");
const spot = await load("spot.json");
const kommuner = await load("kommuner.json");
const crosscheck = await load("manual/crosscheck.json");
const { byer } = await load("byer.json");

const slim = (r) => ({ code: r.code, note: r.note, validFrom: r.validFrom, validTo: r.validTo, prices: r.prices });
const src = (id) => {
  const s = manifest.sources.find((x) => x.id === id);
  return { publisher: s.publisher, dataset: s.dataset, url: s.url, period: s.period, fetchedAt: s.fetchedAt, lastDataUpdate: s.lastDataUpdate ?? null };
};

const app = {
  asOf,
  sample: Boolean(manifest.sample),
  licence: manifest.licence,
  sources: { pricelist: src("pricelist"), spot: src("spot"), companies: src("companies"), kommuner: src("kommuner"), kommunenavne: src("kommunenavne"), bynavne: src("bynavne") },
  manifest: manifest.sources.map((s) => ({ id: s.id, publisher: s.publisher, dataset: s.dataset, title: s.title, url: s.url, licence: s.licence.name, licenceUrl: s.licence.url, fetchedAt: s.fetchedAt, lastDataUpdate: s.lastDataUpdate ?? null, period: s.period, rows: s.rows, kept: s.kept })),
  spot: {
    from: spot.from,
    to: spot.to,
    unit: spot.unit,
    zones: Object.fromEntries(Object.entries(spot.zones).map(([z, q]) => [z, hourlyProfile(q)])),
  },
  energinet: {
    transmission: energinet["40000"].map(slim),
    system: energinet["41000"].map(slim),
    elafgift: energinet["EA-001"].map(slim),
  },
  companies: companies.map((c) => {
    const t = tariffs[c.number];
    const rows = dedupeByPeriod(t.rows, t.codes);
    // The one period a manual price-sheet check certifies, only while its 24 prices still match DataHub.
    const cc = crosscheck[c.number];
    const checked = checkedPeriod(cc, t.rows, t.codes);
    return {
      number: c.number, name: c.name, slug: c.slug, zone: c.zone, gln: c.gln,
      checked: checked ? { code: checked.code, validFrom: checked.validFrom, validTo: checked.validTo } : null,
      crosscheck: cc ? { url: cc.url ?? null, checkedOn: cc.checkedOn ?? null, result: cc.result ?? null } : null,
      codes: t.codes, issues: c.issues,
      rows: displayRows(rows, asOf, 60).map(slim), // all upcoming rows within the fetch window, for the 52-week saving
      extras: t.extras.map(slim),
    };
  }),
  kommuner: { month: kommuner.month, list: Object.entries(kommuner.kommuner).map(([code, k]) => ({ code, name: k.name, companies: k.companies })) },
};

const out = path.join(ROOT, "public", "data");
await mkdir(out, { recursive: true });
const json = JSON.stringify(app);
await writeFile(path.join(out, "app.json"), json);
// Town -> kommune codes (Danmarks Statistik BY1) for the company box. A file of its own, loaded by the box only when a
// search finds no kommune by name, so the 1,400 names never weigh on the first load.
const towns = JSON.stringify(byer);
await writeFile(path.join(out, "towns.json"), towns);
const kb = (n) => `${(n / 1024).toFixed(1)} KB`;
console.log(`public/data/app.json: ${kb(json.length)} (${kb(gzipSync(json).length)} gzip), ${app.companies.length} companies, asOf ${asOf}`);
console.log(`public/data/towns.json: ${kb(towns.length)} (${kb(gzipSync(towns).length)} gzip), ${Object.keys(byer).length} towns`);
if (json.length > 200 * 1024) {
  console.error("public/data exceeds the 200 KB budget");
  process.exit(1);
}
