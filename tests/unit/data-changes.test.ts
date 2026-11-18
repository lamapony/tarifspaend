import { describe, expect, it } from "vitest";
import { diffTariffs, summary } from "../../scripts/data-changes.mjs";

const r = (validFrom: string, validTo: string | null, p: number) => ({ code: "C", validFrom, validTo, prices: [p, ...Array(23).fill(null)] });
const t = (asOf: string, rows: ReturnType<typeof r>[]) => ({ asOf, tariffs: { "791": { rows } }, energinet: { "40000": [] } });

describe("diffTariffs", () => {
  it("reports nothing when only the asOf date moves", () => {
    expect(diffTariffs(t("2026-11-18", [r("2026-10-01", "2027-01-01", 1)]), t("2026-11-25", [r("2026-10-01", "2027-01-01", 1)]))).toEqual([]);
  });
  it("reports new rows, price changes and validity changes", () => {
    const old = t("2026-11-18", [r("2026-10-01", "2027-01-01", 1), r("2027-01-01", "2027-04-01", 2)]);
    const neu = t("2026-11-25", [r("2026-10-01", "2027-02-01", 1), r("2027-01-01", "2027-04-01", 3), r("2027-04-01", null, 4)]);
    const kinds = diffTariffs(old, neu).map((c) => c.kind).sort();
    expect(kinds).toEqual(["new", "prices", "validity"]);
    expect(summary(diffTariffs(old, neu))).toContain("| net 791 | C | 2027-04-01 | new row");
  });
});
