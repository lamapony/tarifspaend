import { describe, expect, it } from "vitest";
import { andList, kommunerFor, mostMeters, shareDa } from "@/lib/meters";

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
    expect(kommunerFor("085", list)).toEqual([{ code: "825", name: "Læsø", mps: 3000, share: 100 }]);
  });
  it("a single stray meter still counts; a zero count does not; an unknown company has none", () => {
    expect(kommunerFor("740", list).map((r) => r.name)).toEqual(["Greve", "København"]);
    expect(kommunerFor("791", list).some((r) => r.name === "Greve")).toBe(false);
    expect(kommunerFor("999", list)).toEqual([]);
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
