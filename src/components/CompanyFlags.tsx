import { extraCharges, isChecked } from "@/lib/cost";
import { currentRow, hourlyPrices } from "@/lib/tariff-core.mjs";
import { data } from "@/lib/data";
import { dateDa, periodDa } from "@/lib/format";
import type { Company, PriceRow } from "@/lib/types";
import { NOTICE } from "@/lib/ui";

/**
 * The cross-check status of one period (`row`): "krydstjekket" belongs to that period and its 24 prices, never to the
 * company. Placed in the chart's note group with the validity text, where the period is named (inherits its muted 14 px).
 */
export function CheckLine({ company, row }: { company: Company; row: PriceRow | null }) {
  return (
    <p>
      <span className="font-semibold">Krydstjek:</span>{" "}
      {isChecked(company, row) && company.crosscheck?.url ? (
        <span data-testid="verified">
          Perioden {row ? periodDa(row.validFrom, row.validTo) : ""} er krydstjekket mod{" "}
          <a href={company.crosscheck.url} target="_blank" rel="noopener noreferrer">
            selskabets eget prisblad
          </a>
          {company.crosscheck.checkedOn ? ` den ${dateDa(company.crosscheck.checkedOn)}` : ""}.
        </span>
      ) : (
        <span data-testid="unverified">Ikke krydstjekket mod selskabets prisblad</span>
      )}
    </p>
  );
}

/**
 * Honest caveats for the tariff row on screen (`row`, default: the row in force now): zero rows, very short validity,
 * extra charges not added, company issues. `date` is the day "in force" is judged on (default: the snapshot date; the
 * explorer passes the visitor's date). The cross-check status is CheckLine, shown below the chart.
 */
export function CompanyFlags({ company, row, date = data.asOf, compact = false }: { company: Company; row?: PriceRow | null; date?: string; compact?: boolean }) {
  const cur = row === undefined ? currentRow(company.rows, date) : row;
  const zero = cur ? hourlyPrices(cur.prices).every((v) => v === 0) : false;
  const days = cur?.validTo ? (Date.parse(cur.validTo) - Date.parse(cur.validFrom)) / 86_400_000 : null;
  // Only extras that change some hour's price are named here; a row of 0 kr. in every hour stays in the list at the foot
  // of the company page, marked as not changing the price.
  const charged = compact ? [] : company.extras.filter(extraCharges);
  const extras = charged.length > 0;
  if (!zero && !(cur && days !== null && days <= 14) && !extras && company.issues.length === 0) return null;
  return (
    <div className="mt-3 space-y-2 text-[0.875rem]" data-testid="company-flags">
      {zero && (
        <p className={NOTICE} data-testid="zero">
          Prislisten viser 0 kr. i alle timer for denne tarif. Det er det, DataHub offentliggør, ikke en påstand om at nettet er gratis. Tjek
          selskabets eget prisblad.{compact ? "" : " Derfor er selskabet ikke med i ranglisten."}
        </p>
      )}
      {cur && days !== null && days <= 14 && (
        <p className={NOTICE} data-testid="short-validity">
          {/* Aal publishes alternating weekday and weekend slices well ahead; say what is true for any short row. */}
          Selskabet deler tariffen op i korte perioder. Den viste gælder {periodDa(cur.validFrom, cur.validTo)}; perioderne før og efter kan have andre
          priser, fx i weekender.
        </p>
      )}
      {extras && (
        <p className="text-muted" data-testid="extras-note">
          Prislisten har også{" "}
          {charged.map((e, i) => (
            <span key={e.code + e.validFrom}>
              {i > 0 ? (i === charged.length - 1 ? " og " : ", ") : ""}«{e.note ?? e.code}»
            </span>
          ))}{" "}
          for selskabet. {charged.length > 1 ? "De er" : "Den er"} ikke lagt til her; se{" "}
          <a href="#andre-takster">listen nederst</a>.
        </p>
      )}
      {company.issues.map((i) => (
        <p key={i} className={NOTICE}>{i}</p>
      ))}
    </div>
  );
}
