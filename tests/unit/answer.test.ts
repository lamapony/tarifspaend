import { describe, expect, it } from "vitest";
import { gapCaption, gapTitle, shareText, ZERO_CAPTION, ZERO_TITLE } from "@/components/AnswerFigures";
import { fixed } from "@/lib/format";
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

describe("the message Del linket sends with a named company", () => {
  it("states the two answer figures as the panel prints them, and the season the link carries", () => {
    const p = profile((h) => (h === 18 ? 0.9 : 0.1));
    expect(shareText("Cerius A/S", p)).toBe(
      `Hos Cerius A/S koster en kWh ${fixed(p[18].total!)} kr. kl. 18–19 og ${fixed(p[2].total!)} kr. kl. 02–03, hele prisen inkl. moms.`,
    );
    expect(shareText("Cerius A/S", p, "sommertariffen")).toMatch(/^Hos Cerius A\/S med sommertariffen koster en kWh /u);
  });
  it("sends no message over a row published as 0 in every hour, nor over a missing hour", () => {
    expect(shareText("Kimbrer Elnet A/S", profile(() => 0))).toBeNull();
    const p = profile(() => 0.4);
    p[2] = { ...p[2], total: null };
    expect(shareText("Cerius A/S", p)).toBeNull();
  });
});
