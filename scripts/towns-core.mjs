// Town names -> kommune codes from Danmarks Statistik's BY1 code list (variable BYER, "byområder og landdistrikter").
// A visitor who does not know the grid company types the town they live in, and most towns are not kommune names
// (Hinnerup is in Favrskov, Nykøbing F in Guldborgsund, Nørresundby in Aalborg). Each value reads "KKK-BBBBB Name",
// where KKK is the kommune code; a town split over several kommuner is listed once under each ("(del af flere kommuner)").

export const BY1_URL = "https://api.statbank.dk/v1/tableinfo/BY1?lang=da&format=JSON";

/**
 * `{ town: [kommune codes] }` from BY1 tableinfo, sorted by name. Skipped: the kommune totals ("101-00101 Københavns
 * Kommune"), rural districts (99999) and no fixed address (99997), the whole capital area (000-), codes outside
 * `kommuneNames`, and towns named exactly like a kommune (the box finds the kommune itself first).
 * @param {{ variables: { id: string, values: { id: string, text: string }[] }[] }} tableinfo
 * @param {Record<string, string>} kommuneNames code -> name, the kommuner the site lists
 */
export function townsFromBy1(tableinfo, kommuneNames) {
  const byer = tableinfo.variables.find((v) => v.id === "BYER");
  if (!byer) throw new Error("BY1 tableinfo has no BYER variable");
  const kommuneSet = new Set(Object.values(kommuneNames).map((n) => n.toLowerCase()));
  /** @type {Map<string, Set<string>>} */
  const towns = new Map();
  for (const v of byer.values) {
    const m = /^(\d{3})-(\d{5}) (.+)$/.exec(v.text);
    if (!m) continue;
    const [, kommune, town, label] = m;
    if (!kommuneNames[kommune]) continue;
    if (town === "99999" || town === "99997" || Number(town) === Number(kommune)) continue;
    const name = label.replace(/\s*\([^)]*\)\s*$/, "").trim();
    if (!name || kommuneSet.has(name.toLowerCase())) continue;
    if (!towns.has(name)) towns.set(name, new Set());
    towns.get(name).add(kommune);
  }
  return Object.fromEntries(
    [...towns.entries()]
      .sort((a, b) => a[0].localeCompare(b[0], "da"))
      .map(([name, codes]) => [name, [...codes].sort()]),
  );
}

/** The manifest entry for data/byer.json. */
export function bynavneSource(fetchedAt, values, kept) {
  return {
    id: "bynavne", publisher: "Danmarks Statistik", dataset: "BY1 (variabel BYER)", title: "Byområder og landdistrikter",
    url: "https://www.statistikbanken.dk/BY1", apiUrl: BY1_URL,
    licence: { name: "Danmarks Statistik: kildeangivelse (CC 4.0 BY)", url: "https://www.dst.dk/da/presse/kildeangivelse" },
    fetchedAt, period: "Gældende kodeliste", rows: values, kept,
    note: "Kun bynavne og deres kommunekode, så en by skrevet i feltet kan åbne kommunens netselskaber.",
  };
}

/** data/byer.json from the tableinfo. */
export function byerFile(tableinfo, kommuneNames) {
  const byer = townsFromBy1(tableinfo, kommuneNames);
  const values = tableinfo.variables.find((v) => v.id === "BYER").values.length;
  return {
    file: {
      note: "Byområder (Danmarks Statistik BY1) med kommunekode. Landdistrikter, kommunetotaler og byer med samme navn som en kommune er udeladt.",
      byer,
    },
    values,
    kept: Object.keys(byer).length,
  };
}
