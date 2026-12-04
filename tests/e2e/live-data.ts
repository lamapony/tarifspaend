// The committed data/ snapshot, read the same way a data refresh would see it. E2E expectations about the live data
// (dates, which row is current, which company is zero or cross-checked) are derived from here, never hard-coded, so a
// valid refresh does not fail on a stale date. Examples are picked by the condition under test (a named company is only
// preferred while it still meets it). Fixed November 2026 cases live in the unit tests as pinned fixtures.
import { readFileSync } from "node:fs";
import path from "node:path";
import { checkedPeriod, checkedRow, currentRow, dedupeByPeriod, displayRows, hourlyPrices } from "../../src/lib/tariff-core.mjs";
import { rowForSeason } from "../../src/lib/cost";
import { DEFAULT_COMPANY } from "../../src/lib/constants";
import { dateDa } from "../../src/lib/format";
import type { Company } from "../../src/lib/types";

export type Row = { code: string; validFrom: string; validTo: string | null; prices: (number | null)[] };
const dir = path.resolve(__dirname, "../../data");
const load = (f: string) => JSON.parse(readFileSync(path.join(dir, f), "utf8"));

export const { companies, asOf } = load("companies.json") as { asOf: string; companies: { number: string; slug: string; name: string; zone: string }[] };
export const { tariffs, energinet } = load("tariffs.json") as { tariffs: Record<string, { codes: string[]; rows: Row[] }>; energinet: Record<string, Row[]> };
const kommuneMap = (load("kommuner.json") as { kommuner: Record<string, { name: string; companies: { number: string; mps: number }[] }> }).kommuner;
/** Kommuner as in data/kommuner.json (with their code), most companies first (a kommune with several companies exercises the helper best). */
export const kommuner = Object.entries(kommuneMap).map(([code, k]) => ({ code, ...k })).sort((a, b) => b.companies.length - a.companies.length || a.name.localeCompare(b.name, "da"));
/** The company the home page shows before a choice (src/lib/constants.ts). */
export const defaultCompany = companies.find((c) => c.number === DEFAULT_COMPANY)!;
const crosscheck = load("manual/crosscheck.json") as Record<string, Parameters<typeof checkedRow>[0]>;

/** The de-duplicated rows the site works with (as in scripts/build-client-data.mjs). */
export const rowsOf = (number: string): Row[] => dedupeByPeriod(tariffs[number].rows, tariffs[number].codes);
export const current = (number: string): Row | null => currentRow(rowsOf(number), asOf);
/** The period a price-sheet check still certifies, or null. */
export const checked = (number: string): Row | null => checkedPeriod(crosscheck[number], tariffs[number].rows, tariffs[number].codes);
export const isZero = (number: string) => {
  const r = current(number);
  return !!r && hourlyPrices(r.prices).every((v) => v === 0);
};
export { dateDa };
const same = (a: Row | null, b: Row | null) => !!a && !!b && a.code === b.code && a.validFrom === b.validFrom && a.validTo === b.validTo;
/** The header says "krydstjekket" only while the check covers exactly the row in force. */
export const verifiedNow = (number: string) => same(checked(number), current(number));
/** The explorer shows the season toggle when both a winter and a summer row exist next to a row in force. */
export const hasBothSeasons = (number: string) => {
  const c = { rows: displayRows(rowsOf(number), asOf, 60) } as unknown as Company; // the rows the client gets
  return !!current(number) && !!rowForSeason(c, "vinter", asOf) && !!rowForSeason(c, "sommer", asOf);
};
type C = (typeof companies)[number];
/** The preferred company if it meets `ok`, else the first one that does, else undefined. */
export const pick = (preferred: string, ok: (c: C) => boolean): C | undefined =>
  companies.find((c) => c.number === preferred && ok(c)) ?? companies.find(ok);

/** The rows the client gets (as in scripts/build-client-data.mjs). */
export const clientRows = (number: string): Row[] => displayRows(rowsOf(number), asOf, 60);
/** Noon in Denmark on a YYYY-MM-DD date, for page.clock. */
export const danishNoon = (date: string) => new Date(`${date}T12:00:00+01:00`);
