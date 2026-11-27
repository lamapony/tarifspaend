import { describe, expect, it } from "vitest";
import { andList, kommuneBySlug, kommuneCompanies, kommuneSlug, kommuneTowns, kommunerFor, mainCompany, majorCompanies, mostMeters, priceSpread, shareDa, soleCompany } from "@/lib/meters";
import { data } from "@/lib/data";
import byerJson from "../../data/byer.json";

// Shaped like data/kommuner.json. The 791/740/016 counts are from the November 2026 snapshot (Cerius has one meter in
// København, N1 016 a minority in Aalborg); the other counts are made up for the rules.
const list = [
  { code: "101", name: "København", companies: [{ number: "791", mps: 381347 }, { number: "740", mps: 1 }] },
  { code: "147", name: "Frederiksberg", companies: [{ number: "791", mps: 61427 }] },
  { code: "851", name: "Aalborg", companies: [{ number: "344", mps: 120000 }, { number: "016", mps: 874 }] },
  { code: "840", name: "Rebild", companies: [{ number: "344", mps: 20000 }, { number: "016", mps: 5 }] },
  { code: "825", name: "Læsø", companies: [{ number: "085", mps: 3000 }] },
  { code: "253", name: "Greve", companies: [{ number: "740", mps: 17 }, { number: "791", mps: 0 }] },
];

describe("kommunerFor (company page: where it has meters)", () => {
  it("lists every kommune with a meter, by Danish name order, with count and share", () => {
    expect(kommunerFor("791", list).map((r) => r.name)).toEqual(["Frederiksberg", "København"]);
    // Danish order: "Aa" is "Å", so Aalborg comes after Rebild.
    const [reb, aal] = kommunerFor("016", list);
    expect(reb.name).toBe("Rebild");
    expect(aal).toMatchObject({ name: "Aalborg", mps: 874 });
    expect(aal.share).toBeCloseTo((874 / 120874) * 100, 6);
    expect(kommunerFor("085", list)).toEqual([{ code: "825", name: "Læsø", mps: 3000, share: 100, others: [] }]);
  });
  it("a single stray meter still counts; a zero count does not; an unknown company has none", () => {
    expect(kommunerFor("740", list).map((r) => r.name)).toEqual(["Greve", "København"]);
    expect(kommunerFor("791", list).some((r) => r.name === "Greve")).toBe(false);
    expect(kommunerFor("999", list)).toEqual([]);
  });
  it("names the other companies with meters in a shared kommune, most meters first, with their shares", () => {
    const aal = kommunerFor("016", list).find((r) => r.name === "Aalborg")!;
    expect(aal.others).toHaveLength(1);
    expect(aal.others[0]).toMatchObject({ number: "344", mps: 120000 });
    expect(aal.others[0].share + aal.share).toBeCloseTo(100, 9);
    // The majority company sees the minority one, however small.
    expect(kommunerFor("791", list).find((r) => r.name === "København")!.others).toMatchObject([{ number: "740", mps: 1 }]);
    // A company with zero meters in the kommune is not a candidate; a kommune with one company names no others.
    expect(kommunerFor("740", list).find((r) => r.name === "Greve")!.others).toEqual([]);
    expect(kommunerFor("791", list).find((r) => r.name === "Frederiksberg")!.others).toEqual([]);
    const three = [{ code: "1", name: "X", companies: [{ number: "a", mps: 5 }, { number: "b", mps: 50 }, { number: "c", mps: 20 }] }];
    expect(kommunerFor("a", three)[0].others.map((o) => o.number)).toEqual(["b", "c"]);
  });
  it("Danish order puts Aa words last and æ, ø, å after z", () => {
    const l = ["Aabenraa", "Ærø", "Odense", "Zealand"].map((name, i) => ({ code: String(i), name, companies: [{ number: "1", mps: 1 }] }));
    expect(kommunerFor("1", l).map((r) => r.name)).toEqual(["Odense", "Zealand", "Ærø", "Aabenraa"]);
  });
});

describe("mostMeters, andList, shareDa", () => {
  it("most meters first, at most three, ties by name", () => {
    const rows = kommunerFor("740", list).concat(kommunerFor("791", list));
    expect(mostMeters(rows).map((r) => r.name)).toEqual(["København", "Frederiksberg", "Greve"]);
    expect(mostMeters(rows, 1).map((r) => r.name)).toEqual(["København"]);
  });
  it("joins names the Danish way", () => {
    expect(andList([])).toBe("");
    expect(andList(["A"])).toBe("A");
    expect(andList(["A", "B"])).toBe("A og B");
    expect(andList(["A", "B", "C"])).toBe("A, B og C");
  });
  it("prints shares like the kommune helper", () => {
    expect(shareDa(0.4)).toBe("under 1");
    expect(shareDa(99.6)).toBe("over 99");
    expect(shareDa(100)).toBe("100");
    expect(shareDa(42.4)).toBe("42");
  });
});

describe("priceSpread (kommune helper: does the choice matter?)", () => {
  it("is the gap between the printed figures, not the raw values", () => {
    // 4,005 prints as 4,01 (rounded half up in øre) and 3,994 as 3,99: the stated gap is 0,02, as a reader subtracts.
    expect(priceSpread([4.0051, 3.994])).toEqual({ low: 3.99, high: 4.01, gap: 0.02 });
  });
  it("is zero when every listed company prints the same price", () => {
    expect(priceSpread([3.211, 3.208, 3.2104])?.gap).toBe(0);
  });
  it("skips missing prices and needs two known ones", () => {
    expect(priceSpread([null, 2.5, 3.75])).toEqual({ low: 2.5, high: 3.75, gap: 1.25 });
    expect(priceSpread([null, 2.5])).toBeNull();
    expect(priceSpread([])).toBeNull();
  });
});

describe("soleCompany (kommune helper: the kommune decides the company)", () => {
  it("names the one company with meters, ignoring companies listed with none", () => {
    expect(soleCompany(list[1])).toBe("791"); // Frederiksberg
    expect(soleCompany(list[4])).toBe("085"); // Læsø
    expect(soleCompany(list[5])).toBe("740"); // Greve: 791 listed with 0 meters
  });
  it("is null when several companies have meters, even one meter (København: Cerius has 1)", () => {
    expect(soleCompany(list[0])).toBeNull();
    expect(soleCompany(list[2])).toBeNull();
    expect(soleCompany({ companies: [] })).toBeNull();
  });
  it("names a company the site knows, in every kommune of the snapshot where only one has meters", () => {
    const known = new Set(data.companies.map((c) => c.number));
    const sole = data.kommuner.list.map(soleCompany).filter((n): n is string => n !== null);
    expect(sole.length).toBeGreaterThan(0);
    for (const n of sole) expect(known.has(n)).toBe(true);
  });
});

describe("mainCompany (kommune helper: one company has over 99 % of the meters)", () => {
  it("names the company with over 99 % when others have meters, with its count and the total", () => {
    expect(mainCompany(list[0])).toEqual({ number: "791", mps: 381347, total: 381348 }); // København: Cerius 1
    expect(mainCompany(list[3])).toEqual({ number: "344", mps: 20000, total: 20005 }); // Rebild
    expect(mainCompany(list[2])).toEqual({ number: "344", mps: 120000, total: 120874 }); // 99.28 %
  });
  it("is null for a sole company, a zero-count extra, an empty list and a share of exactly 99 % or less", () => {
    expect(mainCompany(list[1])).toBeNull(); // Frederiksberg: sole
    expect(mainCompany(list[5])).toBeNull(); // Greve fixture: 791 listed with 0
    expect(mainCompany({ companies: [] })).toBeNull();
    expect(mainCompany({ companies: [{ number: "a", mps: 99 }, { number: "b", mps: 1 }] })).toBeNull();
    expect(mainCompany({ companies: [{ number: "a", mps: 60 }, { number: "b", mps: 40 }] })).toBeNull();
  });
  it("in the snapshot: København and Randers, never with a sole company, always a company the site knows", () => {
    const byName = new Map(data.kommuner.list.map((k) => [k.name, k]));
    expect(mainCompany(byName.get("København")!)?.number).toBe("791");
    expect(mainCompany(byName.get("Randers")!)?.number).toBe("131");
    expect(mainCompany(byName.get("Aarhus")!)).toBeNull();
    const known = new Set(data.companies.map((c) => c.number));
    for (const k of data.kommuner.list) {
      const m = mainCompany(k);
      if (!m) continue;
      expect(soleCompany(k)).toBeNull();
      expect(known.has(m.number)).toBe(true);
    }
  });
});

describe("majorCompanies (kommune helper: 2+ companies hold over 99 % alongside <1 % spillover)", () => {
  it("groups companies with at least 1 % each when they together hold over 99 % and <1 % rows exist", () => {
    // Aarhus shape: Konstant 151 (67 %) + Dinel (33 %) = 202,630 of 202,632; N1 131 has 2 meters.
    expect(
      majorCompanies({
        companies: [
          { number: "151", mps: 135827 },
          { number: "233", mps: 66803 },
          { number: "131", mps: 2 },
        ],
      }),
    ).toEqual({ numbers: ["151", "233"], mps: 202630, minorMps: 2, total: 202632 });
    // Multiple minor companies summing under 1 %: minorMps is their sum.
    expect(
      majorCompanies({
        companies: [
          { number: "a", mps: 6000 },
          { number: "b", mps: 3950 },
          { number: "c", mps: 30 },
          { number: "d", mps: 20 },
        ],
      }),
    ).toEqual({ numbers: ["a", "b"], mps: 9950, minorMps: 50, total: 10000 });
  });

  it("is null for sole, main (>99 % in one), all >=1 %, zero-count extras, or <=99 % combined", () => {
    expect(majorCompanies(list[1])).toBeNull(); // Frederiksberg: sole
    expect(majorCompanies(list[0])).toBeNull(); // København: main (1 > 99 %)
    expect(majorCompanies({ companies: [{ number: "a", mps: 60 }, { number: "b", mps: 40 }] })).toBeNull();
    expect(
      majorCompanies({
        companies: [
          { number: "a", mps: 60 },
          { number: "b", mps: 40 },
          { number: "c", mps: 0 },
        ],
      }),
    ).toBeNull();
    // Exactly 99 % combined (not over 99 %): null.
    expect(
      majorCompanies({
        companies: [
          { number: "a", mps: 500 },
          { number: "b", mps: 490 },
          { number: "c", mps: 5 },
          { number: "d", mps: 5 },
        ],
      }),
    ).toBeNull();
    // Many minor companies summing above 1 %: null.
    expect(
      majorCompanies({
        companies: [
          { number: "a", mps: 500 },
          { number: "b", mps: 485 },
          { number: "c", mps: 5 },
          { number: "d", mps: 5 },
          { number: "e", mps: 5 },
        ],
      }),
    ).toBeNull();
  });

  it("in the snapshot: includes Aarhus and Odense, never overlaps sole or main, and every company is known", () => {
    const byName = new Map(data.kommuner.list.map((k) => [k.name, k]));
    expect(majorCompanies(byName.get("Aarhus")!)).toMatchObject({ numbers: ["151", "233"], minorMps: 2 });
    expect(majorCompanies(byName.get("Odense")!)).toMatchObject({ numbers: ["543", "531"], minorMps: 1 });
    expect(majorCompanies(byName.get("Vejle")!)).toBeNull(); // all 5 companies have >= 6 %
    expect(majorCompanies(byName.get("København")!)).toBeNull(); // mainCompany
    const known = new Set(data.companies.map((c) => c.number));
    for (const k of data.kommuner.list) {
      const m = majorCompanies(k);
      if (!m) continue;
      expect(soleCompany(k)).toBeNull();
      expect(mainCompany(k)).toBeNull();
      expect(m.mps + m.minorMps).toBe(m.total);
      expect(m.minorMps).toBeGreaterThan(0);
      for (const n of m.numbers) expect(known.has(n)).toBe(true);
    }
  });
});

describe("kommune pages (funnel 2026-11-27 (a))", () => {
  it("each kommune name gets a plain ASCII address, unique over the snapshot, that leads back to it", () => {
    expect(kommuneSlug("København")).toBe("koebenhavn");
    expect(kommuneSlug("Lyngby-Taarbæk")).toBe("lyngby-taarbaek");
    expect(kommuneSlug("Ærø")).toBe("aeroe");
    expect(kommuneSlug("Tårnby")).toBe("taarnby");
    const slugs = data.kommuner.list.map((k) => kommuneSlug(k.name));
    expect(new Set(slugs).size).toBe(data.kommuner.list.length);
    for (const s of slugs) expect(s).toMatch(/^[a-z0-9]+(-[a-z0-9]+)*$/);
    for (const k of data.kommuner.list) expect(kommuneBySlug(kommuneSlug(k.name), data.kommuner.list)).toBe(k);
    expect(kommuneBySlug("findes-ikke", data.kommuner.list)).toBeUndefined();
  });
  it("lists the companies with meters, most first, with shares that add up to 100", () => {
    const [kbh] = list;
    const rows = kommuneCompanies(kbh);
    expect(rows.map((r) => r.number)).toEqual(["791", "740"]);
    expect(rows[1].share).toBeCloseTo((1 / 381348) * 100, 9);
    expect(kommuneCompanies(list[5]).map((r) => r.number)).toEqual(["740"]); // 0 meters left out
    for (const k of data.kommuner.list) {
      const r = kommuneCompanies(k);
      expect(r.length).toBeGreaterThan(0);
      expect(r.reduce((a, x) => a + x.share, 0)).toBeCloseTo(100, 6);
    }
  });
});

describe("kommuneTowns (kommune page: the towns in it)", () => {
  const byer = { Aidt: ["710"], Hinnerup: ["710"], Svenstrup: ["330", "540", "710", "851"], Aabybro: ["849"], Ødum: ["710"] };
  it("lists the kommune's towns in Danish order, each with the other kommuner listing that name", () => {
    expect(kommuneTowns("710", byer)).toEqual([
      { town: "Aidt", others: [] },
      { town: "Hinnerup", others: [] },
      { town: "Svenstrup", others: ["330", "540", "851"] },
      { town: "Ødum", others: [] },
    ]);
    expect(kommuneTowns("849", byer)).toEqual([{ town: "Aabybro", others: [] }]);
    expect(kommuneTowns("101", byer)).toEqual([]);
  });
  it("puts every BY1 town on the page of each kommune it is listed in, and on no other", () => {
    const all = (byerJson as { byer: Record<string, string[]> }).byer;
    // Favrskov (710): Hinnerup is the town the box maps to it (funnel 2026-11-26 (c)).
    expect(kommuneTowns("710", all).map((t) => t.town)).toContain("Hinnerup");
    for (const k of data.kommuner.list) {
      for (const t of kommuneTowns(k.code, all)) expect(all[t.town]).toContain(k.code);
    }
    const placed = data.kommuner.list.reduce((n, k) => n + kommuneTowns(k.code, all).length, 0);
    expect(placed).toBe(Object.values(all).reduce((n, codes) => n + codes.length, 0));
  });
});
