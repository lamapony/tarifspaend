import { describe, expect, it } from "vitest";
import { data } from "@/lib/data";
import { GUESS_SCRIPT, LIST_PATH, boxGuesses, guessCompanies, placeGuesses, typedFromPath } from "@/lib/guess";
import { matchesPlace } from "@/lib/search";

// Pinned slugs and numbers from the November 2026 data (a subset is enough for the rules).
const list = [
  { slug: "radius-elnet", number: "791" },
  { slug: "trefor-el-net", number: "244" },
  { slug: "trefor-el-net-oest", number: "911" },
  { slug: "n1-016", number: "016" },
  { slug: "n1-131", number: "131" },
  { slug: "n1-344", number: "344" },
  { slug: "konstant-net-151", number: "151" },
  { slug: "konstant-net-245", number: "245" },
  { slug: "laesoe-elnet", number: "085" },
  { slug: "cerius", number: "740" },
];
const slugs = (q: string) => guessCompanies(q, list).map((c) => c.slug);

describe("guessCompanies (404 and unknown links)", () => {
  it("a prefix, a typo or the number names the one company", () => {
    expect(slugs("radius")).toEqual(["radius-elnet"]);
    expect(slugs("radius-elnte")).toEqual(["radius-elnet"]);
    expect(slugs("791")).toEqual(["radius-elnet"]);
    expect(slugs("Radius Elnet")).toEqual(["radius-elnet"]);
    expect(slugs("ceruis")).toEqual(["cerius"]);
    // Fewer edits to "radius-elnet" than to "cerius", but the first word names Cerius.
    expect(slugs("cerius-elnet")).toEqual(["cerius"]);
  });
  it("Danish letters meet the slug spelling", () => {
    expect(slugs("læsø")).toEqual(["laesoe-elnet"]);
  });
  it("equally close companies are all offered, never one silently preferred", () => {
    expect(slugs("trefor")).toEqual(["trefor-el-net", "trefor-el-net-oest"]);
    expect(slugs("konstant")).toEqual(["konstant-net-151", "konstant-net-245"]);
    expect(slugs("n1")).toEqual(["n1-016", "n1-131", "n1-344"]);
    expect(slugs("n1-")).toEqual(["n1-016", "n1-131", "n1-344"]);
    expect(slugs("n1-elnet")).toEqual(["n1-016", "n1-131", "n1-344"]);
    expect(slugs("n1-net")).toEqual(["n1-016", "n1-131", "n1-344"]);
    expect(slugs("n1-el-net")).toEqual(["n1-016", "n1-131", "n1-344"]);
    expect(slugs("n1-as")).toEqual(["n1-016", "n1-131", "n1-344"]);
  });
  it("a 1-edit N1 slug typo still prefers its single company over the other N1 entries", () => {
    expect(slugs("n1-16")).toEqual(["n1-016"]);
    expect(slugs("n1-132")).toEqual(["n1-131"]);
    expect(slugs("n1-345")).toEqual(["n1-344"]);
  });
  it("over the real companies, n1-net and n1-el-net offer N1 instead of NOE Net, L-Net or Aal El-Net", () => {
    // Before: "n1" was too short for first-word matching, so "n1-net" offered [l-net, noe-net] and "n1-el-net" offered [noe-net, aal-el-net].
    const n1 = ["n1-016", "n1-131", "n1-344"];
    for (const raw of ["n1", "N1", "n1-elnet", "n1-net", "n1-el-net", "n1-as", "n1-netselskab"]) {
      expect(guessCompanies(raw, data.companies).map((c) => c.slug), raw).toEqual(n1);
    }
  });
  it("too short, too far, or more than three ties: no guess", () => {
    // ("n1" used to stand for too-short here; it is an exact first slug word and now offers the three N1 companies.)
    for (const q of ["a", "l", "ab", "ra", "ce", "ok", "se", "16", "findesikke", ""]) {
      expect(slugs(q), q).toEqual([]);
    }
    const many = ["a", "b", "c", "d"].map((x, i) => ({ slug: `abc-${x}`, number: String(i) }));
    expect(guessCompanies("abc", many)).toEqual([]);
    const many2 = ["a", "b", "c", "d"].map((x, i) => ({ slug: `n1-${x}`, number: String(i) }));
    expect(guessCompanies("n1", many2)).toEqual([]);
  });
});

describe("boxGuesses (a search in the company box that matched nothing)", () => {
  const box = (q: string) => boxGuesses(q, list).map((c) => c.slug);
  it("a misspelt company is offered, every equally close one", () => {
    expect(box("Radus")).toEqual(["radius-elnet"]);
    expect(box("Cerus")).toEqual(["cerius"]);
    expect(box("Radus Elnet")).toEqual(["radius-elnet"]);
    expect(box("trefr")).toEqual(["trefor-el-net", "trefor-el-net-oest"]);
    expect(box("Læsø Elnett")).toEqual(["laesoe-elnet"]);
    expect(box("N1 Aarhus")).toEqual(["n1-016", "n1-131", "n1-344"]);
    expect(box("N1-elnet")).toEqual(["n1-016", "n1-131", "n1-344"]);
    expect(box("N1-net")).toEqual(["n1-016", "n1-131", "n1-344"]);
  });
  it("guesses on the first word only, so a generic second word names no company", () => {
    // The whole text is a near miss of "radius-elnet" (Aarhus Elnet is no current grid company).
    expect(slugs("Aarhus Elnet")).toEqual(["radius-elnet"]);
    expect(box("Aarhus Elnet")).toEqual([]);
  });
  it("a supplier, an address, a postcode or a short word guesses nothing", () => {
    for (const q of ["Norlys", "Andel Energi", "Ørsted", "EWII", "0000", "8000", "Vestergade 12, 8000 Aarhus C", "Strandvejen 100, 2900 Hellerup", "OK", ""]) {
      expect(box(q), q).toEqual([]);
    }
  });
  it("over the real companies, the suppliers people name guess nothing", () => {
    for (const q of ["Norlys", "Andel Energi", "Ørsted", "EWII", "Vindstød", "Modstrøm", "SEAS-NVE", "Energi Fyn", "NRGi", "Evonet"]) {
      expect(boxGuesses(q, data.companies), q).toEqual([]);
    }
  });
});

describe("placeGuesses (a misspelt town in the company box)", () => {
  const places = data.kommuner.list;
  const guess = (q: string) => placeGuesses(q, places).map((k) => k.name);
  it("a dropped, added or swapped letter offers the kommune it meant", () => {
    const cases: [string, string][] = [
      ["Fredriksberg", "Frederiksberg"],
      ["Københaven", "København"],
      ["Købehavn", "København"],
      ["Næsved", "Næstved"],
      ["Rosklide", "Roskilde"],
      ["Kolidng", "Kolding"],
      ["Svenborg", "Svendborg"],
      ["Esberg", "Esbjerg"],
      ["Hjøring", "Hjørring"],
      ["Hilerød", "Hillerød"],
      ["Odensee", "Odense"],
      ["Glostup", "Glostrup"],
      ["Hvidovere", "Hvidovre"],
      // One name word of a hyphenated kommune.
      ["Lyngbye", "Lyngby-Taarbæk"],
      // A postal district or "kommune" after the town is skipped, as for a correctly spelt town.
      ["Københaven K", "København"],
      ["Københaven kommune", "København"],
      ["Rosklide kommune", "Roskilde"],
    ];
    for (const [typed, name] of cases) {
      // The guess is only asked for when nothing matched as typed.
      expect(places.some((k) => matchesPlace(typed, k.name)), typed).toBe(false);
      expect(guess(typed), typed).toEqual([name]);
    }
  });
  it("real postal towns that are no kommune name guess nothing", () => {
    // Postal towns one or two letters from a kommune name: with a replaced letter or two edits counted, Hellerup offered
    // Ballerup, Hørning Herning, Kastrup and Tistrup Høje-Taastrup, Hornbæk Holbæk, Helsinge Helsingør, Grindsted Ringsted.
    const towns = ["Hellerup", "Hørning", "Kastrup", "Tistrup", "Hornbæk", "Helsinge", "Grindsted", "Valby", "Vanløse", "Holte", "Virum",
      "Birkerød", "Ringe", "Hobro", "Grenaa", "Ebeltoft", "Risskov", "Brabrand", "Lystrup", "Skagen", "Give", "Farum", "Haslev",
      "Tarm", "Nakskov", "Maribo", "Rønne", "Nexø", "Bogense", "Galten", "Ribe", "Korsør", "Stege", "Sæby", "Hals", "Gram", "Vojens"];
    for (const t of towns) expect(guess(t), t).toEqual([]);
  });
  it("an address, a postcode, a short word or a far miss guesses nothing", () => {
    // ("Kbh" used to stand for a short word here; it now reads as København and matches before any guess is asked for.)
    for (const q of ["Vestergade 12, 8000 Århuss C", "Strandvejen 100, 2900 Hellerup", "8000", "Ods", "Norlys", "findesikke", ""]) {
      expect(guess(q), q).toEqual([]);
    }
  });
  it("equally close kommuner are all offered", () => {
    expect(placeGuesses("Vejlen", [{ name: "Vejle" }, { name: "Vejen" }]).map((k) => k.name)).toEqual(["Vejle", "Vejen"]);
  });
});

describe("GUESS_SCRIPT (the 404's inline script) makes the same guess as guessCompanies", () => {
  type El = { hidden: boolean; attrs: Record<string, string>; getAttribute: (k: string) => string | null };
  const el = (attrs: Record<string, string> = {}): El => ({ hidden: true, attrs, getAttribute: (k) => attrs[k] ?? null });
  const companies = [...data.companies].sort((a, b) => a.name.localeCompare(b.name, "da"));
  const run = (pathname: string) => {
    const links = companies.map((c) => el({ "data-guess-slug": c.slug, "data-guess-number": c.number }));
    const listLink = el();
    const row = { ...el(), querySelectorAll: () => links, querySelector: (q: string) => (q === "[data-guess-list]" ? listLink : null) };
    const document = { querySelector: (q: string) => (q === "[data-guess-row]" ? row : null) };
    new Function("document", "location", GUESS_SCRIPT)(document, { pathname });
    const shown = companies.filter((_, i) => !links[i].hidden).map((c) => c.slug);
    return { rowShown: !row.hidden, shown, list: !listLink.hidden };
  };
  // What GuessCompany decides after mount: the folder offers the ranking and no company, anything else the company guess.
  const expected = (pathname: string) =>
    LIST_PATH.test(pathname) ? [] : guessCompanies(typedFromPath(pathname), companies).map((c) => c.slug);

  // Every slug, its prefixes, every one-letter deletion and replacement, its first word, its number, and some odd input.
  const inputs = new Set<string>([
    "", "a", "l", "ab", "ok", "ra", "16", "abc", "findesikke", "%E6", "%zz", "Radius%20Elnet", "l%C3%A6s%C3%B8",
    "TREFOR", "trefor_el", "n1-", "n1", "N1", "n1-elnet", "n1-net", "n1-el-net", "n1-as", "n1-16", "n1-132",
  ]);
  for (const c of companies) {
    inputs.add(c.slug);
    inputs.add(c.number);
    inputs.add(c.slug.split("-")[0]);
    for (let i = 1; i < c.slug.length; i++) inputs.add(c.slug.slice(0, i));
    for (let i = 0; i < c.slug.length; i++) {
      inputs.add(c.slug.slice(0, i) + c.slug.slice(i + 1));
      inputs.add(c.slug.slice(0, i) + "x" + c.slug.slice(i + 1));
    }
  }

  it(`agrees on ${inputs.size} addresses, with and without a trailing slash`, () => {
    let guessed = 0;
    for (const typed of inputs) {
      for (const pathname of [`/netselskab/${typed}`, `/netselskab/${typed}/`]) {
        const want = expected(pathname);
        const got = run(pathname);
        expect(got.shown, pathname).toEqual(want);
        // The empty input is the folder itself ("/netselskab/"): the ranking, not a company.
        expect(got.list, pathname).toBe(LIST_PATH.test(pathname));
        expect(got.rowShown, pathname).toBe(want.length > 0 || got.list);
      }
      if (expected(`/netselskab/${typed}`).length > 0) guessed++;
    }
    // The set is not trivially empty on either side.
    expect(guessed).toBeGreaterThan(100);
    expect(guessed).toBeLessThan(inputs.size);
  });

  it("the trefor and n1 cases show their companies, a far miss shows nothing", () => {
    expect(run("/netselskab/trefor").shown.filter((s) => s.startsWith("trefor")).length).toBe(2);
    for (const path of ["/netselskab/n1", "/netselskab/n1-elnet", "/netselskab/n1-net", "/netselskab/n1-el-net"]) {
      expect(run(path), path).toEqual({ rowShown: true, shown: ["n1-016", "n1-131", "n1-344"], list: false });
    }
    expect(run("/netselskab/xyzxyzxyz")).toEqual({ rowShown: false, shown: [], list: false });
  });

  it("the company folder with no company offers the ranking, not Netselskabet Elværk", () => {
    // The plain guess on the folder's own name is the company whose slug starts with it: the fault this rule fixes.
    expect(guessCompanies("netselskab", companies).map((c) => c.slug)).toEqual(["netselskabet-elvaerk"]);
    for (const pathname of ["/netselskab", "/netselskab/", "/netselskaber/", "/Netselskab", "/netselskab//"]) {
      expect(LIST_PATH.test(pathname), pathname).toBe(true);
      expect(run(pathname), pathname).toEqual({ rowShown: true, shown: [], list: true });
    }
    // A company under either folder name and a look-alike word keep the company guess.
    for (const pathname of ["/netselskab/radius", "/netselskaber/radius-elnet", "/netselskabet", "/x/netselskab"]) {
      expect(LIST_PATH.test(pathname), pathname).toBe(false);
    }
    expect(run("/netselskaber/radius-elnet")).toEqual({ rowShown: true, shown: ["radius-elnet"], list: false });
    expect(run("/netselskabet").list).toBe(false);
  });

  it("typedFromPath takes the last segment, decoded, and keeps a malformed escape as typed", () => {
    expect(typedFromPath("/netselskab/radius-elnt/")).toBe("radius-elnt");
    expect(typedFromPath("/netselskab/l%C3%A6s%C3%B8")).toBe("læsø");
    expect(typedFromPath("/netselskab/%zz")).toBe("%zz");
  });
});
