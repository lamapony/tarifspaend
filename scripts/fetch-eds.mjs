#!/usr/bin/env node
// Fetches the open datasets Tarifspænd uses from Energinet's Energi Data Service (api.energidataservice.dk) and
// Danmarks Statistik (kommune and town names), and writes compact, committed JSON to data/. Run with: npm run data
//
// - Calls are sequential, one dataset at a time, with a pause between calls. HTTP 429 is honoured via retry-after.
//   The browser never calls the API: the publisher asks vendors to download and serve their own users.
// - Values are stored exactly as published. Nothing is estimated; a missing price stays null.
// - TS_AS_OF=YYYY-MM-DD pins the reference date (default: today in Europe/Copenhagen).

import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { addDays, checkedPeriod, conflictingDates, covers, currentRow } from "../src/lib/tariff-core.mjs";
import { BY1_URL, byerFile, bynavneSource } from "./towns-core.mjs";

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const DATA = path.join(ROOT, "data");
const API = "https://api.energidataservice.dk";
const LICENCE = {
  name: "Conditions for use of Danish public-sector data (Energi Data Service)",
  url: "https://www.energidataservice.dk/Conditions_for_use_of_Danish_public_sector_data-License_for_use_of_data_in_ED.pdf",
  attribution:
    "Contains data used pursuant to 'Conditions for use of Danish public-sector data' from the Energi Data Service portal (www.energidataservice.dk).",
};
const ENERGINET_GLN = "5790000432752";
const ENERGINET_CODES = { "40000": "transmission", "41000": "system", "EA-001": "elafgift" };
const TEST_COMPANIES = new Set(["920"]); // "Sanity": DataHub test price list, never a real grid company
const KEEP_BACK_DAYS = 400; // keep rows that ended within ~13 months (last summer/winter rows)
const KEEP_AHEAD_DAYS = 400; // and rows that start within ~13 months

const asOf = process.env.TS_AS_OF ?? new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Copenhagen" }).format(new Date());
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const day = (s) => (s ? s.slice(0, 10) : null);

let lastCall = 0;
/** GET JSON with polite spacing, retry-after on 429 and exponential backoff on network/5xx errors. */
async function getJson(url, label) {
  for (let attempt = 1; attempt <= 8; attempt++) {
    const gap = 2000 - (Date.now() - lastCall);
    if (gap > 0) await sleep(gap);
    lastCall = Date.now();
    let res;
    try {
      res = await fetch(url, { headers: { accept: "application/json", "user-agent": "tarifspaend-data-fetch" } });
    } catch (err) {
      const wait = 2000 * 2 ** attempt;
      console.warn(`  ${label}: network error (${err.message}), retry in ${wait / 1000}s`);
      await sleep(wait);
      continue;
    }
    if (res.status === 429) {
      const wait = (Number(res.headers.get("retry-after")) || 30) + 2;
      console.warn(`  ${label}: HTTP 429, waiting ${wait}s as asked by retry-after`);
      await res.arrayBuffer();
      await sleep(wait * 1000);
      continue;
    }
    if (res.status >= 500) {
      const wait = 2000 * 2 ** attempt;
      console.warn(`  ${label}: HTTP ${res.status}, retry in ${wait / 1000}s`);
      await res.arrayBuffer();
      await sleep(wait);
      continue;
    }
    if (!res.ok) throw new Error(`${label}: HTTP ${res.status} ${(await res.text()).slice(0, 300)}`);
    const body = await res.json();
    console.log(`  ${label}: HTTP ${res.status}`);
    return body;
  }
  throw new Error(`${label}: gave up after 8 attempts`);
}

const ds = (name, params) => `${API}/dataset/${name}?${new URLSearchParams(params).toString()}`;
const meta = (name) => getJson(`${API}/meta/dataset/${name}`, `meta ${name}`);
const pageUrl = (name) => `https://www.energidataservice.dk/tso-electricity/${name}`;

function slugify(name) {
  return name
    .toLowerCase()
    .replace(/æ/g, "ae").replace(/ø/g, "oe").replace(/å/g, "aa")
    .replace(/\b(a\/s|a\.m\.b\.a|a m b a)\b/g, " ")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

function toRow(r) {
  return {
    code: r.ChargeTypeCode,
    note: r.Note?.trim() ?? null,
    description: r.Description?.replace(/\s+/g, " ").trim() ?? null,
    validFrom: day(r.ValidFrom),
    validTo: day(r.ValidTo),
    vatClass: r.VATClass ?? null,
    resolution: r.ResolutionDuration ?? null,
    prices: Array.from({ length: 24 }, (_, i) => r[`Price${i + 1}`] ?? null),
  };
}
const inWindow = (row) =>
  (row.validTo === null || row.validTo > addDays(asOf, -KEEP_BACK_DAYS)) && row.validFrom <= addDays(asOf, KEEP_AHEAD_DAYS);

const HOUSEHOLD_NOTE = /^(nettarif c( time)?|c-kunde nettarif)$/i;

async function main() {
  console.log(`Reference date (asOf): ${asOf}`);
  await mkdir(DATA, { recursive: true });
  const whitelist = JSON.parse(await readFile(path.join(DATA, "manual", "c-tariff-codes.json"), "utf8"));
  const crosscheck = JSON.parse(await readFile(path.join(DATA, "manual", "crosscheck.json"), "utf8"));
  const fetchedAt = new Date().toISOString();
  const sources = [];

  // 1. Grid companies: latest month of ElectricitySupplierChangePerGridArea (number + name).
  const escName = "ElectricitySupplierChangePerGridArea";
  const escMeta = await meta(escName);
  const escUrl = ds(escName, { start: addDays(asOf, -150), end: addDays(asOf, 1), limit: "0", sort: "Month DESC" });
  const esc = await getJson(escUrl, escName);
  const latestMonth = esc.records.reduce((m, r) => (r.Month > m ? r.Month : m), "");
  const companyRows = esc.records.filter((r) => r.Month === latestMonth);
  const excludedTest = companyRows.filter((r) => TEST_COMPANIES.has(r.GridCompany) || /sanity/i.test(r.GridCompanyName));
  const gridCompanies = companyRows.filter((r) => !excludedTest.includes(r));
  sources.push({
    id: "companies", publisher: "Energinet, Energi Data Service", dataset: escName, title: escMeta.title,
    url: pageUrl(escName), apiUrl: escUrl, licence: LICENCE, fetchedAt, lastDataUpdate: escMeta.lastDataUpdate,
    period: day(latestMonth).slice(0, 7), rows: esc.records.length, kept: gridCompanies.length,
    note: `Grid company number and name for ${day(latestMonth).slice(0, 7)}. Test entries excluded: ${excludedTest.map((r) => r.GridCompanyName).join(", ") || "none"}.`,
  });

  // 2. DatahubPricelist: every tariff row (D03) since the start of the series, so open rows that began years ago
  //    are not missed. One large call instead of one call per company keeps us far below the rate limit.
  const plName = "DatahubPricelist";
  const plMeta = await meta(plName);
  const plUrl = ds(plName, {
    start: "2014-01-01", end: addDays(asOf, KEEP_AHEAD_DAYS + 1), filter: JSON.stringify({ ChargeType: ["D03"] }), limit: "0", sort: "ValidFrom",
  });
  const pl = await getJson(plUrl, `${plName} (D03, all rows)`);
  const all = pl.records;
  console.log(`  ${plName}: ${all.length} tariff rows`);

  const byOwner = new Map();
  for (const r of all) {
    if (!r.ChargeOwner) continue;
    const k = r.ChargeOwner.trim();
    if (!byOwner.has(k)) byOwner.set(k, new Map());
    const g = byOwner.get(k);
    g.set(r.GLN_Number, (g.get(r.GLN_Number) ?? 0) + 1);
  }

  const companies = [];
  const tariffs = {};
  const review = [];
  for (const gc of gridCompanies.sort((a, b) => a.GridCompany.localeCompare(b.GridCompany))) {
    const number = gc.GridCompany;
    const name = gc.GridCompanyName.trim();
    const glns = byOwner.get(name);
    const gln = glns ? [...glns.entries()].sort((a, b) => b[1] - a[1])[0][0] : null;
    const wl = whitelist[number];
    const issues = [];
    if (!gln) issues.push("Ingen prisliste fundet for selskabets navn i DatahubPricelist");
    if (!wl) issues.push("Ingen gennemgået C-tarifkode for selskabet");
    const own = gln ? all.filter((r) => r.GLN_Number === gln) : [];
    const codes = wl?.codes ?? [];
    const rows = own.filter((r) => codes.includes(r.ChargeTypeCode)).map(toRow).filter(inWindow);
    const extras = own.filter((r) => (wl?.extras ?? []).includes(r.ChargeTypeCode)).map(toRow).filter((r) => covers(r, asOf));
    const conflicts = conflictingDates(rows);
    if (conflicts.length) issues.push(`Koderne ${codes.join(", ")} har forskellige priser fra ${conflicts.join(", ")}`);
    const current = currentRow(rows, asOf);
    if (gln && wl && !current) issues.push(`Ingen C-tarif gælder pr. ${asOf}`);

    // Drift detector: a current row that looks like the household C tariff but is neither listed nor ignored.
    for (const r of own) {
      const row = toRow(r);
      if (!covers(row, asOf) || !HOUSEHOLD_NOTE.test(row.note ?? "")) continue;
      if (codes.includes(row.code) || (wl?.ignored && row.code in wl.ignored)) continue;
      review.push({ number, name, code: row.code, note: row.note, validFrom: row.validFrom, validTo: row.validTo });
    }

    // A manual check certifies one period and its 24 prices; it lapses if DataHub re-prices or drops that row.
    const cc = crosscheck[number];
    const ccMeta = cc ? Object.fromEntries(Object.entries(cc).filter(([k]) => k !== "hours")) : null;
    companies.push({
      number, name, gln, slug: slugify(name), zone: null,
      verified: Boolean(checkedPeriod(cc, rows, codes)), crosscheck: ccMeta,
      codes, issues,
    });
    tariffs[number] = { codes, rows, extras, ignored: wl?.ignored ?? {} };
  }

  const energinet = {};
  for (const code of Object.keys(ENERGINET_CODES)) {
    energinet[code] = all
      .filter((r) => r.GLN_Number === ENERGINET_GLN && r.ChargeTypeCode === code)
      .map(toRow)
      .filter(inWindow);
  }
  sources.push({
    id: "pricelist", publisher: "Energinet, Energi Data Service", dataset: plName, title: plMeta.title,
    url: pageUrl(plName), apiUrl: plUrl, licence: LICENCE, fetchedAt, lastDataUpdate: plMeta.lastDataUpdate,
    period: `ValidFrom 2014-01-01 til ${addDays(asOf, KEEP_AHEAD_DAYS)}, status pr. ${asOf}`, rows: all.length,
    kept: Object.values(tariffs).reduce((n, t) => n + t.rows.length + t.extras.length, 0) + Object.values(energinet).reduce((n, r) => n + r.length, 0),
    note: "ChargeType D03 (tarif). Household C tariff per grid company (whitelisted codes), Energinet 40000/41000 and elafgift EA-001 (GLN 5790000432752). Prices DKK/kWh excl. VAT.",
  });

  // 3. DayAheadPrices: the last 30 complete days (Danish dates), quarter-hours, DK1 and DK2.
  const daName = "DayAheadPrices";
  const daMeta = await meta(daName);
  const from = addDays(asOf, -30);
  const daUrl = ds(daName, { start: from, end: asOf, filter: JSON.stringify({ PriceArea: ["DK1", "DK2"] }), sort: "TimeUTC ASC", limit: "0" });
  const da = await getJson(daUrl, daName);
  const spot = { from, to: addDays(asOf, -1), unit: "DKK/MWh", zones: { DK1: [], DK2: [] } };
  for (const r of da.records) if (spot.zones[r.PriceArea]) spot.zones[r.PriceArea].push([r.TimeDK, r.DayAheadPriceDKK ?? null]);
  sources.push({
    id: "spot", publisher: "Energinet, Energi Data Service", dataset: daName, title: daMeta.title,
    url: pageUrl(daName), apiUrl: daUrl, licence: LICENCE, fetchedAt, lastDataUpdate: daMeta.lastDataUpdate,
    period: `${from} til ${spot.to}`, rows: da.records.length, kept: da.records.length,
    note: "Quarter-hour day-ahead prices, DKK/MWh, DK1 and DK2. Aggregated at build time to an average per Danish clock hour.",
  });

  // 4. Kommune -> grid companies: DatahubMeasuringPointStatistics, latest month, consumption metering points (E17).
  const mpName = "DatahubMeasuringPointStatistics";
  const mpMeta = await meta(mpName);
  const mpUrl = ds(mpName, {
    start: addDays(asOf, -62), end: addDays(asOf, 1), filter: JSON.stringify({ MP_Type: ["E17"] }),
    columns: "Month,PriceArea,MunicipalityNo,GridCompany,GridCompanyName,Number_MP", limit: "0",
  });
  const mp = await getJson(mpUrl, mpName);
  const mpMonth = mp.records.reduce((m, r) => (r.Month > m ? r.Month : m), "");
  const mpRows = mp.records.filter((r) => r.Month === mpMonth);

  // Kommune names: Danmarks Statistik, FOLK1A variable OMRÅDE (3-digit codes; regions 081-085 and 000 excluded).
  const dstUrl = "https://api.statbank.dk/v1/tableinfo/FOLK1A?lang=da&format=JSON";
  const dst = await getJson(dstUrl, "Danmarks Statistik FOLK1A tableinfo");
  const omr = dst.variables.find((v) => v.id === "OMRÅDE").values;
  const kommuneNames = Object.fromEntries(
    omr.filter((v) => /^\d{3}$/.test(v.id) && v.id !== "000" && !/^Region /.test(v.text)).map((v) => [v.id, v.text]),
  );

  const known = new Map(companies.map((c) => [c.number, c]));
  const zoneCount = new Map();
  const kom = {};
  let skippedMp = 0;
  for (const r of mpRows) {
    const c = known.get(r.GridCompany);
    if (c) {
      const zc = zoneCount.get(c.number) ?? {};
      zc[r.PriceArea] = (zc[r.PriceArea] ?? 0) + (r.Number_MP ?? 0);
      zoneCount.set(c.number, zc);
    }
    if (!kommuneNames[r.MunicipalityNo] || !c) {
      skippedMp += r.Number_MP ?? 0;
      continue;
    }
    const k = (kom[r.MunicipalityNo] ??= { name: kommuneNames[r.MunicipalityNo], companies: {} });
    k.companies[c.number] = (k.companies[c.number] ?? 0) + (r.Number_MP ?? 0);
  }
  for (const c of companies) {
    const zc = zoneCount.get(c.number);
    if (zc) c.zone = Object.entries(zc).sort((a, b) => b[1] - a[1])[0][0];
    else c.issues.push("Selskabet findes ikke i DatahubMeasuringPointStatistics; elspotområde ukendt");
  }
  const kommuner = {
    month: day(mpMonth).slice(0, 7),
    note: "Forbrugsmålepunkter (E17) pr. kommune og netselskab. Kommunekoder uden navn hos Danmarks Statistik og netselskaber uden for listen er udeladt.",
    kommuner: Object.fromEntries(
      Object.entries(kom)
        .sort((a, b) => a[1].name.localeCompare(b[1].name, "da"))
        .map(([code, v]) => [code, { name: v.name, companies: Object.entries(v.companies).sort((a, b) => b[1] - a[1]).map(([number, mps]) => ({ number, mps })) }]),
    ),
  };
  sources.push({
    id: "kommuner", publisher: "Energinet, Energi Data Service", dataset: mpName, title: mpMeta.title,
    url: pageUrl(mpName), apiUrl: mpUrl, licence: LICENCE, fetchedAt, lastDataUpdate: mpMeta.lastDataUpdate,
    period: kommuner.month, rows: mp.records.length, kept: mpRows.length,
    note: `MP_Type E17 (forbrug), latest month. Also gives each company's elspot zone. ${skippedMp} metering points skipped (unknown kommune code or company outside the list).`,
  });
  sources.push({
    id: "kommunenavne", publisher: "Danmarks Statistik", dataset: "FOLK1A (variabel OMRÅDE)", title: "Kommunekoder og -navne",
    url: "https://www.statistikbanken.dk/FOLK1A", apiUrl: dstUrl,
    licence: { name: "Danmarks Statistik: vilkår for brug af data", url: "https://www.dst.dk/da/presse/Brug-af-data" },
    fetchedAt, period: "Gældende kodeliste", rows: omr.length, kept: Object.keys(kommuneNames).length, note: "Kun navne på kommuner.",
  });

  // Town names -> kommune codes: Danmarks Statistik BY1, variable BYER (a town typed in the company box opens its kommune).
  const by1 = await getJson(BY1_URL, "Danmarks Statistik BY1 tableinfo");
  const towns = byerFile(by1, kommuneNames);
  sources.push(bynavneSource(fetchedAt, towns.values, towns.kept));

  const manifest = {
    asOf, generatedAt: fetchedAt, sample: false, licence: LICENCE, sources,
    counts: {
      companies: companies.length,
      withCurrentTariff: companies.filter((c) => currentRow(tariffs[c.number].rows, asOf)).length,
      excludedTest: excludedTest.map((r) => `${r.GridCompany} ${r.GridCompanyName}`),
    },
    review,
  };

  const write = (f, v) => writeFile(path.join(DATA, f), JSON.stringify(v, null, 1) + "\n");
  await write("companies.json", { asOf, companies });
  await write("tariffs.json", { asOf, unit: "DKK/kWh excl. moms", tariffs, energinet });
  await write("spot.json", spot);
  await write("kommuner.json", kommuner);
  await write("byer.json", towns.file);
  await write("manifest.json", manifest);

  console.log(`\n${companies.length} grid companies, ${manifest.counts.withCurrentTariff} with a current C tariff.`);
  for (const c of companies.filter((c) => c.issues.length)) console.log(`  ! ${c.number} ${c.name}: ${c.issues.join("; ")}`);
  if (review.length) {
    console.log(`\n${review.length} current 'Nettarif C'-like rows not in data/manual/c-tariff-codes.json (review them):`);
    for (const r of review) console.log(`  ? ${r.number} ${r.name}: ${r.code} "${r.note}" ${r.validFrom}..${r.validTo ?? "open"}`);
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
