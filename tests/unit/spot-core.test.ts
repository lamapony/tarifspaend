import { describe, expect, it } from "vitest";
import { hourlyProfile } from "@/lib/spot-core.mjs";

type Q = [string, number | null];
const day = (date: string, price: (h: number) => number): Q[] =>
  Array.from({ length: 96 }, (_, i) => {
    const h = Math.floor(i / 4);
    const m = (i % 4) * 15;
    return [`${date}T${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}:00`, price(h)];
  });

describe("hourlyProfile", () => {
  it("averages quarter-hours per clock hour, then across days", () => {
    const p = hourlyProfile([...day("2026-11-01", (h) => 100 + h), ...day("2026-11-02", (h) => 300 + h)]);
    expect(p).toHaveLength(24);
    expect(p[18]).toEqual({ hour: 18, avg: 218, min: 118, max: 318, days: 2 });
  });
  it("autumn DST day: the doubled 02:00 hour counts as one day, averaged over its 8 quarter-hours", () => {
    const normal = day("2026-10-24", () => 100);
    // 2026-10-25: 02:00-02:45 occurs twice (first at 40, then at 0), as TimeDK repeats in DayAheadPrices.
    const dst: Q[] = day("2026-10-25", (h) => (h === 2 ? 40 : 100));
    dst.splice(12, 0, ["2026-10-25T02:00:00", 0], ["2026-10-25T02:15:00", 0], ["2026-10-25T02:30:00", 0], ["2026-10-25T02:45:00", 0]);
    expect(dst).toHaveLength(100);
    const p = hourlyProfile([...normal, ...dst]);
    expect(p[2]).toEqual({ hour: 2, avg: (100 + 20) / 2, min: 20, max: 100, days: 2 });
    expect(p[3].days).toBe(2);
  });
  it("spring DST day: the missing 02:00 hour just has one day less", () => {
    const spring = day("2027-03-28", () => 50).filter(([t]) => t.slice(11, 13) !== "02");
    const p = hourlyProfile([...day("2027-03-27", () => 70), ...spring]);
    expect(p[2]).toEqual({ hour: 2, avg: 70, min: 70, max: 70, days: 1 });
    expect(p[3].avg).toBe(60);
  });
  it("skips null prices instead of treating them as 0, and keeps negative prices", () => {
    const q: Q[] = [["2026-11-01T05:00:00", null], ["2026-11-01T05:15:00", -20], ["2026-11-01T05:30:00", null], ["2026-11-01T05:45:00", 20]];
    const p = hourlyProfile(q);
    expect(p[5]).toEqual({ hour: 5, avg: 0, min: 0, max: 0, days: 1 });
    expect(p[6]).toEqual({ hour: 6, avg: null, min: null, max: null, days: 0 });
  });
});
