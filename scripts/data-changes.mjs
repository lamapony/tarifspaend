#!/usr/bin/env node
// Compares a freshly fetched data/tariffs.json with the committed one and prints a Markdown summary of tariff changes:
// new, removed or re-priced rows, and changed validity dates, for rows that are current or upcoming on the new asOf.
// Exit code 0 = something changed (summary on stdout), 3 = nothing changed. Used by .github/workflows/data-refresh.yml.
// Usage: node scripts/data-changes.mjs <old-tariffs.json> [<new-tariffs.json>]
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";

const live = (r, asOf) => r.validTo === null || r.validTo > asOf;
const key = (r) => `${r.code}|${r.validFrom}`;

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
  }
  return changes;
}

export function summary(changes) {
  const lines = ["| Owner | Code | Valid from | Change |", "|---|---|---|---|"];
  for (const c of changes) {
    const what =
      c.kind === "new" ? `new row, valid to ${c.after.validTo ?? "open"}, Price1 ${c.after.prices[0]}`
      : c.kind === "removed" ? "row no longer published"
      : c.kind === "validity" ? `ValidTo ${c.before.validTo ?? "open"} → ${c.after.validTo ?? "open"}`
      : `prices changed (18:00 ${c.before.prices[18] ?? c.before.prices[0]} → ${c.after.prices[18] ?? c.after.prices[0]})`;
    lines.push(`| ${c.owner} | ${c.code} | ${c.validFrom} | ${what} |`);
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
