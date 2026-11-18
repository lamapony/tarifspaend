import { describe, expect, it } from "vitest";
import { band, cheapestStart, chargesOn, dayProfile, hourComponents, leaderboard, loadCost, moveSaving, rowForSeason } from "@/lib/cost";
import { ELAFGIFT_2026, MOMS } from "@/lib/constants";
import { companyByNumber, data } from "@/lib/data";
import { currentRow, hourlyPrices } from "@/lib/tariff-core.mjs";
import type { Company, PriceRow } from "@/lib/types";

const shaped = (night: number, day: number, peak: number) =>
  Array.from({ length: 24 }, (_, h) => (h < 6 ? night : h >= 17 && h < 21 ? peak : day));
const charges = { transmission: 0.043, system: 0.072, elafgift: 0.008 };

describe("hourComponents (docs/MODEL.md, case A)", () => {
  it("Radius winter 18:00 with a spot of 1,000 DKK/MWh", () => {
    const c = hourComponents(1000, 0.955573, charges);
    expect(c.spot).toBe(1);
    expect(c.energinet).toBeCloseTo(0.115, 12);
    // (1 + 0.955573 + 0.115 + 0.008) = 2.078573; × 1.25 = 2.59821625
    expect(c.moms).toBeCloseTo(0.51964325, 10);
    expect(c.total).toBeCloseTo(2.59821625, 10);
  });
  it("a missing input makes the total missing, never 0", () => {
    expect(hourComponents(null, 0.1, charges).total).toBeNull();
    expect(hourComponents(500, null, charges).total).toBeNull();
    expect(hourComponents(500, 0.1, { ...charges, elafgift: null }).total).toBeNull();
  });
  it("moms is 25 percent", () => expect(MOMS).toBe(0.25));
});

describe("loads (docs/MODEL.md, case B)", () => {
  const totals = shaped(1, 2, 4);
  it("spreads kWh evenly over the hours it runs, wrapping past midnight", () => {
    expect(loadCost(totals, 10, 2, 18)).toBe(40); // 5 kWh × 4 + 5 kWh × 4
    expect(loadCost(totals, 10, 2, 23)).toBe(15); // 5 × 2 (23:00) + 5 × 1 (00:00)
    expect(loadCost([...totals.slice(0, 5), null, ...totals.slice(6)], 1, 1, 5)).toBeNull();
  });
  it("finds the cheapest start and the saving per run", () => {
    expect(cheapestStart(totals, 10, 2)).toEqual({ start: 0, cost: 10 });
    expect(moveSaving(totals, 10, 2, 18)).toEqual({ from: 18, fromCost: 40, to: 0, toCost: 10, saving: 30 });
  });
  it("names the Tarifmodel 3.0 bands", () => {
    expect([0, 5, 6, 16, 17, 20, 21, 23].map(band)).toEqual(["lavlast", "lavlast", "højlast", "højlast", "spidslast", "spidslast", "højlast", "højlast"]);
  });
});

describe("committed data", () => {
  const radius = companyByNumber("791") as Company;
  const cur = currentRow(radius.rows, data.asOf) as PriceRow;

  it("elafgift from DataHub (EA-001) equals the statutory 2026 rate", () => {
    expect(chargesOn(data.energinet, data.asOf).elafgift).toBe(ELAFGIFT_2026.value);
  });

  it("Radius: total at 18:00 and 02:00 equals the documented formula incl. 25 % moms", () => {
    const p = dayProfile(cur, data.spot.zones.DK2, data.energinet, data.asOf);
    const ch = chargesOn(data.energinet, data.asOf);
    for (const h of [18, 2]) {
      const grid = hourlyPrices(cur.prices)[h] as number;
      const spot = (data.spot.zones.DK2[h].avg as number) / 1000;
      const expected = (spot + grid + (ch.transmission as number) + (ch.system as number) + (ch.elafgift as number)) * 1.25;
      expect(p[h].grid).toBe(grid);
      expect(p[h].total).toBeCloseTo(expected, 12);
    }
    expect(p[18].grid).toBe(cur.prices[18]);
    expect(p[2].grid).toBe(cur.prices[2]);
  });

  it("uses Energinet's charges in force on a future row's start date", () => {
    const next = radius.rows.find((r) => r.validFrom === "2027-01-01");
    if (!next) return;
    const ch = chargesOn(data.energinet, "2027-01-01");
    expect(ch.transmission).not.toBeNull();
    const p = dayProfile(next, data.spot.zones.DK2, data.energinet, data.asOf);
    expect(p[0].energinet).toBeCloseTo((ch.transmission as number) + (ch.system as number), 12);
  });

  it("season rows: winter is current, summer falls back to the next or latest published summer row", () => {
    expect(rowForSeason(radius, "vinter", data.asOf)?.status).toBe("current");
    expect(["upcoming", "expired"]).toContain(rowForSeason(radius, "sommer", data.asOf)?.status);
  });

  it("leaderboard: zero rows are not ranked; ranks are 1..n by the 18:00 price", () => {
    const lb = leaderboard(data.companies, data.asOf);
    const ranked = lb.filter((x) => x.status === "ranked");
    expect(ranked.map((x) => x.rank)).toEqual(ranked.map((_, i) => i + 1));
    for (let i = 1; i < ranked.length; i++) expect(ranked[i].peak as number).toBeGreaterThanOrEqual(ranked[i - 1].peak as number);
    const kimbrer = lb.find((x) => x.company.number === "084");
    if (kimbrer && kimbrer.row && hourlyPrices(kimbrer.row.prices).every((v) => v === 0)) expect(kimbrer.status).toBe("zero");
  });
});
