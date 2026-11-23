import { hourlyPrices, seasonOf } from "@/lib/tariff-core.mjs";
import { monthsLabel } from "@/lib/cost";
import { Dec, fracLen } from "@/components/Dec";
import { dateDa, hh, keepTogether, lastDayDa, periodId, published } from "@/lib/format";
import type { PriceRow } from "@/lib/types";
import { PeriodLabel } from "@/components/PeriodLabel";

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

/**
 * One published period. `evidence`: the recorded cross-check result, shown only under the period it was made for.
 * `label` is the status on asOf; on the visitor's date a row now in force or ended says so (PeriodLabel).
 */
export function TariffPeriod({ row, label, checked, evidence }: { row: PriceRow; label: string; checked: boolean; evidence?: string | null }) {
  const rs = runs(row.prices);
  const frac = Math.max(0, ...rs.map((r) => fracLen(published(r.price))));
  return (
    <div id={periodId(row)} className="max-w-[32rem] scroll-mt-4 border-t border-border pt-3" data-period={row.validFrom} data-code={row.code}>
      <h3 className="text-[1rem] font-semibold">
        {/* Status first as a quiet line, so the date range reads as the heading and wraps less. */}
        <span className="block text-[0.875rem] font-normal text-muted">
          <PeriodLabel validFrom={row.validFrom} validTo={row.validTo} label={label} />
          <span className="sr-only">: </span>
        </span>
        {/* periodDa's words, with each date kept on one line. */}
        {row.validTo ? (
          <>
            <span className="whitespace-nowrap">{dateDa(row.validFrom)}</span> til og med <span className="whitespace-nowrap">{lastDayDa(row.validTo)}</span>
          </>
        ) : (
          <>
            fra <span className="whitespace-nowrap">{dateDa(row.validFrom)}</span>, uden slutdato
          </>
        )}{" "}
        {/* The season name only when it fits the row's months (a September–December row is not a summer tariff to a reader). */}
        {monthsLabel(row) === null && <span className="font-normal text-muted">({seasonOf(row.validFrom)})</span>}
      </h3>
      {/* One cross-check line per period: the status, and for the checked period the recorded evidence after it. */}
      {checked && evidence ? (
        <p className="mt-1 text-[0.875rem] text-muted" data-testid="crosscheck-evidence">
          <span className="font-semibold">Krydstjekket mod selskabets prisblad:</span> {keepTogether(evidence)}
        </p>
      ) : (
        <p className="mt-1 text-[0.875rem] text-muted">{checked ? "Krydstjekket mod selskabets prisblad" : "Ikke krydstjekket mod selskabets prisblad"}</p>
      )}
      <table className="mt-2 w-full text-[0.875rem]">
        <caption className="sr-only">Nettarif pr. time, {dateDa(row.validFrom)}</caption>
        <thead>
          <tr className="border-b border-border text-muted">
            <th scope="col" className="py-1 text-left font-normal">Kl.</th>
            <th scope="col" className="text-right font-normal">kr./kWh ekskl. moms</th>
          </tr>
        </thead>
        <tbody>
          {rs.map((r) => (
            <tr key={r.from} className="border-b border-border last:border-0">
              <th scope="row" className="py-1 text-left font-normal">
                {hh(r.from)}–{r.to === 24 ? "24" : hh(r.to)}
              </th>
              <td className="text-right">
                <span data-figure="tariff" data-from={r.from} data-to={r.to}>
                  <Dec v={published(r.price)} frac={frac} />
                </span>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
