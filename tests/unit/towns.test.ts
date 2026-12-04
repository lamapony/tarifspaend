// Funnel 2026-11-26 (c): a town typed in the company box that is not a kommune name offers its kommune.
import { describe, expect, it } from "vitest";
import byerJson from "../../data/byer.json";
import kommunerJson from "../../data/kommuner.json";
import { matchesPlace, townIndex, townPlaces } from "@/lib/search";
import { townsFromBy1 } from "../../scripts/towns-core.mjs";

const byer = (byerJson as unknown as { byer: Record<string, string[]> }).byer;
const kommuner = (kommunerJson as unknown as { kommuner: Record<string, { name: string }> }).kommuner;
const names = Object.fromEntries(Object.entries(kommuner).map(([code, k]) => [code, k.name]));
const index = townIndex(byer);
const kommunerOf = (q: string) => townPlaces(q, index).map((x) => names[x.code]);

describe("townsFromBy1 (Danmarks Statistik BY1 code list)", () => {
  const tableinfo = {
    variables: [
      {
        id: "BYER",
        values: [
          { id: "00001100", text: "000-01100 Hovedstadsområdet" },
          { id: "10100101", text: "101-00101 Københavns Kommune" },
          { id: "10101100", text: "101-01100 København (del af Hovedstadsområdet)" },
          { id: "10199999", text: "101-99999 Landdistrikter" },
          { id: "15199997", text: "151-99997 Uden fast bopæl" },
          { id: "15110223", text: "151-10223 Smørumnedre (del af flere kommuner)" },
          { id: "19010223", text: "190-10223 Smørumnedre (del af flere kommuner)" },
          { id: "71010100", text: "710-10100 Hinnerup" },
          { id: "99910100", text: "999-10100 Udenfor" },
        ],
      },
    ],
  };
  it("keeps towns with their kommune codes and skips totals, rural districts, kommune names and unknown codes", () => {
    expect(townsFromBy1(tableinfo, { "101": "København", "151": "Ballerup", "190": "Furesø", "710": "Favrskov" })).toEqual({
      Hinnerup: ["710"],
      Smørumnedre: ["151", "190"],
    });
  });
});

describe("townPlaces (the company box)", () => {
  it("a town that is not a kommune name offers its kommune", () => {
    expect(kommunerOf("Hinnerup")).toEqual(["Favrskov"]);
    expect(kommunerOf("nykøbing f")).toEqual(["Guldborgsund"]);
    expect(kommunerOf("Nykøbing M")).toEqual(["Morsø"]);
    expect(kommunerOf("Nørresundby")).toEqual(["Aalborg"]);
    expect(kommunerOf("Skjern")).toEqual(["Ringkøbing-Skjern"]);
    expect(kommunerOf("Grenaa")).toEqual(["Norddjurs"]);
    expect(kommunerOf("grenå")).toEqual(["Norddjurs"]);
  });
  it("an address is read by its postal town", () => {
    expect(kommunerOf("Storegade 1, 8382 Hinnerup")).toEqual(["Favrskov"]);
    expect(kommunerOf("8382 Hinnerup")).toEqual(["Favrskov"]);
  });
  it("a town listed in several kommuner offers each", () => {
    expect(byer["Dalby"]?.length).toBeGreaterThan(1);
    expect(kommunerOf("Dalby")).toHaveLength(byer["Dalby"].length);
  });
  it("only the whole name counts: a prefix, a district letter that is not part of the name, or a big-city district names no kommune", () => {
    expect(kommunerOf("Hinn")).toEqual([]);
    expect(kommunerOf("Nykøbing")).toEqual([]);
    expect(kommunerOf("Viby J")).toEqual([]); // Aarhus district; the town "Viby" is in Roskilde
    expect(kommunerOf("Hellerup")).toEqual([]);
    expect(kommunerOf("Valby")).toEqual([]);
    expect(kommunerOf("Norlys")).toEqual([]);
    expect(kommunerOf("8000")).toEqual([]);
  });
  it("no listed town is named like a kommune, so a kommune name always finds the kommune itself", () => {
    const k = Object.values(names);
    expect(Object.keys(byer).filter((t) => k.some((n) => n.toLowerCase() === t.toLowerCase()))).toEqual([]);
    for (const n of k) expect(k.some((x) => matchesPlace(n, x))).toBe(true);
  });
  it("every town code is a kommune the box can open", () => {
    const missing = Object.entries(byer).flatMap(([t, codes]) => codes.filter((c) => !names[c]).map((c) => `${t} ${c}`));
    expect(missing).toEqual([]);
  });
});
