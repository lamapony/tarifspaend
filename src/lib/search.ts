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
  const hay = `${norm(c.name)} ${c.slug} ${c.slug.replace(/-/g, " ")} ${c.number}`;
  const flat = squash(c.name);
  // A word of punctuation only ("-", "/") asks for nothing.
  return q
    .split(" ")
    .filter((w) => squash(w) !== "")
    .every((w) => hay.includes(w) || flat.includes(squash(w)));
}

// Generic grid-company words visitors add to a company's name ("N1 Elnet", "N1 Net", "Cerius Elnet", "Dinel Elnet",
// "Konstant Elnet", "Radius netselskab"). Half of Denmark's meters belong to companies whose official DataHub name has
// no "Elnet" (N1 alone has 833,383 of 3,652,249 meters, 22.8 %, and "N1" is too short for boxGuesses), so "N1 Elnet"
// and "N1 Net" matched nothing and told the visitor the grid company is not the supplier.
const COMPANY_GENERIC = new Set(["elnet", "net", "netselskab", "netselskabet"]);
// Legal forms and fragments that never identify a company on their own once generic words are dropped.
const NON_COMPANY_WORD = new Set(["as", "amba", "el"]);

function stripGenericCompanyWords(query: string): string[] | null {
  const raw = norm(query.trim())
    .split(" ")
    .filter((w) => squash(w) !== "");
  if (raw.length < 2) return null;
  const out: string[] = [];
  let dropped = false;
  for (let i = 0; i < raw.length; i++) {
    const cur = squash(raw[i]);
    const next = i + 1 < raw.length ? squash(raw[i + 1]) : "";
    if (cur === "el" && next === "net") {
      dropped = true;
      i++;
      continue;
    }
    if (COMPANY_GENERIC.has(cur)) {
      dropped = true;
      continue;
    }
    out.push(raw[i]);
  }
  if (!dropped || out.length === 0) return null;
  const meaningful = out.map(squash).filter((w) => !NON_COMPANY_WORD.has(w));
  if (meaningful.length === 0 || meaningful.join("").length < 2) return null;
  return out;
}

/**
 * The companies a search typed in the company box names. Strict `matchesCompany` runs first, so exact queries
 * ("Elnet", "Forsyning Elnet", "Elnet Midt", "Nord Net") keep their exact matches. Only when nothing matches as typed
 * are generic grid-company words ("elnet", "el-net", "el net", "net", "netselskab", "netselskabet") dropped, so "N1
 * Elnet", "N1 Net", "Cerius Elnet", "Dinel Elnet", "Konstant Elnet" and "Radius netselskab" find their company. A lone
 * two-character stem ("N1") must match a whole word of the company's name or slug and cannot be digits only, so short
 * fragments and suppliers ("Norlys Elnet", "Aarhus Elnet", "8000 elnet") still match nothing.
 */
export function searchCompanies<C extends { name: string; slug: string; number: string }>(query: string, companies: C[]): C[] {
  const direct = companies.filter((c) => matchesCompany(query, c));
  if (direct.length > 0) return direct;
  const rest = stripGenericCompanyWords(query);
  if (!rest) return [];
  const meaningful = rest.map(squash).filter((w) => !NON_COMPANY_WORD.has(w));
  const restQuery = rest.join(" ");
  if (meaningful.length === 1 && meaningful[0].length === 2) {
    const stem = meaningful[0];
    if (/^\d+$/.test(stem)) return [];
    return companies.filter((c) => {
      const words = `${norm(c.name)} ${c.slug.replace(/-/g, " ")}`
        .split(/[\s-]+/)
        .map(squash)
        .filter(Boolean);
      return words.includes(stem) && matchesCompany(restQuery, c);
    });
  }
  return companies.filter((c) => matchesCompany(restQuery, c));
}

// Words a postal address adds to a town that are not part of the kommune's name: the district letters after the town
// ("København NV", "Aarhus C", "Odense SØ", "Aalborg Øst"), in `norm` spelling, and "Kgs."/"Kongens" before Lyngby.
const DISTRICT = new Set(["c", "k", "m", "n", "s", "v", "o", "nv", "no", "sv", "so", "ost"]);
const TOWN_PREFIX = new Set(["kgs", "kongens"]);
// Short forms of a town people type for the town itself, in `norm` spelling: "Kbh", "Kbh. K", "2200 Kbh N" mean København,
// the kommune with the most meters (381,348 of 3,652,249 in the November 2026 data). Typed as written they found nothing
// and were told the grid company is not the supplier.
const TOWN_SHORT = new Map([["kbh", "kobenhavn"]]);
// Words people add at the end of a kommune's official name ("Aarhus Kommune", "Københavns Kommune", "Bornholms Regionskommune").
// All 98 kommuner matched nothing with "kommune" after their name and were told the grid company is not the supplier.
const KOMMUNE_SUFFIX = new Set(["kommune", "regionskommune"]);

// A postnummer followed by a town, optionally with Denmark's DK- prefix ("DK-8000 Aarhus C").
// Keep the boundary before the prefix and exactly four digits, so foreign prefixes and longer numbers do not match.
// Use the last postal line, so a house number before it never counts.
const POSTAL_LINE = /(?:^|[\s,])(?:DK-)?\d{4}\s+(?=\p{L})/giu;

/**
 * The postal town of an address typed in the company box ("Vestergade 12, 8000 Aarhus C" gives "Aarhus C"), or null
 * when the text has no postnummer followed by a town. A new mover knows the address, not the company, and typed it whole.
 */
export function addressTown(query: string): string | null {
  const last = [...query.matchAll(POSTAL_LINE)].pop();
  if (!last) return null;
  const town = query.slice(last.index + last[0].length).split(",")[0].trim();
  return town === "" ? null : town;
}

function parseTown(query: string): { words: string[]; hasSuffix: boolean } {
  const raw = placeWords((addressTown(query) ?? query).trim());
  const hasSuffix = raw.length > 1 && KOMMUNE_SUFFIX.has(raw[raw.length - 1]);
  const trimmed = hasSuffix ? raw.slice(0, -1) : raw;
  const words = trimmed
    .filter((w, i) => !(TOWN_PREFIX.has(w) || (i > 0 && DISTRICT.has(w))))
    .map((w) => TOWN_SHORT.get(w) ?? w);
  return { words, hasSuffix };
}

/**
 * Whether a town typed in the company box names this kommune: every typed word starts one of the kommune's name words.
 * Hyphens split words on both sides, so the five hyphenated names typed as written ("Lyngby-Taarbæk", "Ikast-Brande")
 * find themselves, and dots are dropped ("Kgs."). A postal district after the town, "Kgs." before it, and a trailing
 * "kommune" / "regionskommune" are skipped (with a genitive "-s" right before it allowed as an exact word match, so
 * "Københavns Kommune" and "Bornholms Regionskommune" find their kommune without short false matches), while such words
 * alone name no kommune; "Kbh" reads as København. A whole address or its postal line is read by its postal town
 * (`addressTown`), so "8000 Aarhus C" finds Aarhus; a postnummer alone still names no kommune.
 */
export function matchesPlace(query: string, name: string): boolean {
  const { words: asked, hasSuffix } = parseTown(query);
  // "A kommune" or "Kø kommune" must not pass the box's 3-letter threshold on the suffix alone.
  if (asked.length === 0 || (hasSuffix && asked.join("").length < 3)) return false;
  const own = placeWords(name);
  return asked.every((w, i) => {
    if (own.some((x) => x.startsWith(w))) return true;
    if (hasSuffix && i === asked.length - 1 && w.endsWith("s") && w.length > 2) {
      const stem = TOWN_SHORT.get(w.slice(0, -1)) ?? w.slice(0, -1);
      return own.some((x) => x === stem);
    }
    return false;
  });
}

/**
 * The words of a town typed in the company box, in `norm` spelling: an address is read by its postal town, hyphens split
 * words, dots go, a trailing "kommune" / "regionskommune", a postal district after the town or "Kgs." before it is
 * skipped ("8000 Aarhus C" and "Aarhus kommune" both give ["arhus"]), and a short form is read as its town ("Kbh. NV"
 * gives ["kobenhavn"]).
 */
export function townWords(query: string): string[] {
  return parseTown(query).words;
}

/** A kommune's name words in `norm` spelling ("Lyngby-Taarbæk" gives ["lyngby", "tarbaek"]). */
export const placeWords = (name: string): string[] =>
  norm(name)
    .split(/[\s-]+/)
    .map((w) => w.replace(/[^a-z0-9]/g, ""))
    .filter((w) => w !== "");

/** Town names (Danmarks Statistik BY1) by their words in `norm` spelling: "Nykøbing F" is under "nykobing f". */
export type TownIndex = Map<string, { town: string; codes: string[] }[]>;

export function townIndex(byer: Record<string, string[]>): TownIndex {
  const index: TownIndex = new Map();
  for (const [town, codes] of Object.entries(byer)) {
    const key = placeWords(town).join(" ");
    if (!key) continue;
    const list = index.get(key) ?? [];
    list.push({ town, codes });
    index.set(key, list);
  }
  return index;
}

/**
 * The kommuner of a town typed in the company box that is not a kommune's name ("Hinnerup" is in Favrskov, "Nykøbing F" in
 * Guldborgsund, "Nørresundby" in Aalborg), one entry per kommune, with the town as Danmarks Statistik writes it. Only the
 * whole town name counts, never a prefix: the box shows it from the first three letters, and "Hin" or "Nykøbing" alone
 * must not name a kommune. An address is read by its postal town ("Storegade 1, 8382 Hinnerup"), and the words the box
 * skips after a kommune's name (a postal district, "kommune") are skipped here too, unless the town has them ("Nykøbing M").
 */
export function townPlaces(query: string, index: TownIndex): { code: string; town: string }[] {
  const raw = placeWords((addressTown(query) ?? query).trim()).join(" ");
  const parsed = townWords(query).join(" ");
  const out: { code: string; town: string }[] = [];
  for (const key of new Set([raw, parsed])) {
    for (const { town, codes } of index.get(key) ?? []) {
      for (const code of codes) if (!out.some((x) => x.code === code)) out.push({ code, town });
    }
  }
  return out;
}
