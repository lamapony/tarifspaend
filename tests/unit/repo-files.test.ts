// Review 20.11, item 1: a clean checkout must contain the data snapshot and the static assets the build, the data
// scripts and the e2e tests read. Pin them as tracked files, so a missing `git add` fails here, not on a deploy.
import { execFileSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const ROOT = path.resolve(__dirname, "../..");
const REQUIRED = [
  "data/companies.json", "data/tariffs.json", "data/spot.json", "data/kommuner.json", "data/byer.json", "data/manifest.json",
  "data/manual/c-tariff-codes.json", "data/manual/crosscheck.json",
  "public/icon.svg", "public/icon-32.png", "public/icon-64.png", "public/apple-touch-icon.png", "public/og.png", "public/_headers",
  "docs/brand/mark.svg", "src/app/fonts/IBMPlexSans-latin-var.woff2",
];

let tracked: Set<string> | null = null;
try {
  tracked = new Set(execFileSync("git", ["ls-files", "-z"], { cwd: ROOT, encoding: "utf8" }).split("\0"));
} catch {
  tracked = null; // not a git checkout (e.g. an unpacked archive): the existence check below still runs
}

describe("committed snapshot and assets", () => {
  it.each(REQUIRED)("%s exists and is tracked by git", (f) => {
    expect(existsSync(path.join(ROOT, f)), f).toBe(true);
    if (tracked) expect(tracked.has(f), `${f} is not committed`).toBe(true);
  });
  it("the generated client file is not committed (it is rebuilt from data/)", () => {
    if (tracked) expect([...tracked].some((f) => f.startsWith("public/data/"))).toBe(false);
  });
  it("the data files are real JSON with the shared asOf date", () => {
    const asOf = (f: string) => JSON.parse(readFileSync(path.join(ROOT, "data", f), "utf8")).asOf;
    expect(asOf("companies.json")).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(asOf("manifest.json")).toBe(asOf("companies.json"));
    expect(asOf("tariffs.json")).toBe(asOf("companies.json"));
  });
});
