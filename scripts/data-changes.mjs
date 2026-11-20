#!/usr/bin/env node
// Compares a freshly fetched data/tariffs.json with the committed one and prints a Markdown summary of tariff changes:
// new, removed or re-priced rows, and changed validity dates, for rows that are current or upcoming on the new asOf;
// plus a change of the row in force, each snapshot judged on its own asOf (a published 1 January row that takes
// effect without any source edit still needs a refresh, or the site keeps marking the old tariff as current).
// Exit code 0 = something changed (summary on stdout), 3 = nothing changed. Used by .github/workflows/data-refresh.yml.
// Usage: node scripts/data-changes.mjs <old-tariffs.json> [<new-tariffs.json>]
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { covers, currentRow, hourlyPrices } from "../src/lib/tariff-core.mjs";

const live = (r, asOf) => r.validTo === null || r.validTo > asOf;
const key = (r) => `${r.code}|${r.validFrom}`;
// Which tariff is in force: the period (ValidFrom, ValidTo) and its 24 normalised hourly prices, whatever code it is
// published under (some companies publish one row under 2 codes, so code-only differences are ignored). Two rows can
// start on the same date with different prices or end dates; when one expires and the other stays in force, the start
// date alone would not change, so the whole period and price list is compared. All rows covering asOf that share the
// winning ValidFrom are included, sorted, so the order rows are published in cannot make the signature flap.
export function inForce(rows, asOf) {
  const cur = currentRow(rows, asOf);
  if (!cur) return "none";
  const sigs = rows
    .filter((r) => r.validFrom === cur.validFrom && covers(r, asOf))
    .map((r) => `${r.validFrom}|${r.validTo ?? "open"}|${JSON.stringify(hourlyPrices(r.prices))}`);
  return [...new Set(sigs)].sort().join(" + ");
}

/** Pure diff. Returns [{ owner, code, validFrom, kind, before?, after? }]. */
export function diffTariffs(oldT, newT) {
  const asOf = newT.asOf;
  const groups = (t) => ({
    ...Object.fromEntries(Object.entries(t.tariffs).map(([n, v]) => [`net ${n}`, v.rows])),
    ...Object.fromEntries(Object.entries(t.energinet).map(([c, rows]) => [`Energinet ${c}`, rows])),
  });
  const before = groups(oldT);
  const after = groups(newT);
  const changes = [];
  for (const owner of new Set([...Object.keys(before), ...Object.keys(after)])) {
    const o = new Map((before[owner] ?? []).filter((r) => live(r, asOf)).map((r) => [key(r), r]));
    const n = new Map((after[owner] ?? []).filter((r) => live(r, asOf)).map((r) => [key(r), r]));
    for (const [k, r] of n) {
      const prev = o.get(k);
      if (!prev) changes.push({ owner, code: r.code, validFrom: r.validFrom, kind: "new", after: r });
      else if (prev.validTo !== r.validTo) changes.push({ owner, code: r.code, validFrom: r.validFrom, kind: "validity", before: prev, after: r });
      else if (JSON.stringify(prev.prices) !== JSON.stringify(r.prices)) changes.push({ owner, code: r.code, validFrom: r.validFrom, kind: "prices", before: prev, after: r });
    }
    for (const [k, r] of o) if (!n.has(k)) changes.push({ owner, code: r.code, validFrom: r.validFrom, kind: "removed", before: r });
    const curOld = currentRow(before[owner] ?? [], oldT.asOf);
    const curNew = currentRow(after[owner] ?? [], newT.asOf);
    // An edit of the row in force is already reported above as "prices" / "validity"; do not report it twice.
    const edited = curNew && changes.some((c) => c.owner === owner && c.code === curNew.code && c.validFrom === curNew.validFrom);
    if (!edited && inForce(before[owner] ?? [], oldT.asOf) !== inForce(after[owner] ?? [], newT.asOf)) {
      const ref = curNew ?? curOld;
      changes.push({ owner, code: ref.code, validFrom: curNew?.validFrom ?? null, kind: "effective", before: curOld, after: curNew });
    }
  }
  return changes;
}

const period = (r) => (r ? `from ${r.validFrom} to ${r.validTo ?? "open"}` : "none");

export function summary(changes) {
  const lines = ["| Owner | Code | Valid from | Change |", "|---|---|---|---|"];
  for (const c of changes) {
    const what =
      c.kind === "effective" ? `row in force changed: ${period(c.before)} → ${period(c.after)}`
      : c.kind === "new" ? `new row, valid to ${c.after.validTo ?? "open"}, Price1 ${c.after.prices[0]}`
      : c.kind === "removed" ? "row no longer published"
      : c.kind === "validity" ? `ValidTo ${c.before.validTo ?? "open"} → ${c.after.validTo ?? "open"}`
      : `prices changed (18:00 ${c.before.prices[18] ?? c.before.prices[0]} → ${c.after.prices[18] ?? c.after.prices[0]})`;
    lines.push(`| ${c.owner} | ${c.code} | ${c.validFrom ?? "–"} | ${what} |`);
  }
  return lines.join("\n");
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const [oldPath, newPath = "data/tariffs.json"] = process.argv.slice(2);
  const changes = diffTariffs(JSON.parse(await readFile(oldPath, "utf8")), JSON.parse(await readFile(newPath, "utf8")));
  if (!changes.length) {
    console.error("No tariff or validity date changed.");
    process.exit(3);
  }
  console.log(summary(changes));
}
