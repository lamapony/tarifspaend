import { describe, expect, it } from "vitest";
import { band, chargeDate, rowSavingLabel, cheapestStart, chargesOn, dayProfile, extraCharges, fromMiddle, hourComponents, isChecked, leaderboard, leaderboardSnippet, loadCost, medianPeak, monthsLabel, moveSaving, nextPeakChange, nextTariffInfo, priceGap, rankLine, rankWords, rowForSeason, savingLabel, savingPeriod, shownRow, wholeParts, yearlySaving, zeroGrid } from "@/lib/cost";
import { ELAFGIFT_2026, MOMS } from "@/lib/constants";
import { effectiveDate } from "@/lib/today";
import { companyByNumber, data } from "@/lib/data";
import { currentRow, hourlyPrices, seasonOf } from "@/lib/tariff-core.mjs";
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
  it("does not claim a cheapest start or saving when any candidate has missing prices", () => {
    // The chosen 18:00 load is known, but an unknown 05:00 price could change the cheapest start.
    const incomplete = totals.map((p, h) => h === 5 ? null : p);
    expect(loadCost(incomplete, 10, 2, 18)).toBe(40);
    for (let hours = 1; hours <= 23; hours++) {
      expect(cheapestStart(incomplete, 10, hours)).toBeNull();
      expect(moveSaving(incomplete, 10, hours, 18)).toBeNull();
    }
    expect(cheapestStart(totals.slice(0, 23), 10, 2)).toBeNull();
    expect(cheapestStart(Array(24).fill(null), 10, 2)).toBeNull();
  });
  it("keeps published zero and negative prices in a complete comparison", () => {
    const known = Array(24).fill(2);
    known[5] = 0;
    known[6] = -1;
    expect(cheapestStart(known, 10, 2)).toEqual({ start: 5, cost: -5 });
    expect(moveSaving(known, 10, 2, 18)?.saving).toBe(25);
  });
  it("has nothing to move for a load that fills the day", () => {
    // 23 hours still leave one hour out, so a start can skip the dearest hour.
    expect(moveSaving(totals, 23, 23, 18)).not.toBeNull();
    // 24 hours cover every hour once, so every start costs the same. 28 hours count four hours twice, so a "saving" would
    // only come from which four the wrap-around repeats.
    expect(moveSaving(totals, 24, 24, 18)).toBeNull();
    expect(moveSaving(totals, 300, 28, 18)).toBeNull();
  });
  it("names the Tarifmodel 3.0 bands", () => {
    expect([0, 5, 6, 16, 17, 20, 21, 23].map(band)).toEqual(["lavlast", "lavlast", "højlast", "højlast", "spidslast", "spidslast", "højlast", "højlast"]);
  });
});

describe("committed data", () => {
  const radius = companyByNumber("791") as Company;
  // Radius while it has a row in force, otherwise any company that has one (a publication gap must not fail a refresh).
  const subject = currentRow(radius.rows, data.asOf) ? radius : data.companies.find((c) => currentRow(c.rows, data.asOf));
  const cur = (subject ? currentRow(subject.rows, data.asOf) : null) as PriceRow;

  it("elafgift from DataHub (EA-001) equals the statutory 2026 rate", () => {
    expect(chargesOn(data.energinet, data.asOf).elafgift).toBe(ELAFGIFT_2026.value);
  });

  it.skipIf(!subject)("Radius: total at 18:00 and 02:00 equals the documented formula incl. 25 % moms", () => {
    const zone = data.spot.zones[subject!.zone];
    const p = dayProfile(cur, zone, data.energinet, data.asOf);
    const ch = chargesOn(data.energinet, data.asOf);
    for (const h of [18, 2]) {
      const grid = hourlyPrices(cur.prices)[h] as number;
      const spot = (zone[h].avg as number) / 1000;
      const expected = (spot + grid + (ch.transmission as number) + (ch.system as number) + (ch.elafgift as number)) * 1.25;
      expect(p[h].grid).toBe(grid);
      expect(p[h].total).toBeCloseTo(expected, 12);
    }
    expect(p[18].grid).toBe(hourlyPrices(cur.prices)[18]);
    expect(p[2].grid).toBe(hourlyPrices(cur.prices)[2]);
  });

  it("uses Energinet's charges in force on a future row's start date", () => {
    const next = radius.rows.find((r) => r.validFrom === "2027-01-01");
    if (!next) return;
    const ch = chargesOn(data.energinet, "2027-01-01");
    expect(ch.transmission).not.toBeNull();
    const p = dayProfile(next, data.spot.zones.DK2, data.energinet, data.asOf);
    expect(p[0].energinet).toBeCloseTo((ch.transmission as number) + (ch.system as number), 12);
  });

  it.skipIf(!subject)("season rows: the current row's season is current, the other falls back to the next or latest published row", () => {
    const now = seasonOf(cur.validFrom);
    expect(rowForSeason(subject!, now, data.asOf)?.status).toBe("current");
    const other = rowForSeason(subject!, now === "vinter" ? "sommer" : "vinter", data.asOf);
    if (other) expect(["upcoming", "expired"]).toContain(other.status);
  });

  it("without an explicit season every company shows the row in force now", () => {
    for (const c of data.companies) {
      const now = currentRow(c.rows, data.asOf);
      if (now) expect(shownRow(c, null, data.asOf)?.row, c.name).toBe(now);
    }
  });

  it("leaderboard: zero rows are not ranked; ranks follow the 18:00 price and equal prices share one", () => {
    const lb = leaderboard(data.companies, data.asOf);
    const ranked = lb.filter((x) => x.status === "ranked");
    // Competition ranking (1, 2, 2, 4): a rank is 1 + the companies strictly cheaper, and a tie names every other company on it.
    for (const x of ranked) {
      const others = ranked.filter((y) => y !== x);
      expect(x.rank, x.company.name).toBe(1 + others.filter((y) => (y.peak as number) < (x.peak as number)).length);
      expect(x.dearRank, x.company.name).toBe(1 + others.filter((y) => (y.peak as number) > (x.peak as number)).length);
      expect(x.tiedWith.map((c) => c.number).sort(), x.company.name).toEqual(others.filter((y) => y.peak === x.peak).map((y) => y.company.number).sort());
    }
    // Without ties the ranks are still 1..n in row order.
    ranked.forEach((x, i) => {
      if (x.tiedWith.length === 0) expect(x.rank).toBe(i + 1);
    });
    for (let i = 1; i < ranked.length; i++) expect(ranked[i].peak as number).toBeGreaterThanOrEqual(ranked[i - 1].peak as number);
    const kimbrer = lb.find((x) => x.company.number === "084");
    if (kimbrer && kimbrer.row && hourlyPrices(kimbrer.row.prices).every((v) => v === 0)) expect(kimbrer.status).toBe("zero");
  });
});

describe("yearlySaving (docs/MODEL.md, case D)", () => {
  const prof = (night: number, day: number, peak: number) => shaped(night, day, peak);
  const company = (rows: PriceRow[]): Company => ({ number: "x", name: "X", slug: "x", zone: "DK1", gln: "1", checked: null, crosscheck: null, codes: ["C"], issues: [], rows, extras: [] });
  const spot = Array.from({ length: 24 }, (_, hour) => ({ hour, avg: 0, min: 0, max: 0, days: 1 }));
  const en = { transmission: [], system: [], elafgift: [] };
  it("leaves out days whose saving cannot be computed (missing charges) and never extrapolates", () => {
    // 1 kWh, 1 hour; with zero spot and no Energinet rows the charges are missing -> total null -> no saving counted.
    const c = company([{ code: "C", note: null, validFrom: "2026-10-01", validTo: "2027-01-01", prices: prof(0.1, 0.3, 0.9) }]);
    expect(yearlySaving(c, spot, en, "2026-11-18", 1, 1, 1).days).toBe(0);
  });
  const flatCharges = { transmission: [{ code: "40000", note: null, validFrom: "2026-01-01", validTo: null, prices: [0] }], system: [{ code: "41000", note: null, validFrom: "2026-01-01", validTo: null, prices: [0] }], elafgift: [{ code: "EA-001", note: null, validFrom: "2026-01-01", validTo: null, prices: [0] }] };
  it("counts no saving days when a spot hour is missing, even if the original load is priced", () => {
    const c = company([{ code: "C", note: null, validFrom: "2026-10-01", validTo: "2027-01-01", prices: prof(0.2, 0.4, 1.0) }]);
    const incomplete = spot.map((p) => p.hour === 5 ? { ...p, avg: null, min: null, max: null, days: 0 } : p);
    const y = yearlySaving(c, incomplete, flatCharges, "2026-11-18", 1, 2, 7);
    expect(y).toMatchObject({ total: 0, days: 0, firstDate: null, lastDate: null, parts: [] });
  });
  it("uses each day's own row: 44 days at one price, 90 at another, stops where publication stops", () => {
    const c = company([
      { code: "C", note: null, validFrom: "2026-10-01", validTo: "2027-01-01", prices: prof(0.2, 0.4, 1.0) }, // saving 0.8 × 1.25 = 1.0
      { code: "C", note: null, validFrom: "2027-01-01", validTo: "2027-04-01", prices: prof(0.2, 0.4, 1.8) }, // saving 1.6 × 1.25 = 2.0
    ]);
    const y = yearlySaving(c, spot, flatCharges, "2026-11-18", 1, 1, 7);
    // 2026-11-18 .. 2026-12-31 = 44 days on row 1, 2027-01-01 .. 2027-03-31 = 90 days on row 2; 7 runs a week = 1 a day.
    expect(y.days).toBe(134);
    expect(y.total).toBeCloseTo(44 * 1.0 + 90 * 2.0, 10);
    expect(y.lastDate).toBe("2027-03-31"); // the tariff's real last day, not a sampled week start
  });
  it("a slice of a few days earns only those days, not a full week (Aal, 16-21 November)", () => {
    const c = company([{ code: "C", note: null, validFrom: "2026-11-16", validTo: "2026-11-21", prices: prof(0.2, 0.4, 1.0) }]); // saving 1.0 per run
    const y = yearlySaving(c, spot, flatCharges, "2026-11-18", 1, 1, 7);
    expect(y.days).toBe(3); // 18, 19 and 20 November
    expect(y.total).toBeCloseTo(3, 10); // 3 runs, not 7
    expect(y.lastDate).toBe("2026-11-20");
    expect(savingPeriod(y.days)).toBe("over de næste 3 dage");
    expect(y.contiguous).toBe(true);
    expect(savingLabel(y)).toBe("over de næste 3 dage");
  });
  it("covered days with a publication gap are not called 'the next N days' (only 18 and 25 November published)", () => {
    const c = company([
      { code: "C", note: null, validFrom: "2026-11-18", validTo: "2026-11-19", prices: prof(0.2, 0.4, 1.0) },
      { code: "C", note: null, validFrom: "2026-11-25", validTo: "2026-11-26", prices: prof(0.2, 0.4, 1.0) },
    ]);
    const y = yearlySaving(c, spot, flatCharges, "2026-11-18", 1, 1, 7);
    expect(y.days).toBe(2);
    expect(y.contiguous).toBe(false);
    expect([y.firstDate, y.lastDate]).toEqual(["2026-11-18", "2026-11-25"]);
    expect(savingLabel(y)).toBe("på 2 dage med offentliggjort tarif mellem 18.\u00a0november 2026 og 25.\u00a0november 2026");
  });
  it("coverage that starts after today is not 'the next N days' either", () => {
    const c = company([{ code: "C", note: null, validFrom: "2026-11-20", validTo: "2026-11-23", prices: prof(0.2, 0.4, 1.0) }]);
    const y = yearlySaving(c, spot, flatCharges, "2026-11-18", 1, 1, 7);
    expect([y.days, y.contiguous]).toEqual([3, false]);
    expect(savingLabel(y)).toBe("på 3 dage med offentliggjort tarif mellem 20.\u00a0november 2026 og 22.\u00a0november 2026");
    expect(savingLabel({ days: 1, firstDate: "2026-11-25", lastDate: "2026-11-25", contiguous: false })).toBe("på 1 dag med offentliggjort tarif, 25.\u00a0november 2026");
  });
  it("counts only the shown row's days when asked (the explorer's other season never mixes with today's row)", () => {
    const winter: PriceRow = { code: "C", note: null, validFrom: "2026-10-01", validTo: "2027-04-01", prices: prof(0.2, 0.4, 1.0) }; // 1.0 per run
    const summer: PriceRow = { code: "C", note: null, validFrom: "2027-04-01", validTo: "2027-05-17", prices: prof(0.2, 0.4, 0.6) }; // 0.4 × 1.25 = 0.5 per run
    const c = company([winter, summer]);
    const y = yearlySaving(c, spot, flatCharges, "2026-11-18", 1, 1, 7, 18, summer);
    expect(y.days).toBe(46); // 1 April .. 16 May 2027
    expect(y.total).toBeCloseTo(46 * 0.5, 10);
    expect([y.firstDate, y.lastDate, y.contiguous]).toEqual(["2027-04-01", "2027-05-16", false]);
    expect(rowSavingLabel(y, "sommertariffen")).toBe("på 46 dage med sommertariffen, 1.\u00a0april 2027 til og med 16.\u00a0maj 2027");
    // An ended row has no days left.
    const ended: PriceRow = { code: "C", note: null, validFrom: "2026-02-01", validTo: "2026-04-01", prices: prof(0.2, 0.4, 1.0) };
    expect(yearlySaving(company([ended, winter]), spot, flatCharges, "2026-11-18", 1, 1, 7, 18, ended).days).toBe(0);
  });
  it("splits the period figure by per-run saving, so the lines add up to it", () => {
    const c = company([
      { code: "C", note: null, validFrom: "2026-10-01", validTo: "2027-01-01", prices: prof(0.2, 0.4, 1.0) }, // 1.0 per run
      { code: "C", note: null, validFrom: "2027-01-01", validTo: "2027-04-01", prices: prof(0.2, 0.4, 1.8) }, // 2.0 per run
    ]);
    const y = yearlySaving(c, spot, flatCharges, "2026-11-18", 1, 1, 3);
    expect(y.parts.map((p) => [p.firstDate, p.lastDate, p.days, p.stretches])).toEqual([
      ["2026-11-18", "2026-12-31", 44, [["2026-11-18", "2026-12-31"]]],
      ["2027-01-01", "2027-03-31", 90, [["2027-01-01", "2027-03-31"]]],
    ]);
    expect(y.parts[0].perRun).toBeCloseTo(1.0, 10);
    expect(y.parts[0].total).toBeCloseTo((44 * 3) / 7, 10);
    expect(y.parts[1].total).toBeCloseTo((90 * 2.0 * 3) / 7, 10);
    expect(y.parts.reduce((a, p) => a + p.total, 0)).toBeCloseTo(y.total, 10);
  });
  it("days with the same per-run saving are one part, with the runs of days it covers (winter, summer, winter again)", () => {
    const c = company([
      { code: "C", note: null, validFrom: "2026-10-01", validTo: "2027-04-01", prices: prof(0.2, 0.4, 1.0) },
      { code: "C", note: null, validFrom: "2027-04-01", validTo: "2027-10-01", prices: prof(0.2, 0.4, 0.6) },
      { code: "C", note: null, validFrom: "2027-10-01", validTo: "2028-04-01", prices: prof(0.2, 0.4, 1.0) },
    ]);
    const y = yearlySaving(c, spot, flatCharges, "2026-11-18", 1, 1, 7);
    expect(y.parts).toHaveLength(2);
    expect(y.parts[0].stretches).toEqual([
      ["2026-11-18", "2027-03-31"],
      ["2027-10-01", "2027-11-16"],
    ]);
    expect(y.parts[1].stretches).toEqual([["2027-04-01", "2027-09-30"]]);
    expect(y.parts[0].days + y.parts[1].days).toBe(364);
  });
  it("whole kroner per part add up to the rounded total (largest remainder)", () => {
    // 0.6 + 0.6 + 0.6 = 1.8, rounded 2: rounding each line alone would give 3.
    expect(wholeParts([{ total: 0.6 }, { total: 0.6 }, { total: 0.6 }])).toEqual([1, 1, 0]);
    expect(wholeParts([{ total: 620.2 }, { total: 1503.6 }, { total: 504.3 }])).toEqual([620, 1504, 504]);
    expect(wholeParts([{ total: 10 }, { total: 20 }])).toEqual([10, 20]);
  });
  it("leaves out days whose row is published as 0 in every hour and names them (Kimbrer until 31 December 2026)", () => {
    const zero: PriceRow = { code: "C", note: null, validFrom: "2026-09-01", validTo: "2027-01-01", prices: Array(24).fill(0) };
    const next: PriceRow = { code: "C", note: null, validFrom: "2027-01-01", validTo: "2027-04-01", prices: prof(0.2, 0.4, 1.0) }; // 1.0 per run
    const y = yearlySaving(company([zero, next]), spot, flatCharges, "2026-11-25", 1, 1, 7);
    // Only the 90 priced days count; the 37 zero days (25 November .. 31 December) are named, never added at a spot-only saving.
    expect([y.days, y.firstDate, y.lastDate, y.contiguous]).toEqual([90, "2027-01-01", "2027-03-31", false]);
    expect(y.total).toBeCloseTo(90, 10);
    expect(y.parts).toHaveLength(1);
    expect(y.zero).toEqual({ days: 37, firstDate: "2026-11-25", lastDate: "2026-12-31" });
    expect(savingLabel(y)).toBe("på 90 dage med kendt nettarif mellem 1.\u00a0januar 2027 og 31.\u00a0marts 2027");
    // Only zero days: nothing to add up, and no total.
    const only0 = yearlySaving(company([zero]), spot, flatCharges, "2026-11-25", 1, 1, 7);
    expect([only0.days, only0.total, only0.zero?.days]).toEqual([0, 0, 37]);
    // A tariff with no zero row has no `zero` and keeps its wording.
    expect(yearlySaving(company([next]), spot, flatCharges, "2026-11-25", 1, 1, 7).zero).toBeNull();
  });
  it("a fully published year is contiguous and says 'om året'", () => {
    const c = company([{ code: "C", note: null, validFrom: "2026-01-01", validTo: null, prices: prof(0.2, 0.4, 1.0) }]);
    const y = yearlySaving(c, spot, flatCharges, "2026-11-18", 1, 1, 7);
    expect([y.days, y.contiguous, savingLabel(y)]).toEqual([364, true, "om året"]);
  });
  it("names the period: 'om året' only for a fully published year", () => {
    expect(savingPeriod(364)).toBe("om året");
    expect(savingPeriod(140)).toBe("over de næste 20 uger");
    expect(savingPeriod(7)).toBe("over den næste uge");
    expect(savingPeriod(1)).toBe("over den næste dag");
  });
});

describe("shown row and cross-check (pinned November 2026 fixtures)", () => {
  const row = (validFrom: string, validTo: string | null, p: number): PriceRow => ({ code: "C-Tarif", note: null, validFrom, validTo, prices: [p, ...Array(23).fill(null)] });
  // Kimbrer as published on 2026-11-18: the row in force started 1 September (a "sommer" start month) and is 0 in every hour.
  const kimbrer: Company = {
    number: "084", name: "Kimbrer Elnet A/S", slug: "kimbrer-elnet", zone: "DK1", gln: "1", checked: null, crosscheck: null, codes: ["C-Tarif"], issues: [], extras: [],
    rows: [row("2026-04-01", "2026-09-01", 0.4699), row("2026-09-01", "2027-01-01", 0), row("2027-01-01", "2027-04-01", 0.8035)],
  };
  it("without an explicit season shows the current row even when its start month is summer", () => {
    const s = shownRow(kimbrer, null, "2026-11-18");
    expect(s?.row.validFrom).toBe("2026-09-01");
    expect(s?.status).toBe("current");
    expect(s?.season).toBe("sommer");
  });
  it("an explicit winter choice shows the upcoming winter row, labelled upcoming", () => {
    const s = shownRow(kimbrer, "vinter", "2026-11-18");
    expect(s?.row.validFrom).toBe("2027-01-01");
    expect(s?.status).toBe("upcoming");
  });
  it("zero rows are not ranked", () => {
    expect(leaderboard([kimbrer], "2026-11-18")[0].status).toBe("zero");
  });
  it("equal 18:00 prices share a rank and the next rank is skipped; the words count from the nearer end", () => {
    const flat = (number: string, name: string, p: number): Company => ({
      ...kimbrer, number, name, slug: name.toLowerCase(), rows: [{ ...row("2026-09-01", null, p), prices: Array(24).fill(p) }],
    });
    const lb = leaderboard([flat("1", "D", 0.9), flat("2", "B", 0.5), flat("3", "C", 0.5), flat("4", "A", 0.2), flat("5", "E", 0.9)], "2026-11-18");
    expect(lb.map((x) => [x.company.name, x.rank, x.dearRank])).toEqual([["A", 1, 5], ["B", 2, 3], ["C", 2, 3], ["D", 4, 1], ["E", 4, 1]]);
    expect(lb[1].tiedWith.map((c) => c.name)).toEqual(["C"]);
    expect(lb[0].tiedWith).toEqual([]);
    expect(lb.map((x) => rankWords(x))).toEqual(["den billigste", "den 2. billigste", "den 2. billigste", "den dyreste", "den dyreste"]);
  });
  it("the home rank sentence is the ranking's rank, said only for the row the ranking ranked", () => {
    const flat = (number: string, name: string, p: number): Company => ({
      ...kimbrer, number, name, slug: name.toLowerCase(), rows: [{ ...row("2026-09-01", "2027-01-01", p), prices: Array(24).fill(p) }, { ...row("2027-01-01", null, p + 1), prices: Array(24).fill(p + 1) }],
    });
    const cos = [flat("1", "D", 0.9), flat("2", "B", 0.5), flat("3", "C", 0.5), flat("4", "A", 0.2), kimbrer];
    const lb = leaderboard(cos, "2026-11-18");
    expect(rankLine(lb, cos[0], cos[0].rows[0])).toBe("Nettariffen kl.\u00a018–19 er den dyreste af 4.");
    // A tie shares the rank, as on the ranking.
    expect(rankLine(lb, cos[1], cos[1].rows[0])).toBe(rankLine(lb, cos[2], cos[2].rows[0]));
    expect(rankLine(lb, cos[1], cos[1].rows[0])).toContain("den 2. billigste af 4.");
    // Another row (a later tariff, the other season, an ended slice) was not ranked: no sentence under its figures.
    expect(rankLine(lb, cos[0], cos[0].rows[1])).toBeNull();
    expect(rankLine(lb, cos[0], null)).toBeNull();
    // A row published as 0 in every hour is not ranked.
    expect(rankLine(lb, kimbrer, kimbrer.rows[0])).toBeNull();
  });
  it("the ranking's snippet leads with the range and its two ends, and counts only ranked companies", () => {
    const flat = (number: string, name: string, p: number): Company => ({
      ...kimbrer, number, name, slug: name.toLowerCase(), rows: [{ ...row("2026-09-01", null, p), prices: Array(24).fill(p) }],
    });
    // Kimbrer (0 in every hour) is listed but not ranked: "de 3", never the 4 companies.
    const lb = leaderboard([flat("1", "Dyr A/S", 0.9), flat("2", "Mellem A/S", 0.5), flat("3", "Billig A/S", 0.2), kimbrer], "2026-11-18");
    const s = leaderboardSnippet(lb, "2026-11-18");
    expect(s).toBe(
      "Kl. 18–19 spænder nettariffen fra 0,2 kr./kWh hos Billig A/S til 0,9 hos Dyr A/S, blandt de 3 rangerede netselskaber, ekskl. moms pr. 18. november 2026. Find dit selskabs nr. og kl. 02–03.",
    );
    // A shared end says how many share it instead of naming one of them.
    const tied = leaderboard([flat("1", "D", 0.9), flat("2", "B", 0.5), flat("4", "A", 0.2), flat("5", "E", 0.9)], "2026-11-18");
    expect(leaderboardSnippet(tied, "2026-11-18")).toContain("fra 0,2 kr./kWh hos A til 0,9 hos 2 selskaber,");
    // Fewer than two ranked rows: no range to state.
    expect(leaderboardSnippet(leaderboard([flat("1", "D", 0.9), kimbrer], "2026-11-18"), "2026-11-18")).not.toContain("spænder");
  });
  it("the ranking's snippet on the live data names the H1's range and the ranked count within its first 160 characters", () => {
    const lb = leaderboard(data.companies, data.asOf);
    const ranked = lb.filter((x) => x.status === "ranked");
    const s = leaderboardSnippet(lb, data.asOf);
    const head = s.slice(0, 160);
    expect(head).toContain(`fra ${String(ranked[0].peak).replace(".", ",")} kr./kWh`);
    expect(head).toContain(`til ${String(ranked[ranked.length - 1].peak).replace(".", ",")} `);
    expect(head).toContain(`de ${ranked.length} rangerede`);
    expect(s).not.toMatch(/^Alle /);
  });
  it("rank words: the cheaper half counts from the cheapest, the dearer half from the dearest", () => {
    // 34 ranked without ties, as the leaderboard had on 18 November 2026.
    expect(rankWords({ rank: 1, dearRank: 34 })).toBe("den billigste");
    expect(rankWords({ rank: 17, dearRank: 18 })).toBe("den 17. billigste");
    expect(rankWords({ rank: 18, dearRank: 17 })).toBe("den 17. dyreste");
    expect(rankWords({ rank: 32, dearRank: 3 })).toBe("den 3. dyreste");
    expect(rankWords({ rank: 34, dearRank: 1 })).toBe("den dyreste");
  });
  it("a check covers exactly its own period", () => {
    const c: Company = { ...kimbrer, checked: { code: "C-Tarif", validFrom: "2026-09-01", validTo: "2027-01-01" } };
    expect(isChecked(c, c.rows[1])).toBe(true);
    expect(isChecked(c, c.rows[2])).toBe(false); // the next period is not covered by an earlier check
    expect(isChecked(c, row("2026-09-01", "2027-02-01", 0))).toBe(false); // extended validity is a different period
    expect(isChecked(kimbrer, kimbrer.rows[1])).toBe(false);
  });
  // Cerius and Dinel as published on 2026-11-18 (named acceptance cases; the E2E suite picks live examples by condition).
  const cerius: Company = {
    ...kimbrer, number: "740", name: "Cerius A/S", slug: "cerius", zone: "DK2", codes: ["30TR_C_ET"],
    rows: [row("2026-04-01", "2026-10-01", 0.449811), row("2026-10-01", "2027-01-01", 1.038025), row("2027-01-01", "2027-04-01", 1.109871), row("2027-04-01", "2027-05-17", 0.480944)],
  };
  it("Cerius: winter row in force, summer toggle shows the upcoming April row", () => {
    expect(shownRow(cerius, null, "2026-11-18")).toMatchObject({ status: "current", season: "vinter", row: { validFrom: "2026-10-01" } });
    expect(rowForSeason(cerius, "sommer", "2026-11-18")).toMatchObject({ status: "upcoming", row: { validFrom: "2027-04-01" } });
  });
  it("Dinel: no recorded check, so its row in force is not cross-checked", () => {
    const dinel: Company = { ...kimbrer, number: "233", name: "Dinel A/S", slug: "dinel", rows: [row("2026-10-01", "2027-01-01", 0.5539)] };
    expect(isChecked(dinel, shownRow(dinel, null, "2026-11-18")?.row)).toBe(false);
  });
});

describe("the visitor's date decides the row in force (review 20.11: 'gælder nu' must not freeze at build time)", () => {
  const row = (validFrom: string, validTo: string | null, p: number): PriceRow => ({ code: "C", note: null, validFrom, validTo, prices: [p, ...Array(23).fill(null)] });
  const company = (rows: PriceRow[]): Company => ({ number: "x", name: "X", slug: "x", zone: "DK1", gln: "1", checked: null, crosscheck: null, codes: ["C"], issues: [], rows, extras: [] });
  const c = company([row("2026-10-01", "2027-01-01", 0.9), row("2027-01-01", "2027-04-01", 1.1)]);
  const asOf = "2026-11-18";

  it("on 1 January the 2027 row is in force, not the expired 2026 row (snapshot from November)", () => {
    expect(shownRow(c, null, asOf)?.row.validFrom).toBe("2026-10-01");
    const jan = shownRow(c, null, effectiveDate(asOf, "2027-01-01"));
    expect(jan?.row.validFrom).toBe("2027-01-01");
    expect(jan?.status).toBe("current");
  });
  it("after the last published row ends, nothing is called current", () => {
    const later = shownRow(c, null, effectiveDate(asOf, "2027-04-02"));
    expect(later?.status).toBe("expired");
  });
  it("short slices (a few days at a time) roll over day by day", () => {
    const aal = company([row("2026-11-16", "2026-11-21", 0.5), row("2026-11-21", "2026-11-23", 0.6)]);
    expect(shownRow(aal, null, effectiveDate(asOf, "2026-11-21"))?.row.validFrom).toBe("2026-11-21");
  });
  it("'de næste N dage' counts from the visitor's date, not the snapshot date", () => {
    const spot = Array.from({ length: 24 }, (_, hour) => ({ hour, avg: 0, min: 0, max: 0, days: 1 }));
    const zero = (code: string) => [{ code, note: null, validFrom: "2026-01-01", validTo: null, prices: [0] }];
    const en = { transmission: zero("40000"), system: zero("41000"), elafgift: zero("EA-001") };
    const shaped = company([{ ...row("2026-11-16", "2026-11-30", 0), prices: Array.from({ length: 24 }, (_, h) => (h === 18 ? 1 : 0)) }]);
    const y = yearlySaving(shaped, spot, en, effectiveDate(asOf, "2026-11-25"), 1, 1, 7);
    expect(y.firstDate).toBe("2026-11-25");
    expect(y.days).toBe(5); // 25..29 November
    expect(y.contiguous).toBe(true);
  });
});

describe("chargeDate (which EA-001 row the elafgift note names)", () => {
  const r = (validFrom: string): PriceRow => ({ code: "C", note: null, validFrom, validTo: null, prices: [1] });
  it("is the row's start for an upcoming row, else the screen date", () => {
    expect(chargeDate(r("2027-01-01"), "2026-11-18")).toBe("2027-01-01");
    expect(chargeDate(r("2026-10-01"), "2026-11-18")).toBe("2026-11-18");
  });
  it("is the row's last day for an ended row (an old tariff is never priced with later charges)", () => {
    const ended: PriceRow = { code: "C", note: null, validFrom: "2026-10-01", validTo: "2027-01-01", prices: [1] };
    expect(chargeDate(ended, "2027-01-02")).toBe("2026-12-31");
    expect(chargeDate(ended, "2027-01-01")).toBe("2026-12-31");
    expect(chargeDate(ended, "2026-12-31")).toBe("2026-12-31");
  });
  it("the committed EA-001 row in force on the snapshot date is the one the chart note prints", () => {
    const ea = currentRow(data.energinet.elafgift, data.asOf);
    expect(ea).not.toBeNull();
    expect(chargesOn(data.energinet, data.asOf).elafgift).toBe(hourlyPrices(ea!.prices)[0]);
  });
});

describe("monthsLabel: name a row by its months when its season name contradicts them", () => {
  it("a row from 1 September to 31 December is mostly winter: named by months", () => {
    expect(monthsLabel({ validFrom: "2026-09-01", validTo: "2027-01-01" })).toBe("sep.–dec. 2026");
  });
  it("crossing a year names both years", () => {
    expect(monthsLabel({ validFrom: "2026-09-01", validTo: "2027-02-01" })).toBe("sep. 2026–jan. 2027");
  });
  it("a season row that fits, a short slice and an open row keep the season name", () => {
    expect(monthsLabel({ validFrom: "2026-10-01", validTo: "2027-01-01" })).toBeNull();
    expect(monthsLabel({ validFrom: "2026-04-01", validTo: "2026-10-01" })).toBeNull();
    expect(monthsLabel({ validFrom: "2026-11-16", validTo: "2026-11-21" })).toBeNull();
    expect(monthsLabel({ validFrom: "2026-09-01", validTo: null })).toBeNull();
  });
});

describe("priceGap (docs/MODEL.md, case E)", () => {
  const c = { transmission: 0.043, system: 0.072, elafgift: 0.008 };
  const flatNight = hourComponents(400, 0.1, c);
  const peak = hourComponents(2000, 0.9, c);
  const profile = Array.from({ length: 24 }, (_, h) => (h === 18 ? peak : flatNight));
  it("gives the gap of the two shown figures and the nettarif share", () => {
    const g = priceGap(profile)!;
    expect(g.peak).toBe(Math.round(peak.total! * 100) / 100);
    expect(g.gap).toBeCloseTo(g.peak - g.night, 10);
    // parts ex moms: nettarif +0.8, spot +1.6 → 1/3 and 2/3
    expect(g.gridShare).toBeCloseTo(1 / 3, 10);
    expect(g.spotShare).toBeCloseTo(2 / 3, 10);
  });
  it("is null when a price is missing, and gives no shares when there is no gap", () => {
    const missing = profile.map((p, h) => (h === 2 ? hourComponents(null, 0.1, c) : p));
    expect(priceGap(missing)).toBeNull();
    const same = Array.from({ length: 24 }, () => flatNight);
    expect(priceGap(same)).toMatchObject({ gap: 0, gridShare: null, spotShare: null });
  });
});

describe("zeroGrid: a row published as 0 in every hour", () => {
  const c = { transmission: 0.043, system: 0.072, elafgift: 0.008 };
  it("is true only when every hour's nettarif is 0, never for a missing hour or a flat non-zero tariff", () => {
    const zero = Array.from({ length: 24 }, (_, h) => hourComponents(h === 18 ? 2000 : 400, 0, c));
    expect(zeroGrid(zero)).toBe(true);
    expect(zeroGrid(zero.map((p, h) => (h === 5 ? hourComponents(400, null, c) : p)))).toBe(false);
    expect(zeroGrid(Array.from({ length: 24 }, () => hourComponents(400, 0.4, c)))).toBe(false);
    expect(zeroGrid([])).toBe(false);
  });
  it("matches the leaderboard's zero status for every company in the snapshot", () => {
    for (const x of leaderboard(data.companies, data.asOf)) {
      if (!x.row) continue;
      const p = dayProfile(x.row, data.spot.zones[x.company.zone], data.energinet, data.asOf);
      expect(zeroGrid(p), x.company.name).toBe(x.status === "zero");
    }
  });
});

describe("nextPeakChange (T6: does kl. 18–19 change with the next tariff?)", () => {
  const row = (prices: (number | null)[]): PriceRow => ({ code: "C", note: null, validFrom: "2026-10-01", validTo: "2027-01-01", prices });
  it("names the rise with both published values, all decimals, unit kept with the number", () => {
    expect(nextPeakChange(row(shaped(0.106175, 0.318524, 0.955573)), row(shaped(0.115933, 0.3478, 1.043399)))).toBe(
      "Da stiger nettariffen kl.\u00a018–19 fra 0,955573 til 1,043399\u00a0kr./kWh ekskl. moms.",
    );
  });
  it("names a fall and an unchanged hour", () => {
    expect(nextPeakChange(row(shaped(0.1, 0.3, 0.7604)), row(shaped(0.1, 0.3, 0.6626)))).toContain("Da falder nettariffen kl.\u00a018–19 fra 0,7604 til 0,6626");
    expect(nextPeakChange(row(shaped(0.1, 0.3, 0.6468)), row(shaped(0.2, 0.3, 0.6468)))).toBe(
      "Da er nettariffen kl.\u00a018–19 den samme, 0,6468\u00a0kr./kWh ekskl. moms.",
    );
  });
  it("reads a flat tariff stored in Price1 only", () => {
    const flat = row([0.25, ...Array(23).fill(null)]);
    expect(nextPeakChange(flat, row(shaped(0.1, 0.3, 0.5)))).toContain("fra 0,25 til 0,5");
  });
  it("says nothing without a next row, with a missing hour, or over a published 0", () => {
    const peak = row(shaped(0.1, 0.3, 0.8));
    expect(nextPeakChange(peak, null)).toBeNull();
    expect(nextPeakChange(row(Array(24).fill(null)), peak)).toBeNull();
    expect(nextPeakChange(row(Array(24).fill(0)), peak)).toBeNull(); // Kimbrer Sep.–dec. 2026 to January
    expect(nextPeakChange(peak, row(Array(24).fill(0)))).toBeNull();
  });
  it("on the live data, every company with a later row and a priced kl. 18–19 gets a sentence that matches its tables", () => {
    let said = 0;
    for (const c of data.companies) {
      const cur = currentRow(c.rows, data.asOf);
      const next = c.rows.find((r) => r.validFrom > data.asOf) ?? null;
      if (!cur) continue;
      const s = nextPeakChange(cur, next);
      const a = hourlyPrices(cur.prices)[18];
      const b = next ? hourlyPrices(next.prices)[18] : null;
      if (!next || !a || !b) {
        expect(s, c.name).toBeNull();
        continue;
      }
      said++;
      expect(s, c.name).toContain(String(b).replace(".", ","));
      expect(s, c.name).toMatch(b > a ? /stiger/ : b < a ? /falder/ : /den samme/);
    }
    expect(said).toBeGreaterThan(0);
  });
});

describe("nextTariffInfo (expired rows never name a past row as 'Næste offentliggjorte tarif')", () => {
  const mk = (validFrom: string, validTo: string | null, peak: number): PriceRow => ({
    code: "C",
    note: null,
    validFrom,
    validTo,
    prices: shaped(0.1, 0.3, peak),
  });

  it("current and upcoming rows name the earliest strictly-future row and its peak change", () => {
    const som = mk("2026-05-01", "2026-10-01", 0.24);
    const cur = mk("2026-10-01", "2027-01-01", 0.5539);
    const jan = mk("2027-01-01", "2027-04-01", 0.6188);
    const apr = mk("2027-04-01", "2027-10-01", 0.2947);
    const oct = mk("2027-10-01", "2028-01-01", 0.6801);
    const rows = [oct, som, apr, cur, jan]; // unsorted to verify earliest-after sorting

    const fromCur = nextTariffInfo(rows, { row: cur, status: "current", season: "vinter" }, "2026-11-18", cur);
    expect(fromCur?.row).toBe(jan);
    expect(fromCur?.change).toContain("fra 0,5539 til 0,6188");

    const fromUp = nextTariffInfo(rows, { row: apr, status: "upcoming", season: "sommer" }, "2026-11-18", cur);
    expect(fromUp?.row).toBe(oct);
    expect(fromUp?.change).toContain("fra 0,2947 til 0,6801");

    expect(nextTariffInfo(rows, { row: oct, status: "upcoming", season: "vinter" }, "2026-11-18", cur)).toBeNull();
  });

  it("an expired season while another row is in force returns null instead of naming an already-active or already-expired row", () => {
    // Mirrors Elektrus / Hurup: expired summer -> expired October -> current November -> upcoming January.
    const som = mk("2026-08-01", "2026-10-01", 0.2531);
    const oct = mk("2026-10-01", "2026-11-01", 0.5841);
    const nov = mk("2026-11-01", "2027-01-01", 0.3263);
    const jan = mk("2027-01-01", "2027-02-01", 0.668);
    expect(nextTariffInfo([som, oct, nov, jan], { row: som, status: "expired", season: "sommer" }, "2026-11-18", nov)).toBeNull();
  });

  it("an expired row during a publication gap names the next future row without drawing a rise/fall across the gap", () => {
    const old = mk("2026-10-01", "2027-01-01", 0.5);
    const apr = mk("2027-04-01", "2027-10-01", 0.25);
    const gap = nextTariffInfo([old, apr], { row: old, status: "expired", season: "vinter" }, "2027-01-15", null);
    expect(gap).toEqual({ row: apr, change: null });
    expect(nextTariffInfo([old], { row: old, status: "expired", season: "vinter" }, "2027-01-15", null)).toBeNull();
    expect(nextTariffInfo([old], null, "2027-01-15", null)).toBeNull();
  });

  it("on the live data, no company and season ever names a past row as 'Næste offentliggjorte tarif'", () => {
    let expiredChecked = 0;
    for (const c of data.companies) {
      const inForce = currentRow(c.rows, data.asOf);
      for (const s of ["vinter", "sommer"] as const) {
        const shown = shownRow(c, s, data.asOf);
        const info = nextTariffInfo(c.rows, shown, data.asOf, inForce);
        if (info) expect(info.row.validFrom > data.asOf, `${c.name} ${s}`).toBe(true);
        if (shown?.status === "expired" && inForce) {
          expiredChecked++;
          expect(info, `${c.name} ${s}`).toBeNull();
        }
      }
    }
    expect(expiredChecked).toBeGreaterThan(0);
  });
});

describe("extraCharges (which extra charges the company page's head names)", () => {
  const row = (prices: (number | null)[]): PriceRow => ({ code: "R", note: "Rabat Nettarif C", validFrom: "2026-01-01", validTo: null, prices });
  it("a row of 0 in every hour, or a flat 0 in Price1 only, changes no price", () => {
    expect(extraCharges(row(Array(24).fill(0)))).toBe(false);
    expect(extraCharges(row([0, ...Array(23).fill(null)]))).toBe(false);
  });
  it("a positive charge or a negative rebate in any hour does", () => {
    expect(extraCharges(row([0.0375, ...Array(23).fill(null)]))).toBe(true);
    expect(extraCharges(row(shaped(0, 0, -0.0996)))).toBe(true);
  });
});

describe("medianPeak and fromMiddle (funnel 2026-11-24 n)", () => {
  it("an odd count is one published value with all its decimals", () => {
    expect(medianPeak([0.3, 0.955573, 0.1864])).toEqual({ value: 0.3, text: "0,3" });
    expect(medianPeak([0.955573])).toEqual({ value: 0.955573, text: "0,955573" });
  });
  it("an even count is the mean of the two middle values, printed with 3 decimals", () => {
    const m = medianPeak([0.5986, 0.1864, 0.5947, 1.5803]);
    expect(m?.value).toBeCloseTo(0.59665, 12);
    expect(m?.text).toBe("0,597");
  });
  it("two equal middle values stay the published value", () => {
    expect(medianPeak([0.1, 0.7907, 0.7907, 0.9])).toEqual({ value: 0.7907, text: "0,7907" });
  });
  it("no ranked values give no median", () => {
    expect(medianPeak([])).toBeNull();
  });
  it("says how far above or below, or nothing when it rounds to the middle", () => {
    expect(fromMiddle(0.955573, 0.59665)).toBe("0,359 kr./kWh højere");
    expect(fromMiddle(0.1864, 0.59665)).toBe("0,410 kr./kWh lavere");
    expect(fromMiddle(0.5966, 0.59665)).toBeNull();
    expect(fromMiddle(0.3, 0.3)).toBeNull();
  });
  it("the live ranking's median sits between its cheapest and dearest", () => {
    const peaks = leaderboard(data.companies, data.asOf).filter((x) => x.status === "ranked").map((x) => x.peak as number);
    const m = medianPeak(peaks)!;
    expect(m.value).toBeGreaterThanOrEqual(Math.min(...peaks));
    expect(m.value).toBeLessThanOrEqual(Math.max(...peaks));
    expect(peaks.filter((p) => p < m.value).length).toBeLessThanOrEqual(peaks.length / 2);
    expect(peaks.filter((p) => p > m.value).length).toBeLessThanOrEqual(peaks.length / 2);
  });
});
