import { describe, expect, it } from "vitest";
import companiesJson from "../../data/companies.json";
import kommunerJson from "../../data/kommuner.json";
import { matchesCompany } from "@/lib/search";

type C = { name: string; slug: string; number: string };
const raw = companiesJson as unknown as { companies?: C[] } | C[];
const all: C[] = Array.isArray(raw) ? raw : (raw.companies ?? []);
const names = (q: string) => all.filter((c) => matchesCompany(q, c)).map((c) => c.name);

describe("matchesCompany (the company box)", () => {
  it("still matches every word anywhere, the URL name and the number", () => {
    expect(names("trefor øst")).toEqual(["TREFOR El-net Øst A/S"]);
    expect(names("radius 791")).toEqual(["Radius Elnet A/S"]);
    expect(names("laeso")).toEqual(["Læsø Elnet A/S"]);
    expect(names("")).toHaveLength(all.length);
  });
  it('treats "El-net", "Elnet" and "El Net" as one spelling', () => {
    // These found nothing before and were told the name belonged to an electricity supplier, not a grid company.
    expect(names("trefor elnet")).toEqual(["TREFOR El-net A/S", "TREFOR El-net Øst A/S"]);
    expect(names("Trefor Elnet Øst")).toEqual(["TREFOR El-net Øst A/S"]);
    expect(names("elnet trefor")).toHaveLength(2);
    expect(names("ikast elnet")).toEqual(["Ikast El Net A/S"]);
    expect(names("aal elnet")).toEqual(["Aal El-Net A M B A"]);
    expect(names("radius el-net")).toEqual(["Radius Elnet A/S"]);
    expect(names("nordenergi")).toEqual(["Nord Energi Net A/S"]);
    expect(names("lnet")).toContain("L-Net A/S");
  });
  it("a word of punctuation asks for nothing; a name not in the list still finds nothing", () => {
    expect(names("trefor - øst")).toEqual(["TREFOR El-net Øst A/S"]);
    expect(names("Norlys")).toEqual([]);
    expect(names("0000")).toEqual([]);
  });
  it("kommune names still fall through to the kommune helper (no new company matches for a town)", () => {
    // November 2026: 97 of 98 kommune names match no company (the picker's comment); squashing must not add any.
    const k = Object.values((kommunerJson as unknown as { kommuner: Record<string, { name: string }> }).kommuner);
    const hits = k.filter((x) => names(x.name).length > 0).map((x) => x.name);
    expect(hits.length).toBeLessThanOrEqual(1);
  });
});
