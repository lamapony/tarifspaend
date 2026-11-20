import { isChecked } from "@/lib/cost";
import { currentRow, hourlyPrices } from "@/lib/tariff-core.mjs";
import { data } from "@/lib/data";
import { dateDa, periodDa } from "@/lib/format";
import type { Company, PriceRow } from "@/lib/types";

/**
 * Honest caveats for the tariff row on screen (`row`, default: the row in force now): cross-check status of that
 * period, zero rows, very short validity, extra charges not added. `date` is the day "in force" is judged on (default:
 * the snapshot date; the explorer passes the visitor's date).
 */
export function CompanyFlags({ company, row, date = data.asOf, compact = false }: { company: Company; row?: PriceRow | null; date?: string; compact?: boolean }) {
  const cur = row === undefined ? currentRow(company.rows, date) : row;
  const zero = cur ? hourlyPrices(cur.prices).every((v) => v === 0) : false;
  const days = cur?.validTo ? (Date.parse(cur.validTo) - Date.parse(cur.validFrom)) / 86_400_000 : null;
  return (
    <div className={`mt-2 space-y-2 ${compact ? "text-[12px]" : "text-[14px]"}`}>
      {isChecked(company, cur) && company.crosscheck?.url ? (
        <p className="text-muted" data-testid="verified">
          Perioden {cur ? periodDa(cur.validFrom, cur.validTo) : ""} er krydstjekket mod{" "}
          <a href={company.crosscheck.url} target="_blank" rel="noopener noreferrer">
            selskabets eget prisblad
          </a>
          {company.crosscheck.checkedOn ? ` den ${dateDa(company.crosscheck.checkedOn)}` : ""}.
        </p>
      ) : (
        <p className="inline-block rounded-md bg-warn-bg px-2 py-1 font-semibold text-warn" data-testid="unverified">
          Ikke krydstjekket mod selskabets prisblad
        </p>
      )}
      {zero && (
        <p className="rounded-md bg-warn-bg px-2 py-1 text-warn" data-testid="zero">
          Prislisten viser 0,00 kr. i alle timer for denne tarif. Det er det, DataHub offentliggør, ikke en påstand om at nettet er gratis. Tjek
          selskabets eget prisblad.
        </p>
      )}
      {cur && days !== null && days <= 14 && (
        <p className="text-muted" data-testid="short-validity">
          {compact
            ? "Selskabet offentliggør kun få dage ad gangen; weekender kan have andre priser."
            : `Selskabet offentliggør kun få dage ad gangen. Den viste tarif gælder ${periodDa(cur.validFrom, cur.validTo)}, og weekender kan have andre priser.`}
        </p>
      )}
      {!compact && company.extras.length > 0 && (
        <p className="text-muted">
          Prislisten har også{" "}
          {company.extras.map((e, i) => (
            <span key={e.code + e.validFrom}>
              {i > 0 ? (i === company.extras.length - 1 ? " og " : ", ") : ""}«{e.note ?? e.code}»
            </span>
          ))}{" "}
          for selskabet. {company.extras.length > 1 ? "De er" : "Den er"} ikke lagt til her; se selskabets side.
        </p>
      )}
      {company.issues.map((i) => (
        <p key={i} className="text-warn">{i}</p>
      ))}
    </div>
  );
}
