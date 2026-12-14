import { describe, expect, it } from "vitest";
import { dateDa, lastDayDa, parseNum, periodDa, untilDa } from "@/lib/format";

describe("validity wording never produces broken Danish", () => {
  it("closed periods name the last day (ValidTo is exclusive)", () => {
    expect(periodDa("2026-10-01", "2027-01-01")).toBe("1. oktober 2026 til og med 31. december 2026");
    expect(untilDa("2027-01-01")).toBe("til og med 31. december 2026");
  });
  it("open-ended periods say so, never 'til og med indtil videre'", () => {
    expect(periodDa("2026-10-01", null)).toBe("fra 1. oktober 2026, uden slutdato");
    expect(untilDa(null)).toBe("uden slutdato");
    expect(lastDayDa(null)).toBe("uden slutdato");
    expect(periodDa("2026-10-01", null)).not.toMatch(/til og med (indtil|uden)/);
  });
  it("a missing date reads as unknown, not as 'ingen slutdato'", () => {
    expect(dateDa(null)).toBe("ukendt dato");
  });
});

describe("parseNum (inputs in 'Flyt forbruget')", () => {
  it("accepts numbers above 0 and below 1,000 with a comma or a point", () => {
    expect(parseNum("7,5")).toBe(7.5);
    expect(parseNum(" 4 ")).toBe(4);
    expect(parseNum("999.9")).toBe(999.9);
  });
  it("rejects empty, zero, negative, 1,000 and above, and text", () => {
    for (const s of ["", " ", "0", "-1", "1000", "2500", "abc"]) expect(parseNum(s), s).toBeNull();
  });
});
