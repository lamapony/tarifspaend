// @ts-check
// Pure rules for reading DatahubPricelist rows. Shared by the data scripts (Node) and the site (TypeScript).
// Nothing here estimates a value: a missing price stays null.

/**
 * @typedef {Object} PriceRow
 * @property {string} code          ChargeTypeCode, exactly as published
 * @property {string} validFrom     "YYYY-MM-DD" (Danish date, inclusive)
 * @property {string | null} validTo "YYYY-MM-DD" (exclusive) or null when open-ended
 * @property {(number | null)[]} prices Price1..Price24 exactly as published (DKK/kWh excl. VAT)
 */

/**
 * Price per clock hour 0..23. The dataset comment says: "if the price is empty (null), the price in hour 1 applies",
 * and a flat price is stored in Price1 only. If Price1 itself is null the hour is missing (null), never 0.
 * @param {(number | null)[]} prices
 * @returns {(number | null)[]}
 */
export function hourlyPrices(prices) {
  const first = prices[0] ?? null;
  return Array.from({ length: 24 }, (_, h) => {
    const v = prices[h];
    return v === null || v === undefined ? first : v;
  });
}

/** True when all 24 published hours carry one and the same price (a flat tariff). */
export function isFlat(/** @type {(number | null)[]} */ prices) {
  const h = hourlyPrices(prices);
  return h.every((v) => v !== null && v === h[0]);
}

/** A row covers date d when ValidFrom <= d and (ValidTo is empty or d < ValidTo). ValidTo is exclusive. */
export function covers(/** @type {PriceRow} */ row, /** @type {string} */ date) {
  return row.validFrom <= date && (row.validTo === null || date < row.validTo);
}

/**
 * The row in force on `date`. When several rows cover the date (an old open row and a newer one), the newest
 * ValidFrom wins: a newly published price replaces the older one. Rows may start in an earlier year.
 * Returns null when no row covers the date.
 * @template {PriceRow} T
 * @param {T[]} rows
 * @param {string} date
 * @returns {T | null}
 */
export function currentRow(rows, date) {
  let best = /** @type {T | null} */ (null);
  for (const r of rows) {
    if (!covers(r, date)) continue;
    if (!best || r.validFrom > best.validFrom) best = r;
  }
  return best;
}

/**
 * Rows for the same ValidFrom published under several whitelisted codes must agree hour by hour.
 * Returns the list of ValidFrom dates where they do not.
 * @param {PriceRow[]} rows
 * @returns {string[]}
 */
export function conflictingDates(rows) {
  /** @type {Map<string, string>} */
  const seen = new Map();
  const bad = new Set();
  for (const r of rows) {
    const key = `${r.validFrom}|${r.validTo}`;
    const sig = JSON.stringify(hourlyPrices(r.prices));
    const prev = seen.get(key);
    if (prev === undefined) seen.set(key, sig);
    else if (prev !== sig) bad.add(r.validFrom);
  }
  return [...bad].sort();
}

/**
 * Keep one row per (ValidFrom, ValidTo) in the order of the whitelisted codes (first code wins), sorted by ValidFrom.
 * @template {PriceRow} T
 * @param {T[]} rows
 * @param {string[]} codeOrder
 * @returns {T[]}
 */
export function dedupeByPeriod(rows, codeOrder) {
  const rank = (/** @type {string} */ c) => {
    const i = codeOrder.indexOf(c);
    return i === -1 ? codeOrder.length : i;
  };
  /** @type {Map<string, T>} */
  const out = new Map();
  for (const r of [...rows].sort((a, b) => rank(a.code) - rank(b.code))) {
    const key = `${r.validFrom}|${r.validTo}`;
    if (!out.has(key)) out.set(key, r);
  }
  return [...out.values()].sort((a, b) => (a.validFrom < b.validFrom ? -1 : a.validFrom > b.validFrom ? 1 : 0));
}

/**
 * Season of a tariff row by the month its validity starts. Forsyningstilsynet (household analysis, June 2024):
 * winter is October–March, summer is April–September.
 * @param {string} validFrom
 * @returns {"vinter" | "sommer"}
 */
export function seasonOf(validFrom) {
  const m = Number(validFrom.slice(5, 7));
  return m >= 4 && m <= 9 ? "sommer" : "vinter";
}

/**
 * The rows worth showing: the current row, the next `ahead` upcoming rows, and the most recent past row of each
 * season (so a winter/summer toggle has a summer row to show in November). Sorted by ValidFrom.
 * @template {PriceRow} T
 * @param {T[]} rows rows of ONE tariff (already de-duplicated by period)
 * @param {string} date
 * @param {number} [ahead]
 * @returns {T[]}
 */
export function displayRows(rows, date, ahead = 4) {
  const cur = currentRow(rows, date);
  const picked = new Set(cur ? [cur] : []);
  rows.filter((r) => r.validFrom > date).slice(0, ahead).forEach((r) => picked.add(r));
  for (const season of ["vinter", "sommer"]) {
    const past = rows.filter((r) => r.validTo !== null && r.validTo <= date && seasonOf(r.validFrom) === season);
    if (past.length) picked.add(past[past.length - 1]);
  }
  return [...picked].sort((a, b) => (a.validFrom < b.validFrom ? -1 : a.validFrom > b.validFrom ? 1 : 0));
}

/** Add whole days to a YYYY-MM-DD date (UTC arithmetic, no time-zone drift). */
export function addDays(/** @type {string} */ date, /** @type {number} */ days) {
  const d = new Date(`${date}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

/**
 * @typedef {Object} Crosscheck
 * @property {boolean} [verified]
 * @property {{ code: string, validFrom: string, validTo: string | null }} [period] the row that was compared
 * @property {(number | null)[]} [hours] its 24 hourly DataHub prices at the time of the check
 */

/**
 * The row a manual price-sheet check certifies, or null. A check covers exactly one period (code, ValidFrom, ValidTo)
 * and the 24 hourly prices seen at the time: if DataHub later re-prices that row, or the row is gone, the check no
 * longer applies. Any other row (a later one, or a corrected one) is not cross-checked.
 * @template {PriceRow} T
 * @param {Crosscheck | null | undefined} cc
 * @param {T[]} rows
 * @returns {T | null}
 */
export function checkedRow(cc, rows) {
  if (!cc?.verified || !cc.period || !Array.isArray(cc.hours) || cc.hours.length !== 24) return null;
  const { code, validFrom, validTo } = cc.period;
  const want = JSON.stringify(cc.hours);
  return rows.find((r) => r.code === code && r.validFrom === validFrom && r.validTo === validTo && JSON.stringify(hourlyPrices(r.prices)) === want) ?? null;
}

/** Two rows are the same period when code, ValidFrom and ValidTo match. Compare by value, never by object identity. */
export function samePeriod(/** @type {PriceRow | null | undefined} */ a, /** @type {PriceRow | null | undefined} */ b) {
  return !!a && !!b && a.code === b.code && a.validFrom === b.validFrom && a.validTo === b.validTo;
}

/**
 * The row a check certifies among the rows the site actually shows: the rows de-duplicated by period (first
 * whitelisted code wins). The fetch, the data check, the client build and the e2e tests all call this one function, so
 * a period published under two codes can never be "verified" in one place and "not cross-checked" in another.
 * @template {PriceRow} T
 * @param {Crosscheck | null | undefined} cc
 * @param {T[]} rows raw whitelisted rows of one company
 * @param {string[]} codes the whitelisted codes, in order
 * @returns {T | null}
 */
export function checkedPeriod(cc, rows, codes) {
  return checkedRow(cc, dedupeByPeriod(rows, codes));
}
