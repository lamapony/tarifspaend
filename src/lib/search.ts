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
