import { data } from "@/lib/data";
import { dateDa } from "@/lib/format";

type Kind = "pricelist" | "spot" | "companies" | "kommuner";

/** Visible source line: publisher, dataset linked to the official page, period or fetch date. */
export function SourceLine({ kinds, note }: { kinds: Kind[]; note?: string }) {
  const parts = kinds.map((k) => {
    const s = data.sources[k];
    const when =
      k === "spot"
        ? `gennemsnit ${dateDa(data.spot.from)} til ${dateDa(data.spot.to)}`
        : k === "pricelist"
          ? `gældende ${dateDa(data.asOf)}, hentet ${dateDa(s.fetchedAt)}`
          : `${s.period}, hentet ${dateDa(s.fetchedAt)}`;
    return (
      <span key={k}>
        <a href={s.url} target="_blank" rel="noopener noreferrer" className="underline">
          {s.dataset}
        </a>{" "}
        ({when})
      </span>
    );
  });
  return (
    <p className="mt-4 border-t border-border pt-3 text-[12px] leading-relaxed text-muted" data-testid="source">
      <span className="font-semibold">Kilde:</span> Energinet, Energi Data Service:{" "}
      {parts.map((p, i) => (
        <span key={i}>
          {i > 0 ? "; " : ""}
          {p}
        </span>
      ))}
      .{note ? ` ${note}` : ""}
    </p>
  );
}
