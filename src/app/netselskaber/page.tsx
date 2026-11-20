import type { Metadata } from "next";
import Link from "next/link";
import { Page } from "@/components/Site";
import { SnapshotNotice } from "@/components/SnapshotNotice";
import { SourceLine } from "@/components/SourceLine";
import { isChecked, leaderboard } from "@/lib/cost";
import { data } from "@/lib/data";
import { dateDa, lastDayDa, published } from "@/lib/format";

export const metadata: Metadata = {
  title: "Nettarif for alle netselskaber: billigst og dyrest kl. 18 | Tarifspænd",
  description: `Alle ${data.companies.length} danske netselskaber rangeret efter nettariffen for husholdninger kl. 18 og kl. 02, gældende ${dateDa(data.asOf)}. Fra Energinets DataHub-prisliste.`,
  alternates: { canonical: "/netselskaber" },
};

export default function Leaderboard() {
  const lb = leaderboard(data.companies, data.asOf);
  const ranked = lb.filter((x) => x.status === "ranked").length;
  return (
    <Page>
      <h1 className="text-[28px] font-semibold leading-tight tracking-tight sm:text-[36px]">Nettarif kl. 18 hos alle netselskaber</h1>
      <p className="mt-3 text-[16px] leading-relaxed text-muted">
        Husholdningstariffen (C-kunder) gældende {dateDa(data.asOf)}, i kr. pr. kWh ekskl. moms, som offentliggjort. Nr. 1 har den laveste nettarif kl. 18–19.
        Kl. 18 ligger i spidslast for de fleste selskaber. Spotpris, Energinet, elafgift og moms er ens for alle selskaber i samme område og er ikke med her.
      </p>
      <SnapshotNotice expiries={lb.filter((x) => x.row).map((x) => x.row!.validTo)} />
      <section aria-labelledby="liste" className="mt-6 rounded-[10px] border border-border bg-surface p-2 sm:p-6">
        <h2 id="liste" className="sr-only">Rangliste</h2>
        <table className="w-full text-[14px] sm:text-[16px]" data-testid="leaderboard">
          <caption className="sr-only">Netselskaber efter nettarif kl. 18, laveste først</caption>
          <thead>
            <tr className="border-b border-border text-left text-[14px] text-muted">
              <th scope="col" className="py-2 pr-2 font-normal">Nr.</th>
              <th scope="col" className="font-normal">Netselskab</th>
              <th scope="col" className="text-right font-normal">Kl. 18</th>
              <th scope="col" className="pl-2 text-right font-normal">Kl. 02</th>
            </tr>
          </thead>
          <tbody>
            {lb.map((x) => {
              const short = x.row?.validTo ? (Date.parse(x.row.validTo) - Date.parse(x.row.validFrom)) / 86_400_000 <= 14 : false;
              return (
                <tr key={x.company.number} className="border-b border-border align-top last:border-0" data-company={x.company.number}>
                  <td className="py-2 pr-2">{x.status === "ranked" ? x.rank : "–"}</td>
                  <td className="py-2 [overflow-wrap:anywhere]">
                    <Link href={`/netselskab/${x.company.slug}`} className="flex min-h-11 items-center">
                      {x.company.name}
                    </Link>
                    <span className="block text-[12px] text-muted">
                      {x.company.zone}
                      {x.flat && ". Flad tarif: samme nettarif hele døgnet, så flytning sparer kun på spotprisen"}
                      {short && x.row && `. Gælder kun til og med ${lastDayDa(x.row.validTo)}`}
                      {x.status === "zero" && ". Prislisten viser 0,00 i alle timer. Ikke rangeret"}
                      {x.status === "missing" && ". Ingen gældende tarif. Ikke rangeret"}
                      {!isChecked(x.company, x.row) && ". Ikke krydstjekket mod selskabets prisblad"}
                    </span>
                  </td>
                  <td className="py-2 text-right">
                    <span data-figure="peak">{published(x.peak)}</span>
                  </td>
                  <td className="py-2 pl-2 text-right">
                    <span data-figure="night">{published(x.night)}</span>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
        <p className="mt-3 text-[12px] text-muted">
          {ranked} selskaber er rangeret. Selskaber med flad tarif ser billige ud kl. 18, men er dyre om natten. Nogle selskaber har ekstra takster (fx regional
          nettarif eller rabat), som ikke er med her; de står på selskabets side.
        </p>
        <SourceLine kinds={["pricelist", "companies"]} />
      </section>
    </Page>
  );
}
