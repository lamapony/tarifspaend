import { describe, expect, it } from "vitest";
import companiesJson from "../../data/companies.json";
import kommunerJson from "../../data/kommuner.json";
import { addressTown, matchesCompany, matchesPlace } from "@/lib/search";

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

describe("matchesPlace (a town typed in the company box)", () => {
  const k = Object.values((kommunerJson as unknown as { kommuner: Record<string, { name: string }> }).kommuner).map((x) => x.name);
  const places = (q: string) => k.filter((n) => matchesPlace(q, n));

  it("every kommune name typed as written finds its kommune", () => {
    // Before: Høje-Taastrup, Lyngby-Taarbæk, Faaborg-Midtfyn, Ikast-Brande and Ringkøbing-Skjern found nothing (November 2026).
    const lost = k.filter((n) => !places(n).includes(n));
    expect(lost).toEqual([]);
    expect(places("Lyngby-Taarbæk")).toEqual(["Lyngby-Taarbæk"]);
    expect(places("ringkobing-skjern")).toEqual(["Ringkøbing-Skjern"]);
  });
  it("still matches word starts in any spelling", () => {
    expect(places("Høje Taastrup")).toEqual(["Høje-Taastrup"]);
    expect(places("lyngby")).toEqual(["Lyngby-Taarbæk"]);
    expect(places("aarhus")).toEqual(["Aarhus"]);
  });
  it("the postal form of a town finds its kommune", () => {
    expect(places("København NV")).toEqual(["København"]);
    expect(places("Frederiksberg C")).toEqual(["Frederiksberg"]);
    expect(places("Aarhus C")).toEqual(["Aarhus"]);
    expect(places("Odense SØ")).toEqual(["Odense"]);
    expect(places("Aalborg Øst")).toEqual(["Aalborg"]);
    expect(places("Esbjerg Ø")).toEqual(["Esbjerg"]);
    expect(places("Kgs. Lyngby")).toEqual(["Lyngby-Taarbæk"]);
    expect(places("Kongens Lyngby")).toEqual(["Lyngby-Taarbæk"]);
  });
  it("a whole address or its postal line finds the kommune of its postal town", () => {
    // Before: "8000 Aarhus C" and "Vestergade 12, 8000 Aarhus C" found nothing, though "Aarhus C" found Aarhus (November 2026).
    expect(places("8000 Aarhus C")).toEqual(["Aarhus"]);
    expect(places("Vestergade 12, 8000 Aarhus C")).toEqual(["Aarhus"]);
    expect(places("Nørrebrogade 1, 2. tv., 2200 København N")).toEqual(["København"]);
    expect(places("Jernbanegade 4, 5000 Odense C, Danmark")).toEqual(["Odense"]);
    expect(places("Lundtoftevej 7, 2800 Kgs. Lyngby")).toEqual(["Lyngby-Taarbæk"]);
    // A postal town that is not a kommune name, or a postnummer alone, still names none.
    expect(places("Strandvejen 100, 2900 Hellerup")).toEqual([]);
    expect(places("8000")).toEqual([]);
  });
  it("addressTown reads the town after the last postnummer, never a house number", () => {
    expect(addressTown("Vestergade 12, 8000 Aarhus C")).toBe("Aarhus C");
    expect(addressTown("Vej 1234 A, 8000 Aarhus C")).toBe("Aarhus C");
    expect(addressTown("8000 Aarhus C, Danmark")).toBe("Aarhus C");
    expect(addressTown("Aarhus C")).toBeNull();
    expect(addressTown("8000")).toBeNull();
    expect(addressTown("8000 ")).toBeNull();
    expect(addressTown("Vestergade 12")).toBeNull();
  });
  it('"Kbh", its postal form and an address with it find København', () => {
    // Before: "Kbh" found nothing and was told the grid company is not the supplier, though København has the most meters
    // of any kommune (November 2026).
    expect(places("Kbh")).toEqual(["København"]);
    expect(places("kbh.")).toEqual(["København"]);
    expect(places("Kbh. NV")).toEqual(["København"]);
    expect(places("Kbh Ø")).toEqual(["København"]);
    expect(places("Nørrebrogade 1, 2200 Kbh N")).toEqual(["København"]);
    // Only as a whole word: "Kb" asks for no town, and "Kbhx" is no short form.
    expect(places("Kbhx")).toEqual([]);
  });
  it('a kommune name written with "kommune" or "regionskommune" finds its kommune', () => {
    // Before: all 98 kommuner matched nothing when "kommune" followed their name ("Aarhus kommune", "Københavns Kommune",
    // "Bornholms Regionskommune") and were told the grid company is not the supplier.
    const lost = k.filter((n) => !places(`${n} kommune`).includes(n));
    expect(lost).toEqual([]);
    expect(places("Københavns Kommune")).toEqual(["København"]);
    expect(places("København kommune")).toEqual(["København"]);
    expect(places("Kbh kommune")).toEqual(["København"]);
    expect(places("Kbh's kommune")).toEqual(["København"]);
    expect(places("Bornholms Regionskommune")).toEqual(["Bornholm"]);
    expect(places("Aarhus Kommune")).toEqual(["Aarhus"]);
    expect(places("Vesthimmerlands Kommune")).toEqual(["Vesthimmerlands"]);
    expect(places("Lyngby-Taarbæk Kommune")).toEqual(["Lyngby-Taarbæk"]);
    expect(places("Lyngby-Taarbæks kommune")).toEqual(["Lyngby-Taarbæk"]);
    expect(places("Kgs. Lyngby kommune")).toEqual(["Lyngby-Taarbæk"]);
    // The word alone, a short prefix before it, or a non-kommune postal town still names no kommune.
    expect(places("kommune")).toEqual([]);
    expect(places("regionskommune")).toEqual([]);
    expect(places("A kommune")).toEqual([]);
    expect(places("Kø kommune")).toEqual([]);
    expect(places("Kgs. kommune")).toEqual([]);
    expect(places("Hellerup kommune")).toEqual([]);
    expect(places("Tårs kommune")).toEqual([]);
  });
  it("district letters or Kgs. alone, or a town not in the list, name no kommune", () => {
    expect(places("Kgs.")).toEqual([]);
    expect(places("kongens")).toEqual([]);
    expect(places("")).toEqual([]);
    expect(places("Aarhus Kolding")).toEqual([]);
    expect(places("Norlys")).toEqual([]);
    expect(places("8000")).toEqual([]);
  });
});
