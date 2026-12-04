import { fixed } from "./format";
import type { AppData } from "./types";

type KommuneList = AppData["kommuner"]["list"];

/** Another company with meters in the same kommune: its number, count and share of the kommune's meters (0–100). */
export type OtherMeters = { number: string; mps: number; share: number };
export type KommuneMeters = { code: string; name: string; mps: number; share: number; others: OtherMeters[] };

/**
 * Every kommune where a company has consumption metering points (E17), with its count and its share of the kommune's
 * meters (0–100), and the other companies with meters there (most meters first), so a visitor whose kommune is shared
 * can see who else it might be. Sorted by name (Danish order), so a visitor can find their own kommune in the list.
 * Empty when the metering data names the company nowhere.
 */
export function kommunerFor(number: string, list: KommuneList): KommuneMeters[] {
  const out: KommuneMeters[] = [];
  for (const k of list) {
    const mine = k.companies.find((c) => c.number === number);
    if (!mine || mine.mps <= 0) continue;
    const total = k.companies.reduce((a, c) => a + c.mps, 0);
    const others = k.companies
      .filter((c) => c.number !== number && c.mps > 0)
      .map((c) => ({ number: c.number, mps: c.mps, share: (c.mps / total) * 100 }))
      .sort((a, b) => b.mps - a.mps || a.number.localeCompare(b.number));
    out.push({ code: k.code, name: k.name, mps: mine.mps, share: (mine.mps / total) * 100, others });
  }
  return out.sort((a, b) => a.name.localeCompare(b.name, "da"));
}

/**
 * The one company with consumption meters (E17) in a kommune, or null when none or several have any. Every household
 * meter in such a kommune belongs to that company, so the kommune helper can name it as the visitor's grid company
 * (if they live there) instead of leaving a list of one under "Den sikre vej er adressesøgningen".
 */
export function soleCompany(k: { companies: { number: string; mps: number }[] }): string | null {
  const withMeters = k.companies.filter((c) => c.mps > 0);
  return withMeters.length === 1 ? withMeters[0].number : null;
}

/**
 * The company with over 99 % of the consumption meters (E17) in a kommune that has other companies with meters, with its
 * count and the kommune's total; null otherwise (a sole company is `soleCompany`). In København Radius has 381,347 of
 * 381,348 meters and Cerius 1, in Randers N1 131 has 62,337 and Konstant 1, yet the helper opened on "ligger mellem ... en
 * forskel på" the two prices, as if the visitor's company were a toss-up. Over 99 % is the share printed as "over 99 %".
 */
export function mainCompany(k: {
  companies: { number: string; mps: number }[];
}): { number: string; mps: number; total: number } | null {
  const withMeters = k.companies.filter((c) => c.mps > 0);
  if (withMeters.length < 2) return null;
  const total = withMeters.reduce((a, c) => a + c.mps, 0);
  const top = withMeters.reduce((a, c) => (c.mps > a.mps ? c : a));
  return top.mps / total > 0.99 ? { number: top.number, mps: top.mps, total } : null;
}

/**
 * The companies that each have at least 1 % of a kommune's consumption meters (E17) when two or more of them together
 * hold over 99 % of the meters and at least one other company has under 1 %. Null otherwise (a sole company is
 * `soleCompany`, one company with over 99 % is `mainCompany`).
 *
 * In 8 of Denmark's 98 kommuner (545,140 of 3,652,249 meters, 14.9 % in the November 2026 data, Aarhus and Odense among
 * them), 1–2 border companies with 1–16 meters (under 1 %) lie outside the price range of the companies serving over
 * 99 % of the kommune and drove the helper's headline gap (Aarhus: Konstant 151 at 3,39 and Dinel at 3,40 differ by
 * 0,01 kr./kWh, while N1 131's 2 meters at 3,69 turned it into a bold 0,30 kr./kWh gap, and 0,80 in summer).
 */
export function majorCompanies(k: {
  companies: { number: string; mps: number }[];
}): { numbers: string[]; mps: number; minorMps: number; total: number } | null {
  const withMeters = k.companies.filter((c) => c.mps > 0);
  if (withMeters.length < 3) return null;
  const total = withMeters.reduce((a, c) => a + c.mps, 0);
  const major = withMeters.filter((c) => c.mps / total >= 0.01);
  const minor = withMeters.filter((c) => c.mps / total < 0.01);
  if (major.length < 2 || minor.length < 1) return null;
  const mps = major.reduce((a, c) => a + c.mps, 0);
  return mps / total > 0.99 ? { numbers: major.map((c) => c.number), mps, minorMps: total - mps, total } : null;
}

/** The kommuner with the most of the company's meters, most first (ties by name), at most `n`. */
export function mostMeters(rows: KommuneMeters[], n = 3): KommuneMeters[] {
  return [...rows].sort((a, b) => b.mps - a.mps || a.name.localeCompare(b.name, "da")).slice(0, n);
}

/** "A", "A og B", "A, B og C". */
export function andList(names: string[]): string {
  return names.length <= 1 ? (names[0] ?? "") : `${names.slice(0, -1).join(", ")} og ${names[names.length - 1]}`;
}

/** A share as the kommune helper prints it: "under 1", "over 99", else whole percent. */
export const shareDa = (share: number): string =>
  share < 1 ? "under 1" : share > 99 && share < 100 ? "over 99" : fixed(share, 0);

/**
 * The kommune helper's price spread: the gap between the dearest and the cheapest of the listed whole prices kl. 18–19,
 * taken from the figures as printed (rounded to øre), so the gap a reader can check by subtraction is the one stated.
 * Missing prices (null) do not count. Null when fewer than two prices are known: there is nothing to compare.
 */
export function priceSpread(prices: (number | null)[]): { low: number; high: number; gap: number } | null {
  const known = prices.filter((p): p is number => p !== null).map((p) => Math.round(p * 100));
  if (known.length < 2) return null;
  const low = Math.min(...known);
  const high = Math.max(...known);
  return { low: low / 100, high: high / 100, gap: (high - low) / 100 };
}

/**
 * A kommune's page address: "Aarhus" -> "aarhus", "København" -> "koebenhavn", "Lyngby-Taarbæk" -> "lyngby-taarbaek",
 * "Ærø" -> "aeroe". Plain ASCII, so a searcher or a shared link never meets a percent-encoded path; unique over the 98
 * names (unit test).
 */
export function kommuneSlug(name: string): string {
  return name
    .toLowerCase()
    .replace(/æ/g, "ae")
    .replace(/ø/g, "oe")
    .replace(/å/g, "aa")
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

/** The kommune whose page address is `slug`, or undefined. */
export function kommuneBySlug<K extends { name: string }>(slug: string, list: K[]): K | undefined {
  return list.find((k) => kommuneSlug(k.name) === slug);
}

/**
 * A kommune's companies with consumption meters (E17), most meters first (ties by number), with their share of the
 * kommune's meters (0–100). Companies with 0 meters are left out, as everywhere else.
 */
export function kommuneCompanies(k: { companies: { number: string; mps: number }[] }): OtherMeters[] {
  const withMeters = k.companies.filter((c) => c.mps > 0);
  const total = withMeters.reduce((a, c) => a + c.mps, 0);
  return withMeters
    .map((c) => ({ number: c.number, mps: c.mps, share: (c.mps / total) * 100 }))
    .sort((a, b) => b.mps - a.mps || a.number.localeCompare(b.number));
}

/**
 * The towns Danmarks Statistik lists in a kommune (BY1, `data/byer.json`), in Danish name order, each with the codes of the
 * other kommuner that list a town by the same name (a town split over a border, or another town with that name), in the
 * order given. A searcher who knows the town, not the kommune ("netselskab Hinnerup"), had no page to land on: the kommune
 * page named no town, so it could not be found by one and a visitor could not check that their town is in the kommune.
 */
export function kommuneTowns(code: string, byer: Record<string, string[]>): { town: string; others: string[] }[] {
  return Object.entries(byer)
    .filter(([, codes]) => codes.includes(code))
    .map(([town, codes]) => ({ town, others: codes.filter((c) => c !== code) }))
    .sort((a, b) => a.town.localeCompare(b.town, "da"));
}
