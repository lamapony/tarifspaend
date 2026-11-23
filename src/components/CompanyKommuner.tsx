import { SourceLine } from "@/components/SourceLine";
import { ADDRESS_FINDER_URL } from "@/lib/constants";
import { data } from "@/lib/data";
import { andList, kommunerFor, mostMeters, shareDa } from "@/lib/meters";

/**
 * Company page (T5, "is this my company?"): where the company has consumption meters. The summary names the kommuner
 * (all of them up to three, else the count and the three with most meters); opening it lists every kommune by name with
 * the company's meters and share, the address caveat and the source. Nothing when the metering data names the company
 * nowhere.
 */
export function CompanyKommuner({ number }: { number: string }) {
  const rows = kommunerFor(number, data.kommuner.list);
  if (rows.length === 0) return null;
  const top = mostMeters(rows).map((r) => r.name);
  const shared = rows.some((r) => r.share < 100);
  return (
    <details className="group mt-1 text-[1rem]" data-testid="company-kommuner">
      {/* Same disclosure marker as "Ved du ikke, hvilket netselskab du har?". */}
      <summary className="flex min-h-11 cursor-pointer list-none items-center gap-2 text-accent [&::-webkit-details-marker]:hidden">
        <span aria-hidden="true" className="inline-block transition-transform group-open:rotate-90">▸</span>
        <span>
          {rows.length <= 3 ? (
            <>Har målere i {andList(top)}</>
          ) : (
            <>
              Har målere i <span data-figure="kommuner">{rows.length}</span> kommuner, flest i {andList(top)}
            </>
          )}
        </span>
      </summary>
      {/* A hairline group under the head, not a card. */}
      <div className="mb-2 mt-1 max-w-[36rem] space-y-3 border-y border-border py-4">
        <p className="text-[0.875rem] text-muted">
          {shared
            ? "Netselskabet afhænger af adressen, ikke af kommunen, og flere af kommunerne har mere end ét netselskab. "
            : "Netselskabet afhænger af adressen, ikke af kommunen. "}
          Den sikre vej er adressesøgningen hos Green Power Denmark:{" "}
          <a href={ADDRESS_FINDER_URL} target="_blank" rel="noopener noreferrer">
            Find netselskab ud fra adresse
          </a>{" "}
          (åbner elnet.dk).
        </p>
        <p className="text-[0.875rem] text-muted">Pr. kommune: selskabets forbrugsmålere og deres andel af alle målere i kommunen.</p>
        <ul className="space-y-1">
          {rows.map((r) => (
            <li key={r.code} className="flex flex-wrap justify-between gap-x-3">
              <span>{r.name}</span>
              <span className="text-[0.875rem] text-muted">
                <span data-figure="mps">{r.mps.toLocaleString("da-DK")}</span> {r.mps === 1 ? "måler" : "målere"}{" "}
                <span className="whitespace-nowrap">({shareDa(r.share)} %)</span>
              </span>
            </li>
          ))}
        </ul>
        <SourceLine kinds={["kommuner"]} note="Antal forbrugsmålere (E17) pr. netselskab i kommunen. Kommunenavne: Danmarks Statistik." />
      </div>
    </details>
  );
}
