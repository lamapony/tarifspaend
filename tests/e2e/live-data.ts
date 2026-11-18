// The committed data/ snapshot, read the same way a data refresh would see it. E2E expectations about the live data
// (dates, which row is current, which company is zero or cross-checked) are derived from here, never hard-coded, so a
// valid refresh does not fail on a stale date. Fixed November 2026 cases live in the unit tests as pinned fixtures.
import { readFileSync } from "node:fs";
import path from "node:path";
import { checkedRow, currentRow, dedupeByPeriod, hourlyPrices } from "../../src/lib/tariff-core.mjs";
import { dateDa } from "../../src/lib/format";

export type Row = { code: string; validFrom: string; validTo: string | null; prices: (number | null)[] };
const dir = path.resolve(__dirname, "../../data");
const load = (f: string) => JSON.parse(readFileSync(path.join(dir, f), "utf8"));

export const { companies, asOf } = load("companies.json") as { asOf: string; companies: { number: string; slug: string; name: string; zone: string }[] };
export const { tariffs } = load("tariffs.json") as { tariffs: Record<string, { codes: string[]; rows: Row[] }> };
const crosscheck = load("manual/crosscheck.json") as Record<string, Parameters<typeof checkedRow>[0]>;

/** The de-duplicated rows the site works with (as in scripts/build-client-data.mjs). */
export const rowsOf = (number: string): Row[] => dedupeByPeriod(tariffs[number].rows, tariffs[number].codes);
export const current = (number: string): Row | null => currentRow(rowsOf(number), asOf);
/** The period a price-sheet check still certifies, or null. */
export const checked = (number: string): Row | null => checkedRow(crosscheck[number], rowsOf(number));
export const isZero = (number: string) => {
  const r = current(number);
  return !!r && hourlyPrices(r.prices).every((v) => v === 0);
};
export { dateDa };
