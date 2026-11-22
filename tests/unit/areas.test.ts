import { describe, expect, it } from "vitest";
import { companyAreas } from "@/lib/areas";

// Pinned November 2026 counts for the entries whose names differ only by a number (data/kommuner.json, a subset).
const list = [
  { name: "Aalborg", companies: [{ number: "131", mps: 118000 }, { number: "016", mps: 870 }] },
  { name: "Randers", companies: [{ number: "131", mps: 64000 }] },
  { name: "Silkeborg", companies: [{ number: "131", mps: 54000 }] },
  { name: "Viborg", companies: [{ number: "131", mps: 34000 }] },
  { name: "Rebild", companies: [{ number: "016", mps: 9 }] },
  { name: "Horsens", companies: [{ number: "245", mps: 37600 }] },
  { name: "Hedensted", companies: [{ number: "245", mps: 21800 }] },
  { name: "Vejle", companies: [{ number: "245", mps: 6500 }, { number: "999", mps: 0 }] },
  { name: "Bornholm", companies: [{ number: "911", mps: 29415 }] },
];

describe("companyAreas (picker line under each company)", () => {
  const a = companyAreas(list);
  it("names the two largest kommuner and counts the rest", () => {
    expect(a.get("131")).toBe("Kommuner: Aalborg, Randers og 2\u00a0andre");
  });
  it("names all kommuner when there are three or fewer, most meters first", () => {
    expect(a.get("245")).toBe("Kommuner: Horsens, Hedensted og Vejle");
    expect(a.get("016")).toBe("Kommuner: Aalborg og Rebild");
  });
  it("uses the singular for one kommune, without a preposition (på Bornholm, i Aalborg)", () => {
    expect(a.get("911")).toBe("Kommune: Bornholm");
  });
  it("leaves out a company without meters", () => {
    expect(a.has("999")).toBe(false);
  });
});
