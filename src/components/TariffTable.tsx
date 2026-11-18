import { hourlyPrices, seasonOf } from "@/lib/tariff-core.mjs";
import { dateDa, hh, lastDayDa, published } from "@/lib/format";
import type { PriceRow } from "@/lib/types";

/** Consecutive hours with the same published price, e.g. 00–06 at 0.106175. Lossless: every hour is covered. */
export function runs(prices: (number | null)[]) {
  const h = hourlyPrices(prices);
  const out: { from: number; to: number; price: number | null }[] = [];
  h.forEach((p, i) => {
    const last = out[out.length - 1];
    if (last && last.price === p) last.to = i + 1;
    else out.push({ from: i, to: i + 1, price: p });
  });
  return out;
}

export function TariffPeriod({ row, label }: { row: PriceRow; label: string }) {
  return (
    <div className="rounded-[10px] border border-border bg-surface p-4" data-period={row.validFrom} data-code={row.code}>
      <h3 className="text-[16px] font-semibold">
        {label}: {dateDa(row.validFrom)} til og med {lastDayDa(row.validTo)}
      </h3>
      <p className="text-[14px] text-muted">
        {seasonOf(row.validFrom) === "vinter" ? "Vinter" : "Sommer"}. Kode {row.code}, «{row.note ?? "uden note"}». Kr./kWh ekskl. moms, som offentliggjort.
      </p>
      <table className="mt-2 w-full text-[14px]">
        <caption className="sr-only">Nettarif pr. time, {dateDa(row.validFrom)}</caption>
        <thead>
          <tr className="border-b border-border text-muted">
            <th scope="col" className="py-1 text-left font-normal">Kl.</th>
            <th scope="col" className="text-right font-normal">Kr./kWh</th>
          </tr>
        </thead>
        <tbody>
          {runs(row.prices).map((r) => (
            <tr key={r.from} className="border-b border-border last:border-0">
              <th scope="row" className="py-1 text-left font-normal">
                {hh(r.from)}–{r.to === 24 ? "24" : hh(r.to)}
              </th>
              <td className="text-right">
                <span data-figure="tariff" data-from={r.from} data-to={r.to}>
                  {published(r.price)}
                </span>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
