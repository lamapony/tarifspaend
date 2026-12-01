import { describe, expect, it } from "vitest";
import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import { diffTariffs, kommuneSummary, spotAgeGap, SPOT_MAX_AGE_DAYS, summary } from "../../scripts/data-changes.mjs";

const r = (validFrom: string, validTo: string | null, p: number, code = "C") => ({ code, validFrom, validTo, prices: [p, ...Array(23).fill(null)] });
const t = (asOf: string, rows: ReturnType<typeof r>[], energinet: ReturnType<typeof r>[] = []) => ({ asOf, tariffs: { "791": { rows } }, energinet: { "40000": energinet } });

describe("kommune snapshot refresh", () => {
  const k = (companies = [{ number: "791", mps: 100 }, { number: "740", mps: 1 }], name = "København") => ({ name, companies });
  const snapshot = (kommuner: Record<string, ReturnType<typeof k>> = { "101": k() }, month = "2026-11") => ({ month, kommuner });

  it("ignores company order, object order and fetch notes", () => {
    const before = snapshot({ "101": k(), "147": k([], "Frederiksberg") });
    const after = { ...snapshot({ "147": k([], "Frederiksberg"), "101": k([...k().companies].reverse()) }), note: "new fetch" };
    expect(kommuneSummary(before, after)).toBeNull();
  });

  it("refreshes the source month even when the counts are unchanged", () => {
    expect(kommuneSummary(snapshot(), snapshot(undefined, "2026-12"))).toContain("2026-11 -> 2026-12");
  });

  it.each([
    ["revised count", k([{ number: "791", mps: 99 }, { number: "740", mps: 1 }])],
    ["removed company", k([{ number: "791", mps: 100 }])],
    ["added company", k([...k().companies, { number: "016", mps: 1 }])],
    ["renamed kommune", k(undefined, "Updated name")],
  ])("detects a %s in the same source month", (_, kommune) => {
    expect(kommuneSummary(snapshot(), snapshot({ "101": kommune }))).toContain("101: changed");
  });

  it("reports added and removed kommuner", () => {
    expect(kommuneSummary(snapshot(), snapshot({ "147": k() }))).toContain("101: removed, 147: added");
  });

  it("CLI returns changed for a kommune-only revision and unchanged for identical data", () => {
    const root = path.resolve(__dirname, "../..");
    mkdirSync(path.join(root, ".orchestra"), { recursive: true });
    const dir = mkdtempSync(path.join(root, ".orchestra", "kommune-diff-"));
    const save = (name: string, value: unknown) => writeFileSync(path.join(dir, name), JSON.stringify(value));
    const rows = [r("2026-10-01", "2027-01-01", 1)];
    const args = [path.join(root, "scripts/data-changes.mjs"), path.join(dir, "old.json"), path.join(dir, "tariffs.json"),
      "--old-spot", path.join(dir, "spot.old.json"), "--old-kommuner", path.join(dir, "kommuner.old.json")];
    try {
      save("old.json", t("2026-11-18", rows));
      save("tariffs.json", t("2026-11-19", rows));
      save("spot.old.json", { to: "2026-11-17" });
      save("spot.json", { to: "2026-11-18" });
      save("kommuner.old.json", snapshot());
      save("kommuner.json", snapshot({ "101": k([{ number: "791", mps: 100 }]) }));
      const changed = spawnSync(process.execPath, args, { encoding: "utf8" });
      expect(changed.status, changed.stderr).toBe(0);
      expect(changed.stdout).toContain("101: changed");
      expect(changed.stdout).not.toContain("| net 791 |");
      save("kommuner.json", snapshot());
      const unchanged = spawnSync(process.execPath, args, { encoding: "utf8" });
      expect(unchanged.status, unchanged.stderr).toBe(3);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
});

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
