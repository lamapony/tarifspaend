import { describe, expect, it } from "vitest";
import { gapCaption, gapTitle, ZERO_CAPTION, ZERO_TITLE } from "@/components/AnswerFigures";
import { hourComponents } from "@/lib/cost";

const c = { transmission: 0.043, system: 0.072, elafgift: 0.008 };
const profile = (grid: (h: number) => number) => Array.from({ length: 24 }, (_, h) => hourComponents(h === 18 ? 2000 : 400, grid(h), c));

describe("the answer's title and caption", () => {
  it("states the gap and the nettarif share on a published tariff", () => {
    const p = profile((h) => (h === 18 ? 0.9 : 0.1));
    expect(gapTitle(p)).toContain("mere end kl.");
    expect(gapCaption(p)).toMatch(/står nettariffen, netselskabets egen pris, for \d+\s%\saf forskellen/u);
  });
  it("keeps the flat-tariff conclusion for a flat non-zero nettarif", () => {
    expect(gapCaption(profile(() => 0.4))).toBe("Nettariffen er den samme i de to timer, så hele forskellen er spotgennemsnittet.");
  });
  it("draws no gap or share conclusion over a row published as 0 in every hour, and says the figures lack the nettarif", () => {
    const p = profile(() => 0);
    expect(gapTitle(p)).toBe(ZERO_TITLE);
    expect(gapCaption(p)).toBe(ZERO_CAPTION);
    expect(`${gapTitle(p)} ${gapCaption(p)}`).not.toMatch(/mere end|samme i de to timer|spotgennemsnittet/);
  });
});
