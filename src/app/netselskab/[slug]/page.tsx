import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Fragment } from "react";
import { AnswerFigures } from "@/components/AnswerFigures";
import { AnswerSaving, answerRun } from "@/components/AnswerSaving";
import { CheckLine, CompanyFlags } from "@/components/CompanyFlags";
import { CompanyKommuner } from "@/components/CompanyKommuner";
import { DatedScript } from "@/components/DatedScript";
import { GridFixedText } from "@/components/GridFixed";
import { Page } from "@/components/Site";
import { SnapshotNotice } from "@/components/SnapshotNotice";
import { SourceLine } from "@/components/SourceLine";
import { TariffChart } from "@/components/TariffChart";
import { TariffPeriod, runs } from "@/components/TariffTable";
import { chargeDate, dayProfile, extraCharges, fromMiddle, isChecked, leaderboard, medianPeak, nextPeakChange, rankWords } from "@/lib/cost";
import { companyBySlug, data } from "@/lib/data";
import { dateDa, periodDa, periodId, published } from "@/lib/format";
import { currentRow, hourlyPrices, seasonOf } from "@/lib/tariff-core.mjs";
import { pageMeta } from "@/lib/seo";
import { PRESETS } from "@/lib/constants";
import { OUTLINE_BUTTON, PANEL } from "@/lib/ui";

export const dynamicParams = false;
export function generateStaticParams() {
  return data.companies.map((c) => ({ slug: c.slug }));
}

/** The page title names no season: which season's row is in force depends on the date and the company. */
const companyTitle = (name: string) => `${name}: nettarif time for time | Tarifspænd`;
/** ", vinter- og sommertarif" only when the published periods really include both seasons. */
function seasonsText(rows: { validFrom: string }[]) {
  const s = new Set(rows.map((r) => seasonOf(r.validFrom)));
  return s.size === 2 ? ", vinter- og sommertarif" : s.size === 1 ? `, ${[...s][0]}tarif` : "";
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const c = companyBySlug((await params).slug);
  if (!c) return {};
  const cur = currentRow(c.rows, data.asOf);
  const h = cur ? hourlyPrices(cur.prices) : null;
  const peak = h?.[18] ?? null;
  const lb = leaderboard(data.companies, data.asOf);
  const me = lb.find((x) => x.company.number === c.number);
  const ranked = lb.filter((x) => x.status === "ranked").length;
  return pageMeta({
    title: companyTitle(c.name),
    // Funnel 2026-11-24: a search for "<company> nettarif" asks "is mine dear?" (T5). The snippet answers it with the
    // page's own rank, first, so it survives truncation; the published value and date follow. Unranked companies keep
    // the plain sentence. "kl. 18–19" as on the page.
    // A row published as 0 in every hour: the snippet says what the price list shows, not "er 0 kr./kWh" and "hele
    // prisen", which a searcher would read as a free grid and a full price the page cannot give.
    description:
      me?.status === "ranked"
        ? `${c.name} har ${rankWords(me)} nettarif kl. 18–19 af de ${ranked} i ranglisten: ${published(me.peak as number)} kr./kWh ekskl. moms pr. ${dateDa(data.asOf)}. Alle 24 timer og hele prisen.`
        : me?.status === "zero"
        ? `${c.name}: prislisten viser nettariffen som 0 kr. i alle timer pr. ${dateDa(data.asOf)}, så hele prisen kan ikke regnes. Alle perioder som offentliggjort.`
        : `${c.name}: nettarif kl. 18–19 ${peak !== null ? `er ${published(peak)} kr./kWh ekskl. moms ` : ""}pr. ${dateDa(data.asOf)}. Alle 24 timer${seasonsText(c.rows)} og hele prisen.`,
    path: `/netselskab/${c.slug}`,
  });
}

export default async function CompanyPage({ params }: { params: Promise<{ slug: string }> }) {
  const c = companyBySlug((await params).slug);
  if (!c) notFound();
  const cur = currentRow(c.rows, data.asOf);
  const lb = leaderboard(data.companies, data.asOf);
  const me = lb.find((x) => x.company.number === c.number);
  const ranked = lb.filter((x) => x.status === "ranked").length;
  const profile = cur ? dayProfile(cur, data.spot.zones[c.zone], data.energinet, data.asOf) : null;
  const upcoming = c.rows.filter((r) => r.validFrom > data.asOf);
  const past = c.rows.filter((r) => r !== cur && r.validFrom <= data.asOf).reverse();
  // T6: how kl. 18–19 moves at the next published tariff, said in the Tarif note instead of left to two tables.
  const nextChange = cur ? nextPeakChange(cur, upcoming[0] ?? null) : null;
  // The recorded cross-check result sits under the one period it was made for; if no listed period is that period any
  // more (re-priced or ended), it falls back to the end of the section, as before.
  const evidence = c.crosscheck?.result ?? null;
  const evidenceShown = evidence !== null && [cur, ...upcoming, ...past].some((r) => r && isChecked(c, r));
  // The spread behind the rank (v2-r2): every ranked company's nettarif kl. 18–19 on one scale, this one marked.
  const rankedPeaks = lb.filter((x) => x.status === "ranked").map((x) => x.peak as number);
  const lo = Math.min(...rankedPeaks);
  const hi = Math.max(...rankedPeaks);
  // Funnel 2026-11-24 (n): the middle of the ranking, so the rank also says by how much (T5: "is mine dear?").
  const median = medianPeak(rankedPeaks);
  const offMiddle = median && me?.status === "ranked" ? fromMiddle(me.peak as number, median.value) : null;
  // The strip runs from the cheapest to the dearest, labelled at its ends.
  const at = (v: number) => `${hi > lo ? ((v - lo) / (hi - lo)) * 100 : 0}%`;

  return (
    <Page current="netselskaber" wide>
      {/* Funnel 2026-11-25: below 640 px the header's "Netselskaber" (marked as the current section) and "Se ranglisten" in
          the zone line already lead to the ranking; a third link above the name pushed the answer figures out of the first
          screen on the 360 × 740 phone. */}
      <p className="hidden text-[0.875rem] sm:block">
        <Link href="/netselskaber" className="inline-flex min-h-11 items-center">
          Alle netselskaber
        </Link>
      </p>
      <h1 className="sm:mt-2 text-[1.75rem] font-semibold leading-tight sm:text-[2.25rem]">{c.name}</h1>
      {me?.status === "ranked" ? (
        // Body size: the rank and the nettarif it ranks by are two plain sentences, so the chart's two full-price figures
        // stay the first figures on the page (paired critic, round 2).
        <p className="mt-3 text-[1rem]">
          <span className="font-semibold">
            Nr. <span data-figure="rank">{me.rank}</span> af {ranked}
          </span>{" "}
          rangerede netselskaber kl.{"\u00a0"}18–19, {rankWords(me)} (nr. 1 er billigst). Nettariffen kl.{"\u00a0"}18–19 er{" "}
          <span data-figure="peak-now" className="whitespace-nowrap">
            {published(me.peak)} kr./kWh
          </span>{" "}
          ekskl. moms{hi > 0 ? " (orange nedenfor)" : ""}.
          {/* The middle of the ranking (the long tick on the strip below): "nr. 32" alone does not say whether that is a
              few øre or half a krone above a typical company. */}
          {median && ranked > 2 && (
            <span data-testid="rank-median">
              {" "}
              Midten af de {ranked} (medianen{hi > 0 ? ", den lange streg" : ""}) er{" "}
              <span className="whitespace-nowrap" data-figure="median">
                {median.text} kr./kWh
              </span>
              {offMiddle ? (
                <>
                  ; nettariffen her er <span className="whitespace-nowrap" data-figure="from-middle">{offMiddle}</span>.
                </>
              ) : (
                <>; nettariffen her ligger på midten.</>
              )}
            </span>
          )}
          {/* Equal prices share a rank (src/lib/cost.ts): say with whom, so "nr. 12" next to a sister company's "nr. 12"
              reads as the same price, not as a typo. */}
          {me.tiedWith.length > 0 && (
            <span data-testid="rank-shared">
              {" "}
              Samme nettarif kl.{"\u00a0"}18–19 som{" "}
              {me.tiedWith.map((t, i) => (
                <Fragment key={t.number}>
                  {i > 0 && (i === me.tiedWith.length - 1 ? " og " : ", ")}
                  <Link href={`/netselskab/${t.slug}`} prefetch={false}>
                    {t.name}
                  </Link>
                </Fragment>
              ))}
              , så de deler nr.{"\u00a0"}{me.rank}.
            </span>
          )}
        </p>
      ) : (
        <p className="mt-3 text-[1rem]">
          {me?.status === "zero"
            ? "Ikke med i ranglisten."
            : `Selskabet er ikke med i ranglisten, fordi ingen C-tarif gælder pr. ${dateDa(data.asOf)} i prislisten.`}
        </p>
      )}
      {me?.status === "ranked" && hi > 0 && (
        // How much dearer or cheaper, as a picture: one tick per ranked company on one cheapest-to-dearest scale, this company as
        // the orange bar (named "orange nedenfor" in the sentence). The end labels are the lowest and highest published values.
        <figure className="mt-2 max-w-[32rem]" data-testid="rank-spread">
          <div className="relative h-6 forced-color-adjust-none" aria-hidden="true">
            <div className="absolute inset-x-0 top-1/2 border-t border-border" />
            {rankedPeaks.map((v, i) => (
              <span key={i} className="absolute top-1.5 h-3 w-px bg-muted" style={{ left: at(v) }} />
            ))}
            {/* The middle of the ranking: a long ink tick, named "den lange streg" in the sentence above. */}
            {median && ranked > 2 && (
              <span className="absolute inset-y-0 w-[2px] -translate-x-1/2 bg-foreground" style={{ left: at(median.value) }} data-median-tick />
            )}
            <span className="absolute inset-y-0 w-1 -translate-x-1/2 rounded-[2px]" style={{ left: at(me.peak as number), background: "var(--s-grid)" }} />
          </div>
          <figcaption className="flex justify-between gap-3 text-[0.875rem] text-muted">
            <span>
              <span className="sr-only">Nettariffen kl. 18–19 hos de {ranked} rangerede, ekskl. moms: laveste </span>
              {published(lo)}
            </span>
            <span className="sr-only">, højeste </span>
            <span className="whitespace-nowrap">{published(hi)} kr./kWh</span>
          </figcaption>
        </figure>
      )}
      {/* Zone and date, then the ways on as 44 px targets: this company's row in the ranking, (on phones, where it is three
          screens down) the published table, from 1024 px beside the chart, and the calculator on the home page. */}
      <div className="mt-1 flex flex-wrap items-center gap-x-6">
        <p className="text-[0.875rem] text-muted">
          {/* One line on a phone, in the home page's words ("DK2, Østdanmark."); screen readers still hear the word. */}
          <span className="max-sm:sr-only">Elspotområde </span>
          {c.zone}, {c.zone === "DK1" ? "Vestdanmark" : "Østdanmark"}. Pr. {dateDa(data.asOf)}.
        </p>
        {/* A plain link (a full page load), so the ranking row is the :target and gets its mark. */}
        <a href={`/netselskaber#${c.slug}`} className="inline-flex min-h-11 items-center text-[1rem]">
          Se ranglisten
        </a>
        <a href="#perioder" className="inline-flex min-h-11 items-center text-[1rem] lg:hidden">
          Tariffen som offentliggjort
        </a>
        {/* Funnel 2026-11-23: the calculator in the first screen. The button after the chart was the only way there, at
            2.3 viewports on a phone; it stays, for the reader who has read the prices first. */}
        {cur && profile && (
          <Link href={`/#selskab=${c.slug}&vis=flyt`} className="inline-flex min-h-11 items-center text-[1rem]" data-testid="head-flyt">
            Beregn, hvad du sparer
          </Link>
        )}
      </div>
      {/* T5: a visitor from a search can check that this is their company before reading its prices. */}
      <CompanyKommuner number={c.number} />
      <CompanyFlags company={c} />

      {/* From 1024 px the published tariff sits beside the chart (adopted from variant B in v2-r1). */}
      <div className="lg:grid lg:grid-cols-[minmax(0,1fr)_minmax(0,26rem)] lg:items-start lg:gap-x-6">
      {cur && profile ? (
        <section aria-labelledby="nu" className={`mt-6 ${PANEL}`}>
          {/* The block is headed by the finding (the evening–night gap), with the nettarif share as its caption. */}
          <SnapshotNotice validTo={cur.validTo} later={upcoming.map((r) => ({ validFrom: r.validFrom, validTo: r.validTo, id: periodId(r) }))} />
          <DatedScript />
          <AnswerFigures profile={profile} finding as="h2" id="nu" />
          {/* Funnel 2026-11-24 (p): T5 → T2. A searcher read the two prices here but had no saving on the page: one tap to
              the home page and a scroll to "Flyt forbruget". The home page's line under the answer, from the same row as
              the figures above; the link opens the calculator with this company. */}
          <AnswerSaving
            profile={profile}
            link={
              <Link href={`/#selskab=${c.slug}&vis=flyt`} className="inline-flex min-h-11 items-center">
                Regn med dine egne tal
              </Link>
            }
          />
          <TariffChart
            profile={profile}
            spot={data.spot.zones[c.zone]}
            chargeDate={chargeDate(cur, data.asOf)}
            idPrefix="company"
            zone={c.zone}
            notes={
              <>
                <p data-testid="validity">
                  <span className="font-semibold">Tarif:</span> «{cur.note ?? cur.code}» ({cur.code}), gyldig {periodDa(cur.validFrom, cur.validTo)}.
                  {upcoming[0] && (
                    <>
                      {" "}Næste offentliggjorte tarif gælder fra {dateDa(upcoming[0].validFrom)}
                      {nextChange ? (
                        <>. {nextChange} <a href="#perioder">Se den under tariffen som offentliggjort</a>.</>
                      ) : (
                        <>: <a href="#perioder">se den under tariffen som offentliggjort</a>.</>
                      )}
                    </>
                  )}
                </p>
                <CheckLine company={c} row={cur} />
              </>
            }
          />
          <SourceLine
            kinds={["pricelist", "spot"]}
            note={`Energinets tariffer (40000, 41000) og elafgift (EA-001) fra samme prisliste. Elselskabets tillæg og abonnementer er ikke med.${
              // The saving line names an Elbil charge: its kWh source, as the calculator states it, and the spot caveat.
              answerRun(profile) ? ` ${PRESETS[0].kwhSource} Kilde: ${PRESETS[0].kwhSourceName}. Den faktiske spotpris skifter fra dag til dag.` : ""
            }`}
          />
          {/* Funnel 2026-11-24 (5): "den 2. dyreste" invites "can I switch?". It cannot be done, so the calculator's row says
              so first. Here, not in the head: there it pushed the answer figures below the first screen (1.04 at 375 × 812). */}
          <GridFixedText className="mt-6 max-w-[62ch] text-[1rem]" />
          <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-2">
            <p className="text-[1rem]">Hvad sparer du ved at flytte elbil, opvask eller vask væk fra kl. 18?</p>
            <Link href={`/#selskab=${c.slug}&vis=flyt`} className={OUTLINE_BUTTON}>
              Beregn besparelsen
            </Link>
          </div>
        </section>
      ) : (
        <>
          <p className="mt-6">Ingen C-tarif gælder pr. {dateDa(data.asOf)} i prislisten.</p>
          <SnapshotNotice />
          <DatedScript />
        </>
      )}

      <section aria-labelledby="perioder" className={`mt-6 ${PANEL}`}>
        <h2 id="perioder" className="text-[1.25rem] font-semibold">Nettarif C som offentliggjort</h2>
        <p className="mt-1 text-[0.875rem] text-muted">
          Husholdningstariffen (C-kunder, 0,4 kV), kode {c.codes.join(" og ")}. Kr./kWh ekskl. moms, præcis som offentliggjort; timer med samme pris er slået sammen.
        </p>
        <div className="mt-4 space-y-6">
          {cur && <TariffPeriod row={cur} label={`Gælder pr. ${dateDa(data.asOf)}`} checked={isChecked(c, cur)} evidence={evidence} />}
          {upcoming.slice(0, 3).map((r) => (
            <TariffPeriod key={r.validFrom + r.code} row={r} label="Kommende" checked={isChecked(c, r)} evidence={evidence} />
          ))}
        </div>
        {(upcoming.length > 3 || past.length > 0) && (
          <details className="group mt-4">
            <summary className="flex min-h-11 cursor-pointer list-none items-center gap-2 text-[1rem] text-accent [&::-webkit-details-marker]:hidden">
              <span aria-hidden="true" className="inline-block transition-transform group-open:rotate-90">▸</span>
              Flere perioder ({upcoming.length > 3 ? `${upcoming.length - 3} kommende, ` : ""}
              {past.length} tidligere)
            </summary>
            <div className="mt-2 space-y-6">
              {upcoming.slice(3).map((r) => (
                <TariffPeriod key={r.validFrom + r.code} row={r} label="Kommende" checked={isChecked(c, r)} evidence={evidence} />
              ))}
              {past.map((r) => (
                <TariffPeriod key={r.validFrom + r.code} row={r} label="Tidligere" checked={isChecked(c, r)} evidence={evidence} />
              ))}
            </div>
          </details>
        )}
        {c.extras.length > 0 && (
          <div id="andre-takster" className="mt-6 scroll-mt-4" data-testid="extras">
            <h3 className="text-[1rem] font-semibold">Andre takster i selskabets prisliste, som ikke er lagt til</h3>
            <p className="text-[0.875rem] text-muted">
              Vi ved ikke, om alle husholdninger betaler dem. Tjek selskabets eget prisblad.
            </p>
            <ul className="mt-2 space-y-1 text-[0.875rem]">
              {c.extras.map((e) => (
                <li key={e.code + e.validFrom}>
                  «{e.note ?? e.code}» ({e.code}), {periodDa(e.validFrom, e.validTo)}:{" "}
                  {extraCharges(e) ? (
                    <>
                      {runs(e.prices)
                        .map((r) => `${String(r.from).padStart(2, "0")}–${r.to === 24 ? "24" : String(r.to).padStart(2, "0")} ${published(r.price)}`)
                        .join("; ")}{" "}
                      kr./kWh
                    </>
                  ) : (
                    <span data-testid="extra-zero">0 kr./kWh i alle timer, så den ændrer ikke prisen.</span>
                  )}
                </li>
              ))}
            </ul>
          </div>
        )}
        {evidence && !evidenceShown && <p className="mt-4 text-[0.875rem] text-muted">Krydstjek: {evidence}</p>}
        <SourceLine className="sm:max-w-[32rem]" kinds={["pricelist"]} note={`Netselskab nr. ${c.number}, ${c.gln ? `GLN ${c.gln}` : "GLN ikke fundet i prislisten"}, ChargeType D03.`} />
      </section>
      </div>
    </Page>
  );
}
