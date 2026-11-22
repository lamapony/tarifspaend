/** Edit distance (insert, delete, replace), for matching a mistyped company address against the real ones. */
function distance(a: string, b: string): number {
  const row = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    let prev = row[0];
    row[0] = i;
    for (let j = 1; j <= b.length; j++) {
      const cur = row[j];
      row[j] = Math.min(row[j] + 1, row[j - 1] + 1, prev + (a[i - 1] === b[j - 1] ? 0 : 1));
      prev = cur;
    }
  }
  return row[b.length];
}

export const MAX_GUESSES = 3;

/**
 * The company pages a mistyped address or link most likely meant (the 404, an unknown `#selskab=` link). Every company
 * as close as the closest is returned, so "trefor" offers both TREFOR El-net and TREFOR El-net Øst instead of silently
 * preferring one. Nothing when the typed name is too short, nothing is reasonably close, or more than three tie.
 */
export function guessCompanies<C extends { slug: string; number: string }>(raw: string, companies: C[]): C[] {
  const typed = raw
    .toLowerCase()
    .trim()
    .replace(/[\s_]+/g, "-")
    .replace(/æ/g, "ae")
    .replace(/ø/g, "oe")
    .replace(/å/g, "aa")
    .replace(/[^a-z0-9-]/g, "");
  if (typed.length < 3) return [];
  const typedFirst = typed.split("-")[0];
  const scored = companies.map((c) => {
    const first = c.slug.split("-")[0];
    return {
      c,
      // A typed prefix ("radius") or the netselskab number ("791") counts as a match of the page. The first word is
      // compared on its own too, so "cerius-elnet" means Cerius, not Radius (whose full slug is fewer edits away).
      d:
        c.slug.startsWith(typed) || c.number === typed
          ? 0
          : Math.min(distance(typed, c.slug), distance(typed, first) + 1, typedFirst.length >= 3 ? distance(typedFirst, first) + 1 : Infinity),
    };
  });
  const best = Math.min(...scored.map((s) => s.d));
  if (best > Math.max(2, Math.floor(typed.length / 3))) return [];
  const ties = scored.filter((s) => s.d === best).map((s) => s.c);
  // More equally close pages than we can offer is no guess at all.
  return ties.length > MAX_GUESSES ? [] : ties;
}
