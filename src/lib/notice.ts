// What the visitor-date notice on a static page (company page, leaderboard) says on a given Danish date. Pure, so the
// page can print the notice for every date range in the static HTML and pick the visitor's range before first paint
// (src/lib/dated.ts), instead of inserting it after mount and pushing the list down (CLS 0.042 at 375 on /netselskaber).
import { addDays } from "./tariff-core.mjs";
import { STALE_AFTER_DAYS } from "./today";

/** A row a list presents (leaderboard), one per company: its end, and the start of the next published row. */
export type ListedRow = { name: string; slug: string; validTo: string | null; nextFrom: string | null };
/** A published row listed further down the company page, with the id of its block (periodId). */
export type LaterRow = { validFrom: string; validTo: string | null; id: string };
export type NoticeProps = { validTo?: string | null; later?: LaterRow[]; ended?: ListedRow[] };

export type NoticeState =
  | { kind: "row-ended"; validTo: string; now: LaterRow | null; next: LaterRow | null; anyLater: boolean }
  | { kind: "rows-ended"; ended: (ListedRow & { started: boolean })[] }
  | { kind: "data-age" }
  | null;

/** The notice on `today` (YYYY-MM-DD); the day count of "data-age" is left to the caller. */
export function noticeState(today: string, asOf: string, p: NoticeProps): NoticeState {
  if (today <= asOf) return null;
  const { validTo, later } = p;
  if (validTo && today >= validTo) {
    // Decided on the visitor's date, not on the first row after the one shown: with Aal's few-day slices that row may
    // have ended as well, and the row in force may be the fourth one down.
    const now = later?.find((r) => r.validFrom <= today && (r.validTo === null || today < r.validTo)) ?? null;
    const next = later?.find((r) => r.validFrom > today) ?? null;
    return { kind: "row-ended", validTo, now, next, anyLater: (later?.length ?? 0) > 0 };
  }
  const ended = (p.ended ?? []).filter((r) => r.validTo !== null && r.validTo <= today);
  if (ended.length > 0) return { kind: "rows-ended", ended: ended.map((r) => ({ ...r, started: r.nextFrom !== null && r.nextFrom <= today })) };
  if (today > addDays(asOf, STALE_AFTER_DAYS)) return { kind: "data-age" };
  return null;
}

/**
 * The dates after asOf on which noticeState can change, ascending. Between two of them (from inclusive, to exclusive)
 * and after the last one the state is the same every day, so one printed notice per range covers every date.
 */
export function noticeBreaks(asOf: string, p: NoticeProps): string[] {
  const dates = [
    addDays(asOf, 1),
    addDays(asOf, STALE_AFTER_DAYS + 1),
    p.validTo,
    ...(p.later ?? []).flatMap((r) => [r.validFrom, r.validTo]),
    ...(p.ended ?? []).flatMap((r) => [r.validTo, r.nextFrom]),
  ].filter((d): d is string => typeof d === "string" && d > asOf);
  return [...new Set(dates)].sort();
}

export type NoticeRange = { from: string; to: string | null; state: NonNullable<NoticeState> };

/**
 * One printed notice per date range: [from, to), `to` null for the last, open range. Neighbouring ranges that say the
 * same are joined; ranges with no notice are left out.
 */
export function noticeRanges(asOf: string, p: NoticeProps): NoticeRange[] {
  const breaks = noticeBreaks(asOf, p);
  const out: NoticeRange[] = [];
  breaks.forEach((from, i) => {
    const state = noticeState(from, asOf, p);
    const to = breaks[i + 1] ?? null;
    const last = out.at(-1);
    if (!state) return;
    if (last && last.to === from && JSON.stringify(last.state) === JSON.stringify(state)) last.to = to;
    else out.push({ from, to, state });
  });
  return out;
}

/** Whether a range [from, to) holds `day`. */
export const inRange = (day: string, from: string, to: string | null) => from <= day && (to === null || day < to);
