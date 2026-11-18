import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { CompanyFlags } from "@/components/CompanyFlags";
import { Page } from "@/components/Site";
import { SourceLine } from "@/components/SourceLine";
import { TariffChart } from "@/components/TariffChart";
import { TariffPeriod, runs } from "@/components/TariffTable";
import { dayProfile, leaderboard } from "@/lib/cost";
import { companyBySlug, data } from "@/lib/data";
import { dateDa, fixed, lastDayDa, published } from "@/lib/format";
import { currentRow, hourlyPrices } from "@/lib/tariff-core.mjs";

export const dynamicParams = false;
export function generateStaticParams() {
  return data.companies.map((c) => ({ slug: c.slug }));
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const c = companyBySlug((await params).slug);
  if (!c) return {};
  const cur = currentRow(c.rows, data.asOf);
  const h = cur ? hourlyPrices(cur.prices) : null;
  const peak = h?.[18] ?? null;
  return {
    title: `${c.name}: nettarif og vintertarif time for time | Tarifspænd`,
    description: `${c.name} nettarif for husholdninger (C-kunder) gældende ${dateDa(data.asOf)}${peak !== null ? `: ${published(peak)} kr./kWh kl. 18 ekskl. moms` : ""}. Alle 24 timer, vinter- og sommertarif, pris pr. kWh inkl. spot, elafgift og moms.`,
    alternates: { canonical: `/netselskab/${c.slug}` },
  };
}

export default async function CompanyPage({ params }: { params: Promise<{ slug: string }> }) {
  const c = companyBySlug((await params).slug);
  if (!c) notFound();
  const cur = currentRow(c.rows, data.asOf);
  const lb = leaderboard(data.companies, data.asOf);
  const me = lb.find((x) => x.company.number === c.number);
  const ranked = lb.filter((x) => x.status === "ranked").length;
  const profile = cur ? dayProfile(cur, data.spot.zones[c.zone], data.energinet, data.asOf) : null;
  const others = c.rows.filter((r) => r !== cur);

  return (
    <Page>
      <p className="text-[14px]">
        <Link href="/netselskaber">Alle netselskaber</Link>
      </p>
      <h1 className="mt-2 text-[28px] font-semibold leading-tight tracking-tight sm:text-[36px]">{c.name}: nettarif time for time</h1>
      <p className="mt-2 text-[16px] text-muted">
        Netselskab nr. {c.number}, GLN {c.gln}, elspotområde {c.zone} ({c.zone === "DK1" ? "Vestdanmark" : "Østdanmark"}).
      </p>
      <CompanyFlags company={c} />

      {cur && profile ? (
        <section aria-labelledby="nu" className="mt-6 rounded-[10px] border border-border bg-surface p-4 sm:p-6">
          <h2 id="nu" className="text-[20px] font-semibold">Pris pr. kWh i dag, time for time</h2>
          <p className="mt-1 text-[14px] text-muted">
            Tarif {cur.code} gyldig {dateDa(cur.validFrom)} til og med {lastDayDa(cur.validTo)}.{" "}
            {me?.status === "ranked" ? (
              <>
                Nettariffen kl. 18 er nr. <span data-figure="rank">{me.rank}</span> af {ranked}, hvor nr. 1 er lavest (
                <Link href="/netselskaber">se listen</Link>).
              </>
            ) : (
              "Selskabet er ikke rangeret, se forklaringen ovenfor."
            )}
          </p>
          <dl className="mt-4 grid grid-cols-2 gap-3">
            {[18, 2].map((h) => (
              <div key={h} className="rounded-[10px] bg-background p-3">
                <dt className="text-[14px] text-muted">Kl. {String(h).padStart(2, "0")}, i alt inkl. moms</dt>
                <dd className="text-[28px] font-semibold leading-tight">
                  {fixed(profile[h].total)} <span className="text-[16px] font-normal">kr./kWh</span>
                </dd>
              </div>
            ))}
          </dl>
          <TariffChart profile={profile} spot={data.spot.zones[c.zone]} idPrefix="company" />
          <SourceLine kinds={["pricelist", "spot"]} note={`Spotprisen er et dateret gennemsnit for ${c.zone}, ikke dagens pris. Elselskabets tillæg og abonnementer er ikke med.`} />
        </section>
      ) : (
        <p className="mt-6">Ingen C-tarif gælder pr. {dateDa(data.asOf)} i prislisten.</p>
      )}

      <section aria-labelledby="perioder" className="mt-8">
        <h2 id="perioder" className="text-[20px] font-semibold">Nettarif C som offentliggjort</h2>
        <p className="mt-1 text-[14px] text-muted">
          Husholdningstariffen (C-kunder, 0,4 kV) med de koder, vi har gennemgået: {c.codes.join(", ")}. Timer med samme pris er slået sammen; intet er afrundet.
        </p>
        <div className="mt-4 space-y-3">
          {cur && <TariffPeriod row={cur} label="Gælder nu" />}
          {others.map((r) => (
            <TariffPeriod key={r.validFrom + r.code} row={r} label={r.validFrom > data.asOf ? "Kommende" : "Tidligere"} />
          ))}
        </div>
        {c.extras.length > 0 && (
          <div className="mt-6">
            <h3 className="text-[16px] font-semibold">Andre takster i selskabets prisliste, som ikke er lagt til</h3>
            <p className="text-[14px] text-muted">
              Vi ved ikke, om alle husholdninger betaler dem. Tjek selskabets eget prisblad.
            </p>
            <ul className="mt-2 space-y-1 text-[14px]">
              {c.extras.map((e) => (
                <li key={e.code + e.validFrom}>
                  «{e.note ?? e.code}» ({e.code}), {dateDa(e.validFrom)} til og med {lastDayDa(e.validTo)}:{" "}
                  {runs(e.prices)
                    .map((r) => `${String(r.from).padStart(2, "0")}–${r.to === 24 ? "24" : String(r.to).padStart(2, "0")} ${published(r.price)}`)
                    .join("; ")}{" "}
                  kr./kWh
                </li>
              ))}
            </ul>
          </div>
        )}
        {c.crosscheck?.result && <p className="mt-4 text-[14px] text-muted">Krydstjek: {c.crosscheck.result}</p>}
        <SourceLine kinds={["pricelist"]} note={`GLN ${c.gln}, ChargeType D03.`} />
      </section>
    </Page>
  );
}
