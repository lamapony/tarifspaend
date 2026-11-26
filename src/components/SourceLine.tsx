import { data } from "@/lib/data";
import { dateDa, isoDatesDa } from "@/lib/format";

type Kind = "pricelist" | "spot" | "companies" | "kommuner" | "kommunenavne" | "bynavne";

/** Visible source line: publisher, dataset linked to the official page, period or fetch date. */
export function SourceLine({ kinds, note, className = "" }: { kinds: Kind[]; note?: string; className?: string }) {
  // Grouped by publisher, in the order given: "Energinet, Energi Data Service: A (…); B (…). Danmarks Statistik: C (…)."
  const groups: { publisher: string; kinds: Kind[] }[] = [];
  for (const k of kinds) {
    const pub = data.sources[k].publisher;
    const g = groups.find((x) => x.publisher === pub);
    if (g) g.kinds.push(k);
    else groups.push({ publisher: pub, kinds: [k] });
  }
  const part = (k: Kind) => {
    const s = data.sources[k];
    const when =
      k === "spot"
        ? `gennemsnit ${dateDa(data.spot.from)} til ${dateDa(data.spot.to)}`
        : k === "pricelist"
          ? `gældende ${dateDa(data.asOf)}, hentet ${dateDa(s.fetchedAt)}`
          : `${isoDatesDa(s.period)}, hentet ${dateDa(s.fetchedAt)}`;
    return (
      <span key={k}>
        <a href={s.url} target="_blank" rel="noopener noreferrer" className="underline">
          {s.dataset}
        </a>{" "}
        ({when})
      </span>
    );
  };
  return (
    // The rule runs the full width of its block; the text inside keeps the reading measure.
    <div className={`mt-6 border-t border-border pt-3 ${className}`}>
    <p className="text-[0.75rem] leading-relaxed text-muted" data-testid="source">
      <span className="font-semibold">Kilde:</span>{" "}
      {groups.map((g, gi) => (
        <span key={g.publisher}>
          {gi > 0 ? ". " : ""}
          {g.publisher}:{" "}
          {g.kinds.map((k, i) => (
            <span key={k}>
              {i > 0 ? "; " : ""}
              {part(k)}
            </span>
          ))}
        </span>
      ))}
      .{note ? ` ${note}` : ""}
    </p>
    </div>
  );
}
