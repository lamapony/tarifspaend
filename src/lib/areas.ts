// Where each grid company has its metering points, as one short line for the company picker. Three N1 entries and two
// Konstant entries differ only by a number in their names (about 30 % of all E17 meters in November 2026), so a visitor
// who knows "N1" from the bill could not tell which entry is theirs. The kommuner tell them apart.

type KommuneList = { name: string; companies: { number: string; mps: number }[] }[];

const SHOWN = 2;

/** Company number → "Kommuner: Aalborg, Randers og 20 andre", most meters first; kommuner without meters are left out. */
export function companyAreas(list: KommuneList): Map<string, string> {
  const by = new Map<string, { name: string; mps: number }[]>();
  for (const k of list)
    for (const x of k.companies) {
      if (!(x.mps > 0)) continue;
      const l = by.get(x.number) ?? [];
      l.push({ name: k.name, mps: x.mps });
      by.set(x.number, l);
    }
  const out = new Map<string, string>();
  for (const [number, l] of by) {
    const names = l.sort((a, b) => b.mps - a.mps || a.name.localeCompare(b.name, "da")).map((x) => x.name);
    // All of them when three or fewer ("Horsens, Hedensted og Vejle"), else the two largest and a count.
    const shown = names.length <= SHOWN + 1 ? names : names.slice(0, SHOWN);
    const rest = names.length - shown.length;
    const parts = rest > 0 ? [...shown, `${rest}\u00a0andre`] : shown;
    const text = parts.length === 1 ? parts[0] : `${parts.slice(0, -1).join(", ")} og ${parts[parts.length - 1]}`;
    out.set(number, `${names.length === 1 ? "Kommune" : "Kommuner"}: ${text}`);
  }
  return out;
}
