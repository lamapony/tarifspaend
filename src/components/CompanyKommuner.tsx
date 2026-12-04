import Link from "next/link";
import { Fragment } from "react";
import { SourceLine } from "@/components/SourceLine";
import { ADDRESS_FINDER_URL } from "@/lib/constants";
import { companyByNumber, data } from "@/lib/data";
import { andList, kommuneSlug, kommunerFor, mostMeters, shareDa } from "@/lib/meters";

/**
 * Company page (T5, "is this my company?"): where the company has consumption meters. The summary names the kommuner
 * (all of them up to three, else the count and the three with most meters); opening it lists every kommune by name with
 * the company's meters and share, the address caveat and the source. A kommune shared with other companies names them,
 * with their shares and a link to their pages: a visitor whose kommune is only partly this company's can go on to the
 * other candidates instead of back to the search. Nothing when the metering data names the company nowhere.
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
        <p className="text-[0.875rem] text-muted">
          Pr. kommune: selskabets forbrugsmålere og deres andel af alle målere i kommunen
          {shared ? ", og de andre netselskaber med målere der" : ""}.
        </p>
        <ul className={shared ? "space-y-2" : "space-y-1"}>
          {rows.map((r) => (
            <li key={r.code} className="flex flex-wrap justify-between gap-x-3" data-kommune={r.code}>
              {/* Funnel 2026-11-27 (a): the kommune's own page names the company it all but decides, or every candidate. */}
              <Link href={`/kommune/${kommuneSlug(r.name)}`} prefetch={false}>
                {r.name}
              </Link>
              <span className="text-[0.875rem] text-muted">
                <span data-figure="mps">{r.mps.toLocaleString("da-DK")}</span> {r.mps === 1 ? "måler" : "målere"}{" "}
                <span className="whitespace-nowrap">({shareDa(r.share)} %)</span>
              </span>
              {/* The rest of the kommune's meters, most first: the other companies the address could belong to. */}
              {r.others.length > 0 && (
                <span className="basis-full text-[0.875rem] text-muted" data-testid="kommune-others">
                  Også{" "}
                  {r.others.map((o, i) => {
                    const other = companyByNumber(o.number);
                    return (
                      <Fragment key={o.number}>
                        {i > 0 && (i === r.others.length - 1 ? " og " : ", ")}
                        {other ? (
                          <Link href={`/netselskab/${other.slug}`} prefetch={false}>
                            {other.name}
                          </Link>
                        ) : (
                          `netselskab nr. ${o.number}`
                        )}{" "}
                        <span className="whitespace-nowrap">({shareDa(o.share)} %)</span>
                      </Fragment>
                    );
                  })}
                </span>
              )}
            </li>
          ))}
        </ul>
        {/* Funnel 2026-11-25 (m): a searcher whose kommune is not in the list has another company, but the page's only way
            on was the external address finder. The home page's kommune helper (meter shares, prices, "Vælg") answers that,
            so the link opens it with `#vis=kommune`, on the preset, still called a preset: this company is not handed over. */}
        <p className="text-[0.875rem] text-muted" data-testid="kommuner-elsewhere">
          Bor du i en anden kommune?{" "}
          <Link href="/#vis=kommune" prefetch={false} className="inline-flex min-h-11 items-center">
            Find dit netselskab ud fra kommune eller adresse
          </Link>
        </p>
        <SourceLine kinds={["kommuner"]} note="Antal forbrugsmålere (E17) pr. netselskab i kommunen. Kommunenavne: Danmarks Statistik." />
      </div>
    </details>
  );
}
