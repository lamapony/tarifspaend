import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { AnswerFigures } from "@/components/AnswerFigures";
import { CheckLine, CompanyFlags } from "@/components/CompanyFlags";
import { Page } from "@/components/Site";
import { SnapshotNotice } from "@/components/SnapshotNotice";
import { SourceLine } from "@/components/SourceLine";
import { TariffChart } from "@/components/TariffChart";
import { TariffPeriod, runs } from "@/components/TariffTable";
import { chargeDate, dayProfile, isChecked, leaderboard } from "@/lib/cost";
import { companyBySlug, data } from "@/lib/data";
import { dateDa, periodDa, published } from "@/lib/format";
import { currentRow, hourlyPrices, seasonOf } from "@/lib/tariff-core.mjs";
import { pageMeta } from "@/lib/seo";

export const dynamicParams = false;
export function generateStaticParams() {
  return data.companies.map((c) => ({ slug: c.slug }));
}

/** The rank in the words people use: "den 3. dyreste" in the dearer half, "den 4. billigste" in the cheaper half. */
function rankWords(rank: number, of: number) {
  if (rank === 1) return "den billigste";
  if (rank === of) return "den dyreste";
  return rank > of / 2 ? `den ${of - rank + 1}. dyreste` : `den ${rank}. billigste`;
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
  return pageMeta({
    title: companyTitle(c.name),
    description: `${c.name} nettarif for husholdninger (C-kunder) gældende ${dateDa(data.asOf)}${peak !== null ? `: ${published(peak)} kr./kWh kl. 18 ekskl. moms` : ""}. Alle 24 timer${seasonsText(c.rows)}, pris pr. kWh inkl. spot, elafgift og moms.`,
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
  // The recorded cross-check result sits under the one period it was made for; if no listed period is that period any
  // more (re-priced or ended), it falls back to the end of the section, as before.
  const evidence = c.crosscheck?.result ?? null;
  const evidenceShown = evidence !== null && [cur, ...upcoming, ...past].some((r) => r && isChecked(c, r));

  return (
    <Page current="netselskaber" wide>
      <p className="text-[14px]">
        <Link href="/netselskaber" className="inline-flex min-h-11 items-center">
          Alle netselskaber
        </Link>
      </p>
      <h1 className="mt-2 text-[28px] font-semibold leading-tight tracking-tight sm:text-[36px]">{c.name}</h1>
      {me?.status === "ranked" ? (
        // Body size: the rank and the nettarif it ranks by are two plain sentences, so the chart's two full-price figures
        // stay the first figures on the page (paired critic, round 2).
        <p className="mt-3 text-[16px]">
          <span className="font-semibold">
            Nr. <span data-figure="rank">{me.rank}</span> af {ranked}
          </span>{" "}
          rangerede netselskaber kl. 18–19, {rankWords(me.rank, ranked)} (nr. 1 er billigst). Nettariffen kl. 18–19 er{" "}
          <span data-figure="peak-now" className="whitespace-nowrap">
            {published(me.peak)} kr./kWh
          </span>{" "}
          ekskl. moms.
        </p>
      ) : (
        <p className="mt-3 text-[16px]">
          {me?.status === "zero"
            ? "Ikke med i ranglisten."
            : `Selskabet er ikke med i ranglisten, fordi ingen C-tarif gælder pr. ${dateDa(data.asOf)} i prislisten.`}
        </p>
      )}
      <p className="mt-2 text-[14px] text-muted">
        Elspotområde {c.zone}, {c.zone === "DK1" ? "Vestdanmark" : "Østdanmark"}. Pr. {dateDa(data.asOf)}. <Link href="/netselskaber">Se ranglisten</Link>
        {/* On phones the published table is three screens down; from 1024 px it sits beside the chart. */}
        <span className="lg:hidden">
          {" "}eller <a href="#perioder">tariffen som offentliggjort</a>
        </span>
      </p>
      <CompanyFlags company={c} />

      {/* From 1024 px the published tariff sits beside the chart (adopted from variant B in v2-r1). */}
      <div className="lg:grid lg:grid-cols-[minmax(0,1fr)_minmax(0,26rem)] lg:items-start lg:gap-x-6">
      {cur && profile ? (
        <section aria-labelledby="nu" className="-mx-4 mt-6 border-y border-border bg-surface px-4 py-5 sm:mx-0 sm:rounded-[10px] sm:border sm:p-6">
          {/* The block is headed by the finding (the evening–night gap), with the nettarif share as its caption. */}
          <SnapshotNotice validTo={cur.validTo} nextFrom={upcoming[0]?.validFrom ?? null} />
          <AnswerFigures profile={profile} finding as="h2" id="nu" />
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
                </p>
                <CheckLine company={c} row={cur} />
              </>
            }
          />
          <SourceLine kinds={["pricelist", "spot"]} note={`Energinets tariffer (40000, 41000) og elafgift (EA-001) fra samme prisliste. Elselskabets tillæg og abonnementer er ikke med.`} />
          <div className="mt-6 flex flex-wrap items-center gap-x-4 gap-y-2">
            <p className="text-[16px]">Hvad sparer du ved at flytte elbil, opvask eller vask væk fra kl. 18?</p>
            <Link
              href={`/#selskab=${c.slug}`}
              className="inline-flex min-h-11 items-center rounded-full border border-accent px-5 text-[16px] font-semibold text-accent no-underline hover:bg-accent-soft"
            >
              Beregn besparelsen
            </Link>
          </div>
        </section>
      ) : (
        <>
          <p className="mt-6">Ingen C-tarif gælder pr. {dateDa(data.asOf)} i prislisten.</p>
          <SnapshotNotice />
        </>
      )}

      <section aria-labelledby="perioder" className="-mx-4 mt-6 border-y border-border bg-surface px-4 py-5 sm:mx-0 sm:rounded-[10px] sm:border sm:p-6">
        <h2 id="perioder" className="text-[20px] font-semibold">Nettarif C som offentliggjort</h2>
        <p className="mt-1 text-[14px] text-muted">
          Husholdningstariffen (C-kunder, 0,4 kV), kode {c.codes.join(" og ")}. Kr. pr. kWh ekskl. moms, præcis som offentliggjort; timer med samme pris er slået sammen.
        </p>
        <div className="mt-4 space-y-6">
          {cur && <TariffPeriod row={cur} label={`Gælder pr. ${dateDa(data.asOf)}`} checked={isChecked(c, cur)} evidence={evidence} />}
          {upcoming.slice(0, 3).map((r) => (
            <TariffPeriod key={r.validFrom + r.code} row={r} label="Kommende" checked={isChecked(c, r)} evidence={evidence} />
          ))}
        </div>
        {(upcoming.length > 3 || past.length > 0) && (
          <details className="mt-4">
            <summary className="flex min-h-11 cursor-pointer list-none items-center gap-2 text-[16px] text-accent [&::-webkit-details-marker]:hidden">
              <span aria-hidden="true">▸</span>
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
          <div className="mt-6">
            <h3 className="text-[16px] font-semibold">Andre takster i selskabets prisliste, som ikke er lagt til</h3>
            <p className="text-[14px] text-muted">
              Vi ved ikke, om alle husholdninger betaler dem. Tjek selskabets eget prisblad.
            </p>
            <ul className="mt-2 space-y-1 text-[14px]">
              {c.extras.map((e) => (
                <li key={e.code + e.validFrom}>
                  «{e.note ?? e.code}» ({e.code}), {periodDa(e.validFrom, e.validTo)}:{" "}
                  {runs(e.prices)
                    .map((r) => `${String(r.from).padStart(2, "0")}–${r.to === 24 ? "24" : String(r.to).padStart(2, "0")} ${published(r.price)}`)
                    .join("; ")}{" "}
                  kr./kWh
                </li>
              ))}
            </ul>
          </div>
        )}
        {evidence && !evidenceShown && <p className="mt-4 text-[14px] text-muted">Krydstjek: {evidence}</p>}
        <SourceLine className="sm:max-w-[32rem]" kinds={["pricelist"]} note={`Netselskab nr. ${c.number}, ${c.gln ? `GLN ${c.gln}` : "GLN ikke fundet i prislisten"}, ChargeType D03.`} />
      </section>
      </div>
    </Page>
  );
}
