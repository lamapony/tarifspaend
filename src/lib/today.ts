// The date the screen is computed for. The site is static and built from a dated snapshot (asOf), but tariff rows
// that start after asOf are already in the data (up to the fetch window), so "the row in force" is decided on the
// visitor's own Danish calendar date, never on the build date. Pure functions; the React hook is in useToday.ts.

/** Today's calendar date in Denmark as YYYY-MM-DD (tariff days are Danish days, ValidFrom/ValidTo are Danish dates). */
export function danishDate(now: Date): string {
  return new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Copenhagen", year: "numeric", month: "2-digit", day: "2-digit" }).format(now);
}

/** Today, but never before the snapshot: a device clock that runs behind asOf must not bring back an older tariff. */
export function effectiveDate(asOf: string, today: string | null): string {
  return today !== null && today > asOf ? today : asOf;
}

/** Whole days from `from` to `to` (YYYY-MM-DD, UTC arithmetic). */
export function daysBetween(from: string, to: string): number {
  return Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 86_400_000);
}

/**
 * Days after asOf when the snapshot is called old on screen: the refresh runs weekly (Mondays) and its PR is merged by
 * hand, so 10 days means at least one refresh was missed or not merged.
 */
export const STALE_AFTER_DAYS = 10;

export function isStale(asOf: string, today: string | null): boolean {
  return today !== null && daysBetween(asOf, today) > STALE_AFTER_DAYS;
}
