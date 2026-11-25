// @ts-check
// Aggregates quarter-hour day-ahead prices (DayAheadPrices, DKK/MWh) to one figure per Danish clock hour.
// Used at build time (scripts/build-client-data.mjs) and in unit tests.

/**
 * @typedef {[string, number | null]} QuarterHour  [TimeDK "YYYY-MM-DDTHH:mm:ss", DayAheadPriceDKK]
 * @typedef {{ hour: number, avg: number | null, min: number | null, max: number | null, days: number }} HourStat
 */

/**
 * Two steps, so that every day weighs the same:
 * 1. average the quarter-hours of each (date, clock hour). On the autumn DST day the 02:00 hour has 8 quarter-hours
 *    (it occurs twice); they are averaged into one value for that day. On the spring DST day 02:00 does not exist,
 *    so that hour simply has one day less.
 * 2. per clock hour, take the mean, min and max of those daily hour values. `days` is how many days contributed.
 * Values are DKK/MWh, unrounded. Null prices are skipped, never treated as 0.
 * @param {QuarterHour[]} quarters
 * @returns {HourStat[]}
 */
export function hourlyProfile(quarters) {
  /** @type {Map<string, { sum: number, n: number }>} */
  const byDayHour = new Map();
  for (const [timeDK, price] of quarters) {
    if (price === null || price === undefined || Number.isNaN(price)) continue;
    const key = timeDK.slice(0, 13); // YYYY-MM-DDTHH
    const cur = byDayHour.get(key) ?? { sum: 0, n: 0 };
    cur.sum += price;
    cur.n += 1;
    byDayHour.set(key, cur);
  }
  /** @type {number[][]} */
  const perHour = Array.from({ length: 24 }, () => []);
  for (const [key, { sum, n }] of byDayHour) perHour[Number(key.slice(11, 13))].push(sum / n);
  return perHour.map((vals, hour) =>
    vals.length === 0
      ? { hour, avg: null, min: null, max: null, days: 0 }
      : {
          hour,
          avg: vals.reduce((a, b) => a + b, 0) / vals.length,
          min: Math.min(...vals),
          max: Math.max(...vals),
          days: vals.length,
        },
  );
}
