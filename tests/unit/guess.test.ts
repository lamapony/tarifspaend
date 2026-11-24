import { describe, expect, it } from "vitest";
import { data } from "@/lib/data";
import { GUESS_SCRIPT, guessCompanies, typedFromPath } from "@/lib/guess";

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
    expect(slugs("n1-")).toEqual(["n1-016", "n1-131", "n1-344"]);
  });
  it("too short, too far, or more than three ties: no guess", () => {
    expect(slugs("n1")).toEqual([]);
    expect(slugs("findesikke")).toEqual([]);
    expect(slugs("")).toEqual([]);
    const many = ["a", "b", "c", "d"].map((x, i) => ({ slug: `abc-${x}`, number: String(i) }));
    expect(guessCompanies("abc", many)).toEqual([]);
  });
});

describe("GUESS_SCRIPT (the 404's inline script) makes the same guess as guessCompanies", () => {
  type El = { hidden: boolean; attrs: Record<string, string>; getAttribute: (k: string) => string | null };
  const el = (attrs: Record<string, string> = {}): El => ({ hidden: true, attrs, getAttribute: (k) => attrs[k] ?? null });
  const companies = [...data.companies].sort((a, b) => a.name.localeCompare(b.name, "da"));
  const run = (pathname: string) => {
    const links = companies.map((c) => el({ "data-guess-slug": c.slug, "data-guess-number": c.number }));
    const row = { ...el(), querySelectorAll: () => links };
    const document = { querySelector: (q: string) => (q === "[data-guess-row]" ? row : null) };
    new Function("document", "location", GUESS_SCRIPT)(document, { pathname });
    const shown = companies.filter((_, i) => !links[i].hidden).map((c) => c.slug);
    return { rowShown: !row.hidden, shown };
  };
  const expected = (pathname: string) => guessCompanies(typedFromPath(pathname), companies).map((c) => c.slug);

  // Every slug, its prefixes, every one-letter deletion and replacement, its first word, its number, and some odd input.
  const inputs = new Set<string>(["", "a", "ab", "abc", "findesikke", "%E6", "%zz", "Radius%20Elnet", "l%C3%A6s%C3%B8", "TREFOR", "trefor_el", "n1-", "n1"]);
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
        expect(got.rowShown, pathname).toBe(want.length > 0);
      }
      if (expected(`/netselskab/${typed}`).length > 0) guessed++;
    }
    // The set is not trivially empty on either side.
    expect(guessed).toBeGreaterThan(100);
    expect(guessed).toBeLessThan(inputs.size);
  });

  it("the trefor case shows both TREFOR pages, a far miss shows nothing", () => {
    expect(run("/netselskab/trefor").shown.filter((s) => s.startsWith("trefor")).length).toBe(2);
    expect(run("/netselskab/xyzxyzxyz")).toEqual({ rowShown: false, shown: [] });
  });

  it("typedFromPath takes the last segment, decoded, and keeps a malformed escape as typed", () => {
    expect(typedFromPath("/netselskab/radius-elnt/")).toBe("radius-elnt");
    expect(typedFromPath("/netselskab/l%C3%A6s%C3%B8")).toBe("læsø");
    expect(typedFromPath("/netselskab/%zz")).toBe("%zz");
  });
});
