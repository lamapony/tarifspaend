import { describe, expect, it } from "vitest";
import { dateDa, isoDatesDa, lastDayDa, parseNum, periodDa, rangeDa, untilDa } from "@/lib/format";

describe("validity wording never produces broken Danish", () => {
  it("closed periods name the last day (ValidTo is exclusive)", () => {
    expect(periodDa("2026-10-01", "2027-01-01")).toBe("1.\u00a0oktober 2026 til og med 31.\u00a0december 2026");
    expect(untilDa("2027-01-01")).toBe("til og med 31.\u00a0december 2026");
  });
  it("open-ended periods say so, never 'til og med indtil videre'", () => {
    expect(periodDa("2026-10-01", null)).toBe("fra 1.\u00a0oktober 2026, uden slutdato");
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
    for (const s of ["", " ", "0", "-1", "1000", "2500", "abc", "1.000", "1e2", "0x10", "1,5,5"]) expect(parseNum(s), s).toBeNull();
  });
});

describe("isoDatesDa (pipeline periods read in Danish)", () => {
  it("rewrites full dates and months, leaves other text alone", () => {
    const isoDatesDaPlain = (t: string) => isoDatesDa(t).replace(/\u00a0/g, " ");
    expect(isoDatesDaPlain("ValidFrom 2014-01-01 til 2027-12-23, status pr. 2026-11-18")).toBe(
      "ValidFrom 1. januar 2014 til 23. december 2027, status pr. 18. november 2026",
    );
    expect(isoDatesDaPlain("2026-10")).toBe("oktober 2026");
    expect(isoDatesDaPlain("2026-10-19 til 2026-11-17")).toBe("19. oktober 2026 til 17. november 2026");
    expect(isoDatesDaPlain("Gældende kodeliste")).toBe("Gældende kodeliste");
    expect(isoDatesDaPlain("FOLK1A 2026-13")).toBe("FOLK1A 2026-13");
  });
});

it("keeps each date on one line", () => {
  expect(isoDatesDa("2026-10-19")).toBe("19.\u00a0oktober\u00a02026");
});

describe("keepTogether (pipeline and constant text on a phone)", () => {
  it("ties a day number to its month and a number to its unit", async () => {
    const { keepTogether } = await import("@/lib/format");
    expect(keepTogether("fra 1. januar 2027 er 0,955573 kr./kWh og 25 %")).toBe("fra 1. januar 2027 er 0,955573 kr./kWh og 25 %");
    expect(keepTogether("Nr. 1 af 34")).toBe("Nr. 1 af 34");
  });
});

describe("rangeDa (the days of one line in the period saving)", () => {
  it("names the year once when both days share it, both years across a new year, one date for one day", () => {
    expect(rangeDa("2027-01-01", "2027-03-31")).toBe("1.\u00a0januar til og med 31.\u00a0marts 2027");
    expect(rangeDa("2026-11-23", "2027-01-31")).toBe("23.\u00a0november 2026 til og med 31.\u00a0januar 2027");
    expect(rangeDa("2027-04-01", "2027-04-01")).toBe("1.\u00a0april 2027");
  });
});
