import { describe, expect, it } from "vitest";
import { danishDate, daysBetween, effectiveDate, isStale, STALE_AFTER_DAYS } from "@/lib/today";

describe("danishDate", () => {
  it("uses the Danish calendar day, not UTC", () => {
    expect(danishDate(new Date("2026-12-31T23:30:00Z"))).toBe("2027-01-01"); // 00:30 in Copenhagen (CET)
    expect(danishDate(new Date("2027-06-30T22:30:00Z"))).toBe("2027-07-01"); // 00:30 in summer time (CEST)
    expect(danishDate(new Date("2026-11-20T10:00:00Z"))).toBe("2026-11-20");
  });
});

describe("effectiveDate (the date 'gælder nu' is decided on)", () => {
  it("is today once the snapshot is older than today, e.g. 1 January after a November snapshot", () => {
    expect(effectiveDate("2026-11-18", "2027-01-01")).toBe("2027-01-01");
  });
  it("never goes back before the snapshot, and is the snapshot date before the client knows today", () => {
    expect(effectiveDate("2026-11-18", "2026-11-01")).toBe("2026-11-18");
    expect(effectiveDate("2026-11-18", null)).toBe("2026-11-18");
  });
});

describe("staleness", () => {
  it("counts whole days and calls the snapshot old only after the threshold", () => {
    expect(daysBetween("2026-11-18", "2027-01-01")).toBe(44);
    expect(daysBetween("2027-03-27", "2027-03-29")).toBe(2); // across the DST switch
    expect(isStale("2026-11-18", "2026-11-28")).toBe(STALE_AFTER_DAYS < 10);
    expect(isStale("2026-11-18", "2026-11-29")).toBe(true);
    expect(isStale("2026-11-18", null)).toBe(false);
  });
});
