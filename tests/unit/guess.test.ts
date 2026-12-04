import { describe, expect, it } from "vitest";
import { data } from "@/lib/data";
import { GUESS_SCRIPT, KOMMUNE_PATH, LIST_PATH, boxGuesses, guessCompanies, guessKommuner, kommuneKey, kommuneKeys, oneOff, placeGuesses, typedFromPath } from "@/lib/guess";
import { kommuneSlug } from "@/lib/meters";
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
  const kommuner = [...data.kommuner.list]
    .sort((a, b) => a.name.localeCompare(b.name, "da"))
    .map((k) => ({ slug: kommuneSlug(k.name), name: k.name, keys: kommuneKeys(k.name) }));
  const runAll = (pathname: string) => {
    const links = companies.map((c) => el({ "data-guess-slug": c.slug, "data-guess-number": c.number }));
    const kommuneLinks = kommuner.map((k) => el({ "data-guess-kommune": k.keys.join(" ") }));
    const listLink = el();
    const row = {
      ...el(),
      querySelectorAll: (q: string) => (q === "[data-guess-kommune]" ? kommuneLinks : links),
      querySelector: (q: string) => (q === "[data-guess-list]" ? listLink : null),
    };
    const document = { querySelector: (q: string) => (q === "[data-guess-row]" ? row : null) };
    new Function("document", "location", GUESS_SCRIPT)(document, { pathname });
    const shown = companies.filter((_, i) => !links[i].hidden).map((c) => c.slug);
    const kommunerShown = kommuner.filter((_, i) => !kommuneLinks[i].hidden).map((k) => k.slug);
    return { rowShown: !row.hidden, shown, list: !listLink.hidden, kommuner: kommunerShown };
  };
  const run = (pathname: string) => {
    const { kommuner: k, ...rest } = runAll(pathname);
    expect(k, pathname).toEqual([]);
    return rest;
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

// Funnel 2026-11-27 (c): a kommune page address as people write it ("/kommune/kobenhavn", "/kommune/københavn",
// "/kommune/Aarhus", "/kommune/aarhus-kommune") landed on the 404 with no guess or a wrong company ("Mente du NOE Net" for
// Høje-Taastrup). Under the kommune folder the 404 offers the kommune page and never a company.
describe("guessKommuner (404 under /kommune/)", () => {
  const kommuner = [...data.kommuner.list]
    .sort((a, b) => a.name.localeCompare(b.name, "da"))
    .map((k) => ({ slug: kommuneSlug(k.name), name: k.name, keys: kommuneKeys(k.name) }));
  const names = (q: string) => guessKommuner(q, kommuner).map((k) => k.name);
  const plain = (name: string) => name.toLowerCase().replace(/æ/g, "a").replace(/ø/g, "o").replace(/å/g, "a").replace(/[^a-z0-9]+/g, "-");

  it("no two kommuner share a key", () => {
    const all = kommuner.flatMap((k) => k.keys);
    expect(new Set(all).size).toBe(all.length);
    expect(kommuner.length).toBe(98);
  });
  it("every kommune's page slug, its name, its o/a spelling and '<navn>-kommune' guess that kommune alone", () => {
    for (const k of kommuner) {
      for (const typed of [k.slug, k.name, k.name.toUpperCase(), plain(k.name), `${k.slug}-kommune`, `${plain(k.name)}-kommune`]) {
        expect(names(typed), typed).toEqual([k.name]);
      }
    }
  });
  it("the usual misses name their kommune", () => {
    expect(names("kobenhavn")).toEqual(["København"]);
    expect(names("københavn")).toEqual(["København"]);
    expect(names("Københavns Kommune")).toEqual(["København"]);
    expect(names("koebenhavns-kommune")).toEqual(["København"]);
    expect(names("kobnhavn")).toEqual(["København"]);
    expect(names("hoje-taastrup")).toEqual(["Høje-Taastrup"]);
    expect(names("aarhus-kommune")).toEqual(["Aarhus"]);
    expect(names("Bornholms Regionskommune")).toEqual(["Bornholm"]);
    expect(names("aero")).toEqual(["Ærø"]);
    expect(names("lyngby")).toEqual(["Lyngby-Taarbæk"]);
    expect(names("ringkobing")).toEqual(["Ringkøbing-Skjern"]);
    expect(names("frederiksberg-kommune")).toEqual(["Frederiksberg"]);
    // Equally close kommuner are all offered.
    expect(names("vejlen")).toEqual(["Vejen", "Vejle"]);
  });
  it("a replaced letter, a town that is no kommune, or a company is no guess", () => {
    // Hørning is a town in Skanderborg, one replaced letter from Herning.
    for (const q of ["horning", "hinnerup", "hellerup", "kastrup", "kommune", "frederiks", "radius-elnet", "n1", "kb", ""]) {
      expect(names(q), q).toEqual([]);
    }
  });
  it("oneOff: one dropped, added or swapped letter, never a replaced one", () => {
    expect(oneOff("vejle", "vejlen")).toBe(true);
    expect(oneOff("kobnhavn", "kobenhavn")).toBe(true);
    expect(oneOff("kobenhanv", "kobenhavn")).toBe(true);
    expect(oneOff("horning", "herning")).toBe(false);
    expect(oneOff("abc", "abc")).toBe(false);
    expect(oneOff("abc", "abcde")).toBe(false);
  });
  it("kommuneKey drops a trailing kommune word and reads the Danish letters both ways", () => {
    expect(kommuneKey("Høje-Taastrup Kommune")).toBe(kommuneKey("hoje-taastrup"));
    expect(kommuneKey("Ærø")).toBe(kommuneKey("aero"));
    expect(kommuneKey("Bornholms Regionskommune")).toBe("bornholms");
  });
});

describe("GUESS_SCRIPT under /kommune/ makes the same guess as guessKommuner", () => {
  type El = { hidden: boolean; attrs: Record<string, string>; getAttribute: (k: string) => string | null };
  const el = (attrs: Record<string, string> = {}): El => ({ hidden: true, attrs, getAttribute: (k) => attrs[k] ?? null });
  const companies = [...data.companies].sort((a, b) => a.name.localeCompare(b.name, "da"));
  const kommuner = [...data.kommuner.list]
    .sort((a, b) => a.name.localeCompare(b.name, "da"))
    .map((k) => ({ slug: kommuneSlug(k.name), name: k.name, keys: kommuneKeys(k.name) }));
  const run = (pathname: string) => {
    const links = companies.map((c) => el({ "data-guess-slug": c.slug, "data-guess-number": c.number }));
    const kommuneLinks = kommuner.map((k) => el({ "data-guess-kommune": k.keys.join(" ") }));
    const listLink = el();
    const row = {
      ...el(),
      querySelectorAll: (q: string) => (q === "[data-guess-kommune]" ? kommuneLinks : links),
      querySelector: (q: string) => (q === "[data-guess-list]" ? listLink : null),
    };
    const document = { querySelector: (q: string) => (q === "[data-guess-row]" ? row : null) };
    new Function("document", "location", GUESS_SCRIPT)(document, { pathname });
    return {
      rowShown: !row.hidden,
      companies: companies.filter((_, i) => !links[i].hidden).map((c) => c.slug),
      kommuner: kommuner.filter((_, i) => !kommuneLinks[i].hidden).map((k) => k.slug),
    };
  };
  // What GuessCompany decides after mount under the folder: kommune guesses, never a company.
  const expected = (pathname: string) =>
    KOMMUNE_PATH.test(pathname) ? guessKommuner(typedFromPath(pathname), kommuner).map((k) => k.slug) : null;

  const inputs = new Set<string>(["", "a", "ab", "abc", "x", "kbh", "radius-elnet", "n1", "trefor", "%zz", "K%C3%B8benhavn", "K%C3%B8benhavns%20Kommune", "%C3%A6r%C3%B8", "hinnerup", "horning", "vejlen"]);
  for (const k of kommuner) {
    const plain = k.name.toLowerCase().replace(/æ/g, "a").replace(/ø/g, "o").replace(/å/g, "a").replace(/[^a-z0-9]+/g, "-");
    for (const w of [k.slug, plain, encodeURIComponent(k.name), `${k.slug}-kommune`, k.name.toUpperCase().replace(/ /g, "-")]) inputs.add(w);
    for (let i = 0; i < k.slug.length; i++) {
      inputs.add(k.slug.slice(0, i) + k.slug.slice(i + 1));
      inputs.add(k.slug.slice(0, i) + "x" + k.slug.slice(i + 1));
      if (i < k.slug.length - 1) inputs.add(k.slug.slice(0, i) + k.slug[i + 1] + k.slug[i] + k.slug.slice(i + 2));
    }
  }
  it(`agrees on ${inputs.size} addresses under /kommune/, with and without a trailing slash`, () => {
    let guessed = 0;
    for (const typed of inputs) {
      for (const pathname of [`/kommune/${typed}`, `/kommune/${typed}/`, `/kommuner/${typed}`]) {
        const want = expected(pathname) ?? [];
        const got = run(pathname);
        expect(got.kommuner, pathname).toEqual(want);
        expect(got.companies, pathname).toEqual([]);
        expect(got.rowShown, pathname).toBe(want.length > 0);
      }
      if ((expected(`/kommune/${typed}`) ?? []).length > 0) guessed++;
    }
    expect(guessed).toBeGreaterThan(500);
    expect(guessed).toBeLessThan(inputs.size);
  });

  it("the kommune folder itself and deeper paths are not kommune addresses", () => {
    for (const pathname of ["/kommune", "/kommune/", "/kommuner", "/kommune/aarhus/x", "/x/kommune/aarhus", "/kommunen/aarhus"]) {
      expect(KOMMUNE_PATH.test(pathname), pathname).toBe(false);
      expect(run(pathname).kommuner, pathname).toEqual([]);
    }
    expect(run("/kommune/kobenhavn")).toEqual({ rowShown: true, companies: [], kommuner: ["koebenhavn"] });
    // The fault: Høje-Taastrup's plain spelling guessed NOE Net.
    expect(guessCompanies("hoje-taastrup", companies).map((c) => c.slug)).toEqual(["noe-net"]);
    expect(run("/kommune/hoje-taastrup")).toEqual({ rowShown: true, companies: [], kommuner: ["hoeje-taastrup"] });
  });
});
