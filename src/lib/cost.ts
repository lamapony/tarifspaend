// The cost model. Pure functions, no I/O. Documented with hand-computed cases in docs/MODEL.md.
//
// Price of one kWh in clock hour h (kr./kWh incl. moms):
//   (spot_h + nettarif_h + transmission + system + elafgift) × (1 + moms)
// spot_h is the snapshot average day-ahead price for the company's zone (DKK/MWh ÷ 1000).
// The supplier's own markup and subscriptions are NOT included.
//
// Functions that take `asOf` take the date the screen is computed for: on the client that is effectiveDate() from
// src/lib/today.ts (the visitor's Danish date, never before the snapshot); on static pages it is the snapshot date.
import { addDays, currentRow, hourlyPrices, seasonOf } from "./tariff-core.mjs";
import { MOMS } from "./constants";
import { dateDa, fixed, published } from "./format";
import type { AppData, Company, HourStat, PriceRow } from "./types";

export type Components = {
  spot: number | null;
  grid: number | null;
  energinet: number | null; // transmission + system
  elafgift: number | null;
  moms: number | null;
  total: number | null;
};

export type Charges = { transmission: number | null; system: number | null; elafgift: number | null };

const sum = (xs: (number | null)[]) => (xs.some((x) => x === null) ? null : (xs as number[]).reduce((a, b) => a + b, 0));

/** One hour's price split into components. Any missing input makes the total missing (never 0). */
export function hourComponents(spotDkkPerMWh: number | null, grid: number | null, c: Charges, moms = MOMS): Components {
  const spot = spotDkkPerMWh === null ? null : spotDkkPerMWh / 1000;
  const energinet = sum([c.transmission, c.system]);
  const net = sum([spot, grid, energinet, c.elafgift]);
  return {
    spot,
    grid,
    energinet,
    elafgift: c.elafgift,
    moms: net === null ? null : net * moms,
    total: net === null ? null : net * (1 + moms),
  };
}

/** Energinet's flat charges in force on `date` (each row is a flat P1D price in Price1). */
export function chargesOn(energinet: AppData["energinet"], date: string): Charges {
  const flat = (rows: PriceRow[]) => {
    const r = currentRow(rows, date);
    return r ? hourlyPrices(r.prices)[0] : null;
  };
  return { transmission: flat(energinet.transmission), system: flat(energinet.system), elafgift: flat(energinet.elafgift) };
}

/**
 * The day Energinet's charges are read for a tariff row shown on `date`: the row's own start date if it has not begun,
 * its last day if it has ended (a 2026 tariff is never priced with 2027 charges), else `date`.
 */
export const chargeDate = (row: PriceRow, date: string): string =>
  row.validFrom > date ? row.validFrom : row.validTo !== null && row.validTo <= date ? addDays(row.validTo, -1) : date;

/** 24 hours of components for one tariff row. Energinet charges are taken on chargeDate(row, date). */
export function dayProfile(row: PriceRow, spot: HourStat[], energinet: AppData["energinet"], date: string): Components[] {
  const charges = chargesOn(energinet, chargeDate(row, date));
  const grid = hourlyPrices(row.prices);
  return grid.map((g, h) => hourComponents(spot[h]?.avg ?? null, g, charges));
}

/**
 * Cost (kr.) of a load of `kwh` spread evenly over `hours` consecutive clock hours from `start`.
 * Hours past midnight wrap to 00:00 of the same representative day. Missing price -> null.
 */
export function loadCost(totals: (number | null)[], kwh: number, hours: number, start: number): number | null {
  const n = Math.max(1, Math.round(hours));
  let cost = 0;
  for (let i = 0; i < n; i++) {
    const p = totals[(start + i) % 24];
    if (p === null || p === undefined) return null;
    cost += (p * kwh) / n;
  }
  return cost;
}

/** The start hour with the lowest cost (first on ties). Unknown candidates make the comparison unknown. */
export function cheapestStart(totals: (number | null)[], kwh: number, hours: number): { start: number; cost: number } | null {
  let best: { start: number; cost: number } | null = null;
  for (let s = 0; s < 24; s++) {
    const c = loadCost(totals, kwh, hours, s);
    // Skipping an unknown start would call the cheapest known start the cheapest of the whole day.
    if (c === null) return null;
    if (!best || c < best.cost - 1e-12) best = { start: s, cost: c };
  }
  return best;
}

export type Move = { from: number; fromCost: number; to: number; toCost: number; saving: number };

/**
 * The longest load that can still be moved: a load of 24 hours or more covers every clock hour (more than 24 counts
 * some twice), so no start is cheaper and a "saving" would only come from the wrap-around.
 */
export const MAX_MOVE_HOURS = 23;

/**
 * The most runs a week that can each be moved away from kl. 18: one a day. A second run the same day cannot also start
 * at 18:00, so counting it would multiply a saving that does not exist (999 a week read as ca. 874.796 kr.).
 */
export const MAX_PER_WEEK = 7;

/** What starting the load at the cheapest hour instead of `from` saves, per run. Null for a load that fills the day. */
export function moveSaving(totals: (number | null)[], kwh: number, hours: number, from: number): Move | null {
  if (Math.max(1, Math.round(hours)) > MAX_MOVE_HOURS) return null;
  const fromCost = loadCost(totals, kwh, hours, from);
  const best = cheapestStart(totals, kwh, hours);
  if (fromCost === null || !best) return null;
  return { from, fromCost, to: best.start, toCost: best.cost, saving: fromCost - best.cost };
}

export type PriceGap = {
  peak: number; // whole price at the peak hour, kr./kWh incl. moms, rounded to 2 decimals as shown
  night: number; // the same at the night hour
  gap: number; // peak − night of the two shown (rounded) figures, so the arithmetic on screen checks out
  gridShare: number | null; // share of the gap that is nettarif (0..1); moms is proportional, so ex or incl. moms is the same
  spotShare: number | null; // share that is the spot average
};

const r2 = (v: number) => Math.round(v * 100) / 100;

/**
 * True when the shown row publishes a nettarif of 0 in every hour (Kimbrer's Sep.–Dec. 2026 row). Its totals are then
 * spot, Energinet, elafgift and moms only: not the whole price, and no gap or saving conclusion may be drawn over them
 * (the same rule the kommune helper and the ranking follow). A missing hour is not zero.
 */
export function zeroGrid(profile: Components[]): boolean {
  return profile.length > 0 && profile.every((p) => p.grid === 0);
}

/**
 * The evening–night gap of the whole price and how much of it is nettarif. Missing input → null (never 0). The shares
 * are only given when the gap is positive and every part is known; Energinet and elafgift are flat by hour, so the two
 * shares add up to 1 when nothing else moves.
 */
export function priceGap(profile: Components[], peakHour = 18, nightHour = 2): PriceGap | null {
  const a = profile[peakHour];
  const b = profile[nightHour];
  if (!a || !b || a.total === null || b.total === null) return null;
  const peak = r2(a.total);
  const night = r2(b.total);
  const gap = r2(peak - night);
  const net = a.total - b.total; // incl. moms
  const part = (x: number | null, y: number | null) => (x === null || y === null || net <= 0 ? null : ((x - y) * (1 + MOMS)) / net);
  return { peak, night, gap, gridShare: part(a.grid, b.grid), spotShare: part(a.spot, b.spot) };
}

/** Tarifmodel 3.0 time band for a C customer, by clock hour. */
export function band(hour: number): "lavlast" | "højlast" | "spidslast" {
  if (hour < 6) return "lavlast";
  if (hour >= 17 && hour < 21) return "spidslast";
  return "højlast";
}

/** The row to show for a season: the current row if it is that season, else the next upcoming one, else the latest past one. */
export function rowForSeason(company: Company, season: "vinter" | "sommer", asOf: string): { row: PriceRow; status: "current" | "upcoming" | "expired" } | null {
  const cur = currentRow(company.rows, asOf);
  if (cur && seasonOf(cur.validFrom) === season) return { row: cur, status: "current" };
  const next = company.rows.find((r) => r.validFrom > asOf && seasonOf(r.validFrom) === season);
  if (next) return { row: next, status: "upcoming" };
  const past = company.rows.filter((r) => r.validTo !== null && r.validTo <= asOf && seasonOf(r.validFrom) === season);
  return past.length ? { row: past[past.length - 1], status: "expired" } : null;
}

export type Shown = { row: PriceRow; status: "current" | "upcoming" | "expired"; season: "vinter" | "sommer" };

/**
 * The row the explorer shows. Without an explicit season choice it is the row in force on asOf, whatever season its
 * start date falls in (e.g. a row from 1 September is "sommer" but is still the current tariff in November).
 * With an explicit choice it is rowForSeason. Falls back to the other season only when the asked one has no row.
 */
export function shownRow(company: Company, season: "vinter" | "sommer" | null, asOf: string): Shown | null {
  const cur = currentRow(company.rows, asOf);
  const want = season ?? (cur ? seasonOf(cur.validFrom) : "vinter");
  const other = want === "vinter" ? "sommer" : "vinter";
  const hit = rowForSeason(company, want, asOf);
  if (hit) return { ...hit, season: want };
  const alt = rowForSeason(company, other, asOf);
  return alt ? { ...alt, season: other } : null;
}

/** True when `row` is the period a manual price-sheet check certifies (and DataHub has not re-priced it since). */
/**
 * Whether an extra charge in the price list (`Company.extras`) moves the price at all: some published hour is not 0.
 * Five companies list a "Rabat Nettarif C" row of 0 kr. in every hour (Cerius, Sunds, Tarm, Netselskabet Elværk,
 * Grindsted on 18 November 2026); naming it in the company page's head as a charge "not added" cast doubt on a price it
 * does not change.
 */
export function extraCharges(row: PriceRow): boolean {
  return row.prices.some((v) => v !== null && v !== 0);
}

export function isChecked(company: Company, row: PriceRow | null | undefined): boolean {
  const c = company.checked;
  return !!row && !!c && row.code === c.code && row.validFrom === c.validFrom && row.validTo === c.validTo;
}

/**
 * T6 ("does it change in January?"): one sentence that says how the nettarif kl. 18–19 moves from `row` to `next`, with
 * both values as published. Before this the Tarif note only named the next tariff's start date, so the reader had to find
 * and compare two tables (on 18 November 2026, 19 of the 28 companies with a later row publish a dearer kl. 18–19, 7 a cheaper one, 1 the same).
 * No sentence when either hour is missing or published as 0: a 0 is not a free grid (`zeroGrid`), so no rise or fall is
 * drawn from or to it.
 */
export function nextPeakChange(row: PriceRow, next: PriceRow | null, hour = 18): string | null {
  if (!next) return null;
  const a = hourlyPrices(row.prices)[hour];
  const b = hourlyPrices(next.prices)[hour];
  if (a === null || b === null || a === 0 || b === 0) return null;
  const at = `kl.\u00a0${String(hour).padStart(2, "0")}–${String(hour + 1).padStart(2, "0")}`;
  const unit = "\u00a0kr./kWh ekskl. moms";
  if (a === b) return `Da er nettariffen ${at} den samme, ${published(b)}${unit}.`;
  return `Da ${b > a ? "stiger" : "falder"} nettariffen ${at} fra ${published(a)} til ${published(b)}${unit}.`;
}

/**
 * The next published tariff after the row shown on screen (`shown`), for the home page's Tarif note.
 * - Current or upcoming row: the earliest published row starting strictly after both `date` and `shown.row.validFrom`,
 *   with `change` comparing kl. 18–19 (`nextPeakChange`).
 * - Expired row while another row is already in force on `date`: null. Looking up `validFrom > shown.row.validFrom`
 *   named an already-active or already-expired past row as "Næste offentliggjorte tarif" on 17 of 35 companies
 *   (976,844 meters), and comparing an expired season against a future tariff skips the row in force between them.
 * - Expired row with no row in force on `date` (a publication gap): the earliest future row (`validFrom > date`),
 *   with `change: null` so no rise or fall is drawn across an unpriced gap.
 */
export function nextTariffInfo(
  rows: PriceRow[],
  shown: Shown | null,
  date: string,
  inForce: PriceRow | null,
): { row: PriceRow; change: string | null } | null {
  if (!shown) return null;
  const earliestAfter = (after: string) =>
    rows.filter((r) => r.validFrom > after).sort((a, b) => (a.validFrom < b.validFrom ? -1 : a.validFrom > b.validFrom ? 1 : 0))[0] ?? null;
  if (shown.status === "expired") {
    if (inForce) return null;
    const row = earliestAfter(date);
    return row ? { row, change: null } : null;
  }
  const after = shown.row.validFrom > date ? shown.row.validFrom : date;
  const row = earliestAfter(after);
  return row ? { row, change: nextPeakChange(shown.row, row) } : null;
}

/** Grid tariff at a clock hour for the row in force on asOf, or null. */
export function gridAt(company: Company, asOf: string, hour: number): number | null {
  const r = currentRow(company.rows, asOf);
  return r ? hourlyPrices(r.prices)[hour] : null;
}

export type RankStatus = "ranked" | "zero" | "missing";

/**
 * Leaderboard: companies with a real (non-zero) current tariff are ranked by the 18:00 price, lowest (rank 1) first.
 * Equal prices share a rank (1, 2, 2, 4): two companies that publish the same nettarif kl. 18–19 are not one place apart.
 * `rank` counts from the cheapest, `dearRank` from the dearest (1 + companies strictly dearer), `tiedWith` names the others
 * on the same price. Rows keep a stable order (price, then name).
 */
export function leaderboard(companies: Company[], asOf: string) {
  const rows = companies.map((c) => {
    const r = currentRow(c.rows, asOf);
    const h = r ? hourlyPrices(r.prices) : null;
    const peak = h ? h[18] : null;
    const night = h ? h[2] : null;
    const status: RankStatus = !h || peak === null ? "missing" : h.every((v) => v === 0) ? "zero" : "ranked";
    const flat = h ? h.every((v) => v === h[0]) : false;
    return { company: c, row: r, peak, night, status, flat, rank: 0, dearRank: 0, tiedWith: [] as Company[] };
  });
  const ranked = rows.filter((x) => x.status === "ranked").sort((a, b) => (a.peak as number) - (b.peak as number) || a.company.name.localeCompare(b.company.name, "da"));
  for (const x of ranked) {
    x.rank = 1 + ranked.filter((y) => (y.peak as number) < (x.peak as number)).length;
    x.dearRank = 1 + ranked.filter((y) => (y.peak as number) > (x.peak as number)).length;
    x.tiedWith = ranked.filter((y) => y !== x && y.peak === x.peak).map((y) => y.company);
  }
  return [...ranked, ...rows.filter((x) => x.status !== "ranked")];
}

/**
 * The middle of the ranked nettariffs kl. 18–19 (the median), so "nr. 32 af 34" also says by how much (T5). With an odd
 * count it is one published value (printed with all its decimals); with an even count it is the mean of the two
 * middle values, a computed figure (printed with 3 decimals, like other computed components).
 */
export function medianPeak(peaks: number[]): { value: number; text: string } | null {
  if (peaks.length === 0) return null;
  const s = [...peaks].sort((a, b) => a - b);
  const m = Math.floor(s.length / 2);
  if (s.length % 2 === 1) return { value: s[m], text: published(s[m]) };
  const value = (s[m - 1] + s[m]) / 2;
  return { value, text: s[m - 1] === s[m] ? published(value) : fixed(value, 3) };
}

/** "0,359 kr./kWh højere" / "lavere" than the middle, or null when the two round to the same 3-decimal figure. */
export function fromMiddle(peak: number, median: number): string | null {
  const d = Math.round((peak - median) * 1000) / 1000;
  if (d === 0) return null;
  return `${fixed(Math.abs(d), 3)} kr./kWh ${d > 0 ? "højere" : "lavere"}`;
}

/** The rank in the words people use: "den 3. dyreste" in the dearer half, "den 4. billigste" in the cheaper half. */
export function rankWords({ rank, dearRank }: { rank: number; dearRank: number }) {
  if (rank === 1) return "den billigste";
  if (dearRank === 1) return "den dyreste";
  return rank <= dearRank ? `den ${rank}. billigste` : `den ${dearRank}. dyreste`;
}

/**
 * The home panel's rank sentence (T5 asked from a friend's link: "is my company dear?"). Before it, the home page named
 * no rank; the answer took a tap on "Sammenlign med de andre" and a scroll to the row. The rank is the ranking's own
 * (built on asOf, ties shared), so it is only said while the panel shows the very row the ranking ranked: another season,
 * a later tariff, or an Aal slice that has ended would put a rank under figures it was not built from. Unranked (0 in
 * every hour, or no row) says nothing.
 */
export function rankLine(board: ReturnType<typeof leaderboard>, company: Company, row: PriceRow | null | undefined): string | null {
  const me = board.find((x) => x.company.number === company.number);
  if (!me || me.status !== "ranked" || !me.row || !row) return null;
  if (me.row.code !== row.code || me.row.validFrom !== row.validFrom) return null;
  const ranked = board.filter((x) => x.status === "ranked").length;
  return `Nettariffen kl.\u00a018–19 er ${rankWords(me)} af ${ranked}.`;
}

/**
 * The ranking's search snippet (meta description). A searcher asking "which grid company is cheapest?" gets the page's
 * own finding (the H1's range) and the companies at its two ends, first, so it survives truncation. The count is the
 * ranked count the page uses, not every company: a row published as 0, or no row in force, is listed but not ranked.
 * An end shared by several companies says how many share it instead of naming one. Fewer than two ranked rows keep a
 * plain sentence with no range.
 */
export function leaderboardSnippet(board: ReturnType<typeof leaderboard>, asOf: string): string {
  const ranked = board.filter((x) => x.status === "ranked");
  const date = dateDa(asOf);
  if (ranked.length < 2) {
    return `Netselskaberne efter nettariffen kl. 18–19 pr. ${date}, med kl. 02–03 ved siden af. Fra Energinets DataHub-prisliste.`;
  }
  const lo = ranked[0].peak as number;
  const hi = ranked[ranked.length - 1].peak as number;
  const at = (v: number) => {
    const xs = ranked.filter((x) => x.peak === v);
    return xs.length === 1 ? `hos ${xs[0].company.name}` : `hos ${xs.length} selskaber`;
  };
  return (
    `Kl. 18–19 spænder nettariffen fra ${published(lo)} kr./kWh ${at(lo)} til ${published(hi)} ${at(hi)}, ` +
    `blandt de ${ranked.length} rangerede netselskaber, ekskl. moms pr. ${date}. Find dit selskabs nr. og kl. 02–03.`
  ).replace(/\s+/g, " ");
}

export type YearSaving = {
  total: number;
  /** Days out of the next 364 with a published tariff (and a computable saving). */
  days: number;
  /** First covered day, or null. */
  firstDate: string | null;
  /** True when the covered days are one unbroken run starting on asOf, so they really are "the next N days". */
  contiguous: boolean;
  /** Last day (inclusive) with a published tariff inside the 364-day window, i.e. the real expiry, not a sampled week start. */
  lastDate: string | null;
  rows: string[];
  /**
   * The total split by per-run saving, in date order: one part per figure a reader sees as "X kr. pr. gang" (days whose
   * saving rounds to the same øre are one part, so Aal's alternating weekday slices do not make a line each). The parts'
   * totals add up to `total`.
   */
  parts: SavingPart[];
  /**
   * Days inside the window whose row publishes a nettarif of 0 in every hour (Kimbrer until 31 December 2026). They are
   * left out of the total like a day without a tariff: the per-run figure on such a day lacks the grid company's part
   * (`zeroGrid`), so adding it up would call a partial figure a period saving. Null when there are none.
   */
  zero: { days: number; firstDate: string; lastDate: string } | null;
};

export type SavingPart = {
  /** Per-run saving on these days (kr.), as moveSaving computes it for the row in force. */
  perRun: number;
  days: number;
  firstDate: string;
  lastDate: string;
  /** The unbroken runs of days, [first, last] inclusive, in date order (one for a single tariff period). */
  stretches: [string, string][];
  total: number;
};

export const YEAR_DAYS = 364; // 52 weeks

/**
 * Saving over the next 52 weeks, counted day by day: `perWeek` runs are spread evenly over the 7 days of a week, and
 * each day earns its share (perWeek / 7 runs) at the per-run saving of the tariff row in force that day. Days without
 * a published tariff are left out, never estimated, so a row that covers 3 days earns 3/7 of a week; so are days whose
 * row is published as 0 in every hour (`zero`). The spot
 * snapshot is the same for every day (a stated limitation).
 */
export function yearlySaving(
  company: Company,
  spot: HourStat[],
  energinet: AppData["energinet"],
  asOf: string,
  kwh: number,
  hours: number,
  perWeek: number,
  from = 18,
  /** Count only the days this row is in force (the explorer shows a non-current season: its saving, its days). */
  only: PriceRow | null = null,
): YearSaving {
  let total = 0;
  let days = 0;
  let firstDate: string | null = null;
  let lastDate: string | null = null;
  let lastK = -1;
  const rows = new Set<string>();
  // The per-run saving of each row; "zero" for a row published as 0 in every hour (left out, counted in `zero`).
  const cache = new Map<PriceRow, number | null | "zero">();
  let zero: YearSaving["zero"] = null;
  // Keyed by the per-run saving in øre, in order of first day (a Map keeps insertion order).
  const parts = new Map<number, SavingPart & { lastK: number }>();
  for (let k = 0; k < YEAR_DAYS; k++) {
    const d = addDays(asOf, k);
    const row = currentRow(company.rows, d);
    if (!row || (only && row !== only)) continue;
    if (!cache.has(row)) {
      const profile = dayProfile(row, spot, energinet, asOf);
      const m = zeroGrid(profile) ? "zero" : moveSaving(profile.map((p) => p.total), kwh, hours, from);
      cache.set(row, m === "zero" ? m : m ? m.saving : null);
    }
    const s = cache.get(row);
    if (s === "zero") {
      if (zero) {
        zero.days++;
        zero.lastDate = d;
      } else zero = { days: 1, firstDate: d, lastDate: d };
      continue;
    }
    if (s === null || s === undefined) continue;
    total += (s * perWeek) / 7;
    const key = Math.round(s * 100);
    const part = parts.get(key);
    if (part) {
      part.total += (s * perWeek) / 7;
      part.days++;
      if (part.lastK === k - 1) part.stretches[part.stretches.length - 1][1] = d;
      else part.stretches.push([d, d]);
      part.lastDate = d;
      part.lastK = k;
    } else parts.set(key, { perRun: s, days: 1, firstDate: d, lastDate: d, stretches: [[d, d]], total: (s * perWeek) / 7, lastK: k });
    days++;
    firstDate ??= d;
    lastDate = d;
    lastK = k;
    rows.add(row.validFrom);
  }
  return {
    total,
    days,
    firstDate,
    lastDate,
    contiguous: days > 0 && firstDate === asOf && days === lastK + 1,
    rows: [...rows],
    parts: [...parts.values()].map((p) => ({ perRun: p.perRun, days: p.days, firstDate: p.firstDate, lastDate: p.lastDate, stretches: p.stretches, total: p.total })),
    zero,
  };
}

/** How an unbroken saving period from today is named: "om året" only when all 364 days have a published tariff. */
export function savingPeriod(days: number): string {
  if (days >= YEAR_DAYS) return "om året";
  if (days % 7 === 0) return days === 7 ? "over den næste uge" : `over de næste ${days / 7} uger`;
  return days === 1 ? "over den næste dag" : `over de næste ${days} dage`;
}

/**
 * The words after the saving figure. "Over de næste N dage/uger" (or "om året") only when the covered days run unbroken
 * from today; with a publication gap (e.g. only 18 and 25 November published) the count and the date range are named
 * instead, because the days in between contribute nothing.
 */
export function savingLabel(y: Pick<YearSaving, "days" | "firstDate" | "lastDate" | "contiguous"> & { zero?: YearSaving["zero"] }): string {
  if (y.contiguous) return savingPeriod(y.days);
  // Days published as 0 are published, but their nettarif is not known (`zero`): the counted days are the ones with a known one.
  const what = y.zero ? "kendt nettarif" : "offentliggjort tarif";
  if (y.days === 1) return `på 1 dag med ${what}, ${dateDa(y.firstDate)}`;
  return `på ${y.days} dage med ${what} mellem ${dateDa(y.firstDate)} og ${dateDa(y.lastDate)}`;
}

/**
 * The words after the saving figure when it counts only the days of one non-current row (the explorer's other season):
 * "på 46 dage med sommertariffen, 1. april 2027 til og med 16. maj 2027". Never "de næste", the days do not start today.
 */
export function rowSavingLabel(y: Pick<YearSaving, "days" | "firstDate" | "lastDate">, tariffName: string): string {
  if (y.days === 1) return `på 1 dag med ${tariffName}, ${dateDa(y.firstDate)}`;
  return `på ${y.days} dage med ${tariffName}, ${dateDa(y.firstDate)} til og med ${dateDa(y.lastDate)}`;
}

export const SHORT_MONTHS_DA = ["jan.", "feb.", "mar.", "apr.", "maj", "jun.", "jul.", "aug.", "sep.", "okt.", "nov.", "dec."];

/**
 * A row's season follows the month it starts in (docs/MODEL.md). When most of the row's months belong to the other
 * season (Kimbrer: 1 September to 31 December, "sommer"), the season name contradicts the calendar, so the row is
 * named by its months instead: "sep.–dec. 2026". Null when the season name fits.
 */
export function monthsLabel(row: { validFrom: string; validTo: string | null }, season: "vinter" | "sommer" = seasonOf(row.validFrom)): string | null {
  const [y0, m0] = row.validFrom.split("-").map(Number);
  if (!row.validTo) return null;
  const last = new Date(`${row.validTo}T00:00:00Z`);
  last.setUTCDate(last.getUTCDate() - 1);
  const y1 = last.getUTCFullYear();
  const m1 = last.getUTCMonth() + 1;
  const months: number[] = [];
  for (let y = y0, m = m0; y < y1 || (y === y1 && m <= m1); m === 12 ? ((m = 1), y++) : m++) months.push(m);
  const fits = months.filter((m) => seasonOf(`2000-${String(m).padStart(2, "0")}-01`) === season).length;
  if (fits * 2 >= months.length) return null;
  return `${SHORT_MONTHS_DA[m0 - 1]}${y0 !== y1 ? ` ${y0}` : ""}–${SHORT_MONTHS_DA[m1 - 1]} ${y1}`;
}

/**
 * Whole kroner for each part that add up to the rounded total (largest remainder), so a reader who adds the lines gets
 * the figure above them, not one krone off.
 */
export function wholeParts(parts: Pick<SavingPart, "total">[]): number[] {
  const target = Math.round(parts.reduce((a, p) => a + p.total, 0));
  const floors = parts.map((p) => Math.floor(p.total));
  let left = target - floors.reduce((a, b) => a + b, 0);
  const order = parts.map((p, i) => ({ i, r: p.total - Math.floor(p.total) })).sort((a, b) => b.r - a.r || a.i - b.i);
  for (const { i } of order) {
    if (left <= 0) break;
    floors[i]++;
    left--;
  }
  return floors;
}
