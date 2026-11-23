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
