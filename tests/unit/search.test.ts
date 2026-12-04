import { describe, expect, it } from "vitest";
import companiesJson from "../../data/companies.json";
import kommunerJson from "../../data/kommuner.json";
import { addressTown, matchesCompany, matchesPlace, searchCompanies } from "@/lib/search";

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

describe("searchCompanies (generic grid-company words in the company box)", () => {
  const found = (q: string) => searchCompanies(q, all).map((c) => c.name);

  it('"N1 elnet", "N1 net" and "N1 netselskab" find all N1 companies instead of a dead end', () => {
    // Before: N1 A/S (833,383 of 3,652,249 meters, 22.8 %) matched nothing with "elnet", "net" or "netselskab" and was
    // too short for boxGuesses, so it was told the grid company is not the supplier.
    const n1 = ["N1 A/S - 016", "N1 A/S - 131", "N1 A/S - 344"];
    for (const q of ["N1 elnet", "N1 el-net", "N1 el net", "N1 net", "N1 netselskab", "N1 netselskabet", "Netselskabet N1", "N1 Elnet A/S"]) {
      expect(found(q), q).toEqual(n1);
    }
    expect(found("N1 131 elnet")).toEqual(["N1 A/S - 131"]);
    expect(found("N1 elnet 131")).toEqual(["N1 A/S - 131"]);
    expect(found("N1-131")).toEqual(["N1 A/S - 131"]);
  });

  it('companies without "Elnet" or "Netselskab" in their DataHub name still match directly', () => {
    expect(found("Cerius elnet")).toEqual(["Cerius A/S"]);
    expect(found("Cerius net")).toEqual(["Cerius A/S"]);
    expect(found("Cerius netselskab")).toEqual(["Cerius A/S"]);
    expect(found("Cerius Elnet A/S")).toEqual(["Cerius A/S"]);
    expect(found("Dinel elnet")).toEqual(["Dinel A/S"]);
    expect(found("Dinel net")).toEqual(["Dinel A/S"]);
    expect(found("Konstant elnet")).toEqual(["Konstant Net A/S - 151", "Konstant Net A/S - 245"]);
    expect(found("Konstant elnet 151")).toEqual(["Konstant Net A/S - 151"]);
    expect(found("Nord Energi elnet")).toEqual(["Nord Energi Net A/S"]);
    expect(found("RAH elnet")).toEqual(["RAH Net A/S"]);
    expect(found("NOE elnet")).toEqual(["NOE Net A/S"]);
    expect(found("Zeanet elnet")).toEqual(["Zeanet A/S"]);
    expect(found("Elinord elnet")).toEqual(["Elinord A/S"]);
    expect(found("Elektrus elnet")).toEqual(["Elektrus A/S"]);
    expect(found("Ravdex elnet")).toEqual(["Ravdex A/S"]);
    expect(found("Veksel elnet")).toEqual(["Veksel A/S"]);
    expect(found("Radius netselskab")).toEqual(["Radius Elnet A/S"]);
    expect(found("Vores netselskab")).toEqual(["Vores Elnet A/S"]);
    expect(found("TREFOR netselskab")).toEqual(["TREFOR El-net A/S", "TREFOR El-net Øst A/S"]);
    expect(found("Netselskabet Cerius")).toEqual(["Cerius A/S"]);
  });

  it("strict matches stay untouched so narrower queries never widen", () => {
    expect(found("Forsyning elnet")).toEqual(["Forsyning Elnet A/S"]);
    expect(found("Elnet Midt")).toEqual(["Elnet Midt A/S"]);
    expect(found("Midt elnet")).toEqual(["Elnet Midt A/S"]);
    expect(found("Nord net")).toEqual(["Nord Energi Net A/S"]);
    expect(found("netselskab")).toEqual(["Netselskabet Elværk A/S"]);
    expect(found("elnet")).not.toContain("N1 A/S - 131");
    expect(found("net")).not.toContain("Cerius A/S");
  });

  it("suppliers, towns, postcodes and short fragments with generic words still match nothing", () => {
    for (const q of [
      "Norlys elnet",
      "Norlys net",
      "Norlys netselskab",
      "Andel elnet",
      "Andel Energi elnet",
      "EWII elnet",
      "OK elnet",
      "Ørsted elnet",
      "NRGi elnet",
      "Aarhus elnet",
      "København elnet",
      "København netselskab",
      "8000 elnet",
      "16 elnet",
      "z elnet",
      "x netselskab",
      "Mit netselskab",
      "Dit netselskab",
    ]) {
      expect(found(q), q).toEqual([]);
    }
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
  it("reads a DK-prefixed postal line without choosing a grid company", () => {
    for (const q of ["DK-8000 Aarhus C", "Vestergade 12, DK-8000 Aarhus C", "dk-8000 Aarhus C", "DK 8000 Aarhus C"]) {
      expect(addressTown(q), q).toBe("Aarhus C");
      expect(places(q), q).toEqual(["Aarhus"]);
      expect(searchCompanies(q, all), q).toEqual([]);
    }
    expect(places("Nørrebrogade 1, DK-2200 København N")).toEqual(["København"]);
    for (const q of ["DK-8000", "DE-8000 Aarhus C", "XDK-8000 Aarhus C", "DK-18000 Aarhus C"]) {
      expect(addressTown(q), q).toBeNull();
      expect(places(q), q).toEqual([]);
    }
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
