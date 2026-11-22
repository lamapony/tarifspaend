import { describe, expect, it } from "vitest";
import { guessCompanies } from "@/lib/guess";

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
