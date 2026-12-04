import { describe, expect, it } from "vitest";
import { diffTariffs, spotAgeGap, SPOT_MAX_AGE_DAYS, summary } from "../../scripts/data-changes.mjs";

const r = (validFrom: string, validTo: string | null, p: number, code = "C") => ({ code, validFrom, validTo, prices: [p, ...Array(23).fill(null)] });
const t = (asOf: string, rows: ReturnType<typeof r>[], energinet: ReturnType<typeof r>[] = []) => ({ asOf, tariffs: { "791": { rows } }, energinet: { "40000": energinet } });

describe("diffTariffs", () => {
  it("reports nothing when only the asOf date moves and the same row stays in force", () => {
    expect(diffTariffs(t("2026-11-18", [r("2026-10-01", "2027-01-01", 1)]), t("2026-11-25", [r("2026-10-01", "2027-01-01", 1)]))).toEqual([]);
  });
  it("reports new rows, price changes and validity changes", () => {
    const old = t("2026-11-18", [r("2026-10-01", "2027-01-01", 1), r("2027-01-01", "2027-04-01", 2)]);
    const neu = t("2026-11-25", [r("2026-10-01", "2027-02-01", 1), r("2027-01-01", "2027-04-01", 3), r("2027-04-01", null, 4)]);
    const kinds = diffTariffs(old, neu).map((c) => c.kind).sort();
    expect(kinds).toEqual(["new", "prices", "validity"]);
    expect(summary(diffTariffs(old, neu))).toContain("| net 791 | C | 2027-04-01 | new row");
  });
  it("31 December -> 1 January with identical source rows: the newly effective row triggers a refresh", () => {
    const rows = [r("2026-10-01", "2027-01-01", 1), r("2027-01-01", "2027-04-01", 2)];
    const en = [r("2026-01-01", "2027-01-01", 0.043, "40000"), r("2027-01-01", null, 0.05, "40000")];
    const changes = diffTariffs(t("2026-12-31", rows, en), t("2027-01-01", rows, en));
    expect(changes.map((c) => [c.owner, c.kind, c.validFrom])).toEqual([
      ["net 791", "effective", "2027-01-01"],
      ["Energinet 40000", "effective", "2027-01-01"],
    ]);
    expect(summary(changes)).toContain("row in force changed: from 2026-10-01 to 2027-01-01 → from 2027-01-01 to 2027-04-01");
  });
  it("a row that expires with nothing after it is reported as no tariff in force", () => {
    const rows = [r("2026-11-16", "2026-11-21", 1)];
    const changes = diffTariffs(t("2026-11-18", rows), t("2026-11-25", rows));
    expect(changes.map((c) => c.kind)).toEqual(["effective"]);
    expect(summary(changes)).toContain("→ none");
  });
  it("the same period under two codes does not flap", () => {
    const old = t("2026-11-18", [r("2026-10-01", "2027-01-01", 1, "A"), r("2026-10-01", "2027-01-01", 1, "B")]);
    const neu = t("2026-11-25", [r("2026-10-01", "2027-01-01", 1, "B"), r("2026-10-01", "2027-01-01", 1, "A")]);
    expect(diffTariffs(old, neu)).toEqual([]);
  });
  it("two rows start on the same date: the shorter one expires while the other stays in force, source rows unchanged", () => {
    // Same ValidFrom, different ValidTo and prices. Neither row is edited and the start date of the row in force does
    // not move, but the price that applies does, so the site must be rebuilt.
    const rows = [r("2026-10-01", "2026-11-20", 1), r("2026-10-01", "2027-01-01", 2)];
    const changes = diffTariffs(t("2026-11-18", rows), t("2026-11-25", rows));
    expect(changes.map((c) => [c.kind, c.validFrom])).toEqual([["effective", "2026-10-01"]]);
    expect(summary(changes)).toContain("from 2026-10-01 to 2026-11-20 → from 2026-10-01 to 2027-01-01");
  });
  it("the same period under two codes with equal prices does not flap, whatever order they are published in", () => {
    const a = r("2026-10-01", "2027-01-01", 1, "A");
    const b = { ...r("2026-10-01", "2027-01-01", 1, "B"), prices: [1, 1, ...Array(22).fill(null)] }; // same hourly prices, written out
    expect(diffTariffs(t("2026-11-18", [a, b]), t("2026-11-25", [b, a]))).toEqual([]);
  });
});

describe("spotAgeGap (the spot snapshot is refreshed even when no tariff changed)", () => {
  it("is null while the committed snapshot is at most SPOT_MAX_AGE_DAYS older", () => {
    expect(SPOT_MAX_AGE_DAYS).toBe(28);
    expect(spotAgeGap("2026-11-17", "2026-11-24")).toBeNull();
    expect(spotAgeGap("2026-11-17", "2026-12-15")).toBeNull(); // exactly 28 days
  });
  it("returns the gap in days once it is older", () => {
    expect(spotAgeGap("2026-11-17", "2026-12-22")).toBe(35);
  });
});
