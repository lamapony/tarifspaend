#!/usr/bin/env node
// Sanity checks on the committed JSON in data/. Run with: npm run data:check
// Fails (exit 1) on anything that would put a wrong or invented number on screen.
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { checkedPeriod, checkedRow, currentRow, dedupeByPeriod, hourlyPrices, samePeriod } from "../src/lib/tariff-core.mjs";

const load = async (f) => JSON.parse(await readFile(new URL(`../data/${f}`, import.meta.url), "utf8"));
const manifest = await load("manifest.json");
const { companies, asOf } = await load("companies.json");
const { tariffs, energinet } = await load("tariffs.json");
const spot = await load("spot.json");
const kommuner = await load("kommuner.json");

const crosscheck = await load("manual/crosscheck.json");
const CEILING = 5; // DKK/kWh excl. VAT; no household grid tariff is anywhere near this
const flagged = [];
let ok = 0;

assert.match(asOf, /^\d{4}-\d{2}-\d{2}$/, "asOf date");
assert.equal(manifest.asOf, asOf, "manifest and companies share asOf");
for (const s of manifest.sources) {
  for (const k of ["publisher", "dataset", "url", "licence", "fetchedAt", "period"]) assert.ok(s[k], `manifest source ${s.id}: ${k}`);
  assert.ok(Number.isInteger(s.rows) && s.rows > 0, `manifest source ${s.id}: row count`);
}
assert.ok(companies.length >= 30, `expected at least 30 grid companies, got ${companies.length}`);
assert.equal(new Set(companies.map((c) => c.slug)).size, companies.length, "slugs are unique");
assert.ok(!companies.some((c) => /sanity/i.test(c.name) || c.number === "920"), "no test company");

for (const c of companies) {
  assert.ok(/^\d{3}$/.test(c.number), `${c.name}: grid company number`);
  // A company whose price list could not be matched by name has no GLN; it must carry an issue (shown on the site as
  // "Ingen prisliste fundet") instead of failing the whole data check.
  if (c.gln === null) assert.ok(c.issues.length > 0, `${c.name}: no GLN and not flagged`);
  else assert.ok(/^\d{13}$/.test(c.gln), `${c.name}: GLN`);
  assert.ok(["DK1", "DK2"].includes(c.zone), `${c.name}: zone DK1/DK2`);
  const t = tariffs[c.number];
  assert.ok(t, `${c.name}: tariff entry`);
  const cc = crosscheck[c.number];
  // The same rows and the same function as scripts/build-client-data.mjs, so this check and the site cannot disagree.
  const shown = dedupeByPeriod(t.rows, t.codes);
  const checked = checkedPeriod(cc, t.rows, t.codes);
  assert.equal(c.verified, Boolean(checked), `${c.name}: verified flag matches the checked period in data/manual/crosscheck.json (re-run npm run data)`);
  if (c.verified) assert.ok(c.crosscheck?.url, `${c.name}: verified needs a price-sheet URL`);
  const shadow = cc?.verified && !checked ? checkedRow(cc, t.rows) : null;
  if (shadow) {
    const kept = shown.find((r) => r.validFrom === shadow.validFrom && r.validTo === shadow.validTo);
    flagged.push(`${c.name}: the price-sheet check names code ${shadow.code}, but the site shows the same period under ${kept?.code ?? "?"} (first whitelisted code); record the check against ${kept?.code ?? "that code"}`);
  } else if (cc?.verified && !checked) flagged.push(`${c.name}: the price-sheet check of ${cc.period?.validFrom ?? "?"} no longer matches DataHub (shown as not cross-checked; re-check and update data/manual/crosscheck.json)`);
  else if (checked && !samePeriod(checked, currentRow(shown, asOf))) flagged.push(`${c.name}: the checked period ${checked.validFrom} is no longer current (current period shown as not cross-checked)`);
  for (const r of [...t.rows, ...t.extras]) {
    assert.equal(r.prices.length, 24, `${c.name} ${r.code} ${r.validFrom}: 24 price slots`);
    assert.ok(r.validFrom && (r.validTo === null || r.validTo > r.validFrom), `${c.name} ${r.code}: validity`);
  }
  for (const r of t.rows) {
    const h = hourlyPrices(r.prices);
    assert.ok(h.every((v) => v !== null), `${c.name} ${r.code} ${r.validFrom}: all 24 hours resolve to a price`);
    assert.ok(h.every((v) => v >= 0 && v < CEILING), `${c.name} ${r.code} ${r.validFrom}: prices in [0, ${CEILING})`);
  }
  const cur = currentRow(t.rows, asOf);
  const covering = t.rows.filter((r) => r.validFrom <= asOf && (r.validTo === null || asOf < r.validTo));
  if (!cur) {
    assert.ok(c.issues.length > 0, `${c.name}: no current C tariff and not flagged`);
    flagged.push(`${c.name}: ${c.issues.join("; ")}`);
    continue;
  }
  // Exactly one current tariff: all covering rows with the newest ValidFrom must agree.
  const newest = covering.filter((r) => r.validFrom === cur.validFrom);
  assert.ok(newest.every((r) => JSON.stringify(hourlyPrices(r.prices)) === JSON.stringify(hourlyPrices(cur.prices))), `${c.name}: one current tariff`);
  if (hourlyPrices(cur.prices).every((v) => v === 0)) flagged.push(`${c.name}: current C tariff is 0.00 in every hour (shown with a warning, not ranked)`);
  ok++;
}

for (const [code, name] of [["40000", "transmission"], ["41000", "system"], ["EA-001", "elafgift"]]) {
  const cur = currentRow(energinet[code], asOf);
  assert.ok(cur, `Energinet ${name} (${code}) has a current row`);
  const v = hourlyPrices(cur.prices)[0];
  assert.ok(v !== null && v >= 0 && v < 1, `Energinet ${code}: plausible price ${v}`);
}

for (const z of ["DK1", "DK2"]) {
  const q = spot.zones[z];
  assert.ok(Array.isArray(q) && q.length >= 28 * 96, `spot ${z}: at least 28 days of quarter-hours (${q?.length})`);
  const hours = new Set(q.map(([t]) => t.slice(11, 13)));
  assert.equal(hours.size, 24, `spot ${z}: all 24 clock hours present`);
  assert.ok(q.every(([, p]) => p === null || (p > -5000 && p < 50000)), `spot ${z}: prices within sane bounds (DKK/MWh)`);
}
assert.ok(Object.keys(kommuner.kommuner).length >= 90, "kommune map covers the kommuner");
for (const [code, k] of Object.entries(kommuner.kommuner)) {
  assert.ok(k.companies.length > 0, `kommune ${code} ${k.name}: at least one grid company`);
  for (const x of k.companies) assert.ok(companies.some((c) => c.number === x.number), `kommune ${code}: known company ${x.number}`);
}

console.log(`ok ${ok}/${companies.length} grid companies with one current household C tariff (asOf ${asOf})`);
console.log(`ok Energinet 40000, 41000, EA-001 current; spot DK1/DK2 ${spot.from}..${spot.to}; ${Object.keys(kommuner.kommuner).length} kommuner`);
for (const f of flagged) console.log(`flag ${f}`);
if (manifest.sample) console.log("WARNING: manifest.sample is true: the site shows sample data");
