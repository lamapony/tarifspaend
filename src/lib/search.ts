// One spelling for both sides of the match: "Øst", "oest" and "ost" meet, as do "Læsø" and "laeso", "Å" and "aa".
export const norm = (s: string) =>
  s
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/æ/g, "ae")
    .replace(/ø/g, "o")
    .replace(/å/g, "a")
    .replace(/oe/g, "o")
    .replace(/aa/g, "a")
    .replace(/\s+/g, " ");

/** Letters and digits only: "TREFOR El-net", "trefor elnet" and "Trefor El Net" meet as "treforelnet". */
const squash = (s: string) => norm(s).replace(/[^a-z0-9]/g, "");

/**
 * Whether a search typed in the company box names this company. Every typed word must appear in the name, the URL name
 * or the number ("trefor øst", "radius 791"), either as typed or with spaces, hyphens and dots ignored: people write the
 * same name as "El-net", "Elnet" and "El Net" ("trefor elnet", "ikast elnet", "nordenergi", "lnet"), and a miss said the
 * name was not a grid company at all.
 */
export function matchesCompany(query: string, c: { name: string; slug: string; number: string }): boolean {
  const q = norm(query.trim());
  if (!q) return true;
  const hay = `${norm(c.name)} ${c.slug.replace(/-/g, " ")} ${c.number}`;
  const flat = squash(c.name);
  // A word of punctuation only ("-", "/") asks for nothing.
  return q
    .split(" ")
    .filter((w) => squash(w) !== "")
    .every((w) => hay.includes(w) || flat.includes(squash(w)));
}

// Words a postal address adds to a town that are not part of the kommune's name: the district letters after the town
// ("København NV", "Aarhus C", "Odense SØ", "Aalborg Øst"), in `norm` spelling, and "Kgs."/"Kongens" before Lyngby.
const DISTRICT = new Set(["c", "k", "m", "n", "s", "v", "o", "nv", "no", "sv", "so", "ost"]);
const TOWN_PREFIX = new Set(["kgs", "kongens"]);

/**
 * Whether a town typed in the company box names this kommune: every typed word starts one of the kommune's name words.
 * Hyphens split words on both sides, so the five hyphenated names typed as written ("Lyngby-Taarbæk", "Ikast-Brande")
 * find themselves, and dots are dropped ("Kgs."). A postal district after the town and "Kgs." before it are skipped,
 * but a search of such words alone names no kommune.
 */
export function matchesPlace(query: string, name: string): boolean {
  const words = norm(query.trim())
    .split(/[\s-]+/)
    .map((w) => w.replace(/[^a-z0-9]/g, ""))
    .filter((w) => w !== "");
  const own = norm(name).split(/[\s-]+/);
  const asked = words.filter((w, i) => !(TOWN_PREFIX.has(w) || (i > 0 && DISTRICT.has(w))));
  return asked.length > 0 && asked.every((w) => own.some((x) => x.startsWith(w)));
}
