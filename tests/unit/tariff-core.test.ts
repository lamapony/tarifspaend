import { describe, expect, it } from "vitest";
import { checkedPeriod, checkedRow, conflictingDates, currentRow, dedupeByPeriod, displayRows, hourlyPrices, isFlat, samePeriod, seasonOf } from "@/lib/tariff-core.mjs";

const flat = (p: number) => [p, ...Array(23).fill(null)];
const shaped = (night: number, day: number, peak: number) =>
  Array.from({ length: 24 }, (_, h) => (h < 6 ? night : h >= 17 && h < 21 ? peak : day));
const row = (code: string, validFrom: string, validTo: string | null, prices: (number | null)[]) => ({ code, validFrom, validTo, prices });

describe("hourlyPrices", () => {
  it("fills a flat tariff (Price1 only) across all 24 hours, per the dataset comment", () => {
    expect(hourlyPrices(flat(0.3588))).toEqual(Array(24).fill(0.3588));
    expect(isFlat(flat(0.3588))).toBe(true);
  });
  it("keeps a published 0 as 0 and a missing Price1 as missing (never 0)", () => {
    expect(hourlyPrices(Array(24).fill(0))).toEqual(Array(24).fill(0));
    expect(hourlyPrices(Array(24).fill(null))).toEqual(Array(24).fill(null));
  });
  it("keeps an hourly vector unchanged", () => {
    const p = shaped(0.106175, 0.318524, 0.955573);
    expect(hourlyPrices(p)).toEqual(p);
    expect(isFlat(p)).toBe(false);
  });
});

describe("currentRow", () => {
  it("finds a tariff that started in an earlier year and is still open (Læsø case)", () => {
    const rows = [row("43100", "2025-01-01", "2027-01-01", flat(0.3588))];
    expect(currentRow(rows, "2026-11-18")?.validFrom).toBe("2025-01-01");
  });
  it("treats ValidTo as exclusive: on the shared date the newer row applies", () => {
    const summer = row("DT_C_01", "2026-04-01", "2026-10-01", shaped(0.106175, 0.159262, 0.414082));
    const winter = row("DT_C_01", "2026-10-01", "2027-01-01", shaped(0.106175, 0.318524, 0.955573));
    expect(currentRow([summer, winter], "2026-09-30")).toBe(summer);
    expect(currentRow([summer, winter], "2026-10-01")).toBe(winter);
  });
  it("prefers the newest ValidFrom when an old open-ended row also covers the date", () => {
    const old = row("C", "2023-02-01", null, flat(0.4));
    const fresh = row("C", "2026-10-01", "2027-01-01", shaped(0.0879, 0.2636, 0.7907));
    expect(currentRow([old, fresh], "2026-11-18")).toBe(fresh);
    expect(currentRow([old, fresh], "2027-02-01")).toBe(old);
  });
  it("returns null when nothing covers the date", () => {
    expect(currentRow([row("X", "2027-01-01", null, flat(1))], "2026-11-18")).toBeNull();
  });
});

describe("codes and periods", () => {
  it("detects two whitelisted codes that disagree for the same period", () => {
    const a = row("NT-01", "2026-10-01", "2027-01-01", shaped(0.0922, 0.2765, 0.8294));
    const b = row("NT-10", "2026-10-01", "2027-01-01", shaped(0.0922, 0.2765, 0.8294));
    const c = row("NT-10", "2027-01-01", "2027-04-01", shaped(0.2, 0.3, 0.9));
    const d = row("NT-01", "2027-01-01", "2027-04-01", shaped(0.1, 0.3, 0.9));
    expect(conflictingDates([a, b])).toEqual([]);
    expect(conflictingDates([a, b, c, d])).toEqual(["2027-01-01"]);
  });
  it("keeps one row per period, first whitelisted code wins", () => {
    const a = row("NT-10", "2026-10-01", "2027-01-01", flat(1));
    const b = row("NT-01", "2026-10-01", "2027-01-01", flat(1));
    expect(dedupeByPeriod([a, b], ["NT-01", "NT-10"])).toEqual([b]);
  });
  it("classifies seasons by start month (winter Oct–Mar, summer Apr–Sep)", () => {
    expect(seasonOf("2026-10-01")).toBe("vinter");
    expect(seasonOf("2027-01-01")).toBe("vinter");
    expect(seasonOf("2026-04-01")).toBe("sommer");
    expect(seasonOf("2026-09-28")).toBe("sommer");
  });
  it("shows current, upcoming and the latest past row per season", () => {
    const rows = [
      row("C", "2025-10-01", "2026-04-01", flat(1)),
      row("C", "2026-04-01", "2026-10-01", flat(2)),
      row("C", "2026-10-01", "2027-01-01", flat(3)),
      row("C", "2027-01-01", "2027-04-01", flat(4)),
    ];
    expect(displayRows(rows, "2026-11-18").map((r) => r.validFrom)).toEqual(["2025-10-01", "2026-04-01", "2026-10-01", "2027-01-01"]);
  });
});

describe("checkedRow (a price-sheet check is bound to one period and its 24 prices)", () => {
  const winter = row("DT_C_01", "2026-10-01", "2027-01-01", shaped(0.106175, 0.318524, 0.955573));
  const next = row("DT_C_01", "2027-01-01", "2027-04-01", shaped(0.11, 0.33, 1.043399));
  const cc = { verified: true, period: { code: "DT_C_01", validFrom: "2026-10-01", validTo: "2027-01-01" }, hours: hourlyPrices(winter.prices) };
  it("matches the checked period with unchanged prices", () => {
    expect(checkedRow(cc, [winter, next])).toBe(winter);
  });
  it("lapses when DataHub corrects a price of the checked period", () => {
    const fixed = row("DT_C_01", "2026-10-01", "2027-01-01", shaped(0.106175, 0.318524, 0.96));
    expect(checkedRow(cc, [fixed, next])).toBeNull();
  });
  it("lapses when the period's validity or code changes, or the check has no period", () => {
    expect(checkedRow(cc, [row("DT_C_01", "2026-10-01", "2027-02-01", winter.prices)])).toBeNull();
    expect(checkedRow(cc, [row("DT_C_02", "2026-10-01", "2027-01-01", winter.prices)])).toBeNull();
    expect(checkedRow({ verified: true }, [winter])).toBeNull();
    expect(checkedRow({ ...cc, verified: false }, [winter])).toBeNull();
  });
  it("never certifies a later row, even once it is in force", () => {
    expect(checkedRow(cc, [next])).toBeNull();
  });
});

describe("checkedPeriod (one rule for the fetch, the data check, the client build and the tests)", () => {
  // One period published under two whitelisted codes with identical prices; the site keeps the first code.
  const prices = shaped(0.106175, 0.318524, 0.955573);
  const first = row("C_A", "2026-10-01", "2027-01-01", prices);
  const second = row("C_B", "2026-10-01", "2027-01-01", prices);
  const codes = ["C_A", "C_B"];
  const ccOn = (code: string) => ({ verified: true, period: { code, validFrom: "2026-10-01", validTo: "2027-01-01" }, hours: hourlyPrices(prices) });

  it("certifies the period when the check names the code the site shows", () => {
    expect(checkedPeriod(ccOn("C_A"), [second, first], codes)).toBe(first);
  });
  it("does not certify a period recorded against a code the site does not show, wherever it is called", () => {
    // checkedRow on the raw rows would say yes; the de-duplicated rows the site shows say no. checkedPeriod is the one answer.
    expect(checkedRow(ccOn("C_B"), [first, second])).toBe(second);
    expect(checkedPeriod(ccOn("C_B"), [first, second], codes)).toBeNull();
    expect(checkedPeriod(ccOn("C_B"), [second, first], codes)).toBeNull();
  });
});

describe("samePeriod (compare rows by value, not by object identity)", () => {
  const a = row("C_A", "2026-10-01", "2027-01-01", flat(0.3));
  it("is true for equal code and validity, even for different objects", () => {
    expect(samePeriod(a, { ...a, prices: [...a.prices] })).toBe(true);
  });
  it("is false for another code, other dates or a missing row", () => {
    expect(samePeriod(a, { ...a, code: "C_B" })).toBe(false);
    expect(samePeriod(a, { ...a, validTo: null })).toBe(false);
    expect(samePeriod(a, null)).toBe(false);
  });
});
