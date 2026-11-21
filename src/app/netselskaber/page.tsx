import type { Metadata } from "next";
import Link from "next/link";
import { Dec, fracLen } from "@/components/Dec";
import { Page } from "@/components/Site";
import { SnapshotNotice } from "@/components/SnapshotNotice";
import { SourceLine } from "@/components/SourceLine";
import { isChecked, leaderboard } from "@/lib/cost";
import { data } from "@/lib/data";
import { dateDa, lastDayDa, published } from "@/lib/format";
import { pageMeta } from "@/lib/seo";

export const metadata: Metadata = pageMeta({
  title: "Nettarif for alle netselskaber: billigst og dyrest kl. 18 | Tarifspænd",
  description: `Alle ${data.companies.length} danske netselskaber rangeret efter nettariffen for husholdninger kl. 18 og kl. 02, gældende ${dateDa(data.asOf)}. Fra Energinets DataHub-prisliste.`,
  path: "/netselskaber",
});

export default function Leaderboard() {
  const lb = leaderboard(data.companies, data.asOf);
  const ranked = lb.filter((x) => x.status === "ranked").length;
  const peakFrac = Math.max(0, ...lb.map((x) => fracLen(published(x.peak))));
  const nightFrac = Math.max(0, ...lb.map((x) => fracLen(published(x.night))));
  return (
    <Page current="netselskaber">
      <h1 className="text-[28px] font-semibold leading-tight tracking-tight sm:text-[36px]">Nettarif kl. 18–19 hos alle netselskaber</h1>
      <p className="mt-3 text-[16px] leading-relaxed text-muted">
        Husholdningstariffen (C-kunder) gældende {dateDa(data.asOf)}, i kr. pr. kWh ekskl. moms, som offentliggjort. Nr. 1 har den laveste nettarif kl. 18–19
        (spidslast hos de fleste).
      </p>
      <SnapshotNotice expiries={lb.filter((x) => x.row).map((x) => x.row!.validTo)} />
      <section aria-labelledby="liste" className="-mx-4 mt-6 border-y border-border bg-surface px-4 py-4 sm:mx-0 sm:rounded-[10px] sm:border sm:p-6">
        <h2 id="liste" className="sr-only">Rangliste</h2>
        {/* One labelled line per term, so the labels in the rows are explained once. */}
        <div className="space-y-1 text-[14px] leading-relaxed text-muted" data-testid="leaderboard-notes">
          <p>
            <strong className="font-semibold text-foreground">Flad tarif:</strong> samme nettarif hele døgnet, så flytning sparer kun på spotprisen. Flade tariffer ser
            billige ud kl. 18, men er dyre om natten.
          </p>
          <p>
            <strong className="font-semibold text-foreground">Krydstjekket:</strong> perioden er sammenlignet med selskabets eget prisblad; de øvrige er ikke krydstjekket.
          </p>
          <p>
            <strong className="font-semibold text-foreground">Ikke med:</strong> spot, Energinet, elafgift og moms. De er ens i samme område.
          </p>
        </div>
        <table className="mt-3 w-full text-[14px] sm:text-[16px]" data-testid="leaderboard">
          <caption className="sr-only">Netselskaber efter nettarif kl. 18–19, laveste først, kr. pr. kWh ekskl. moms</caption>
          <thead>
            <tr className="border-b border-border text-left align-bottom text-[14px] text-muted">
              <th scope="col" className="py-2 pr-2 text-right font-normal">Nr.</th>
              <th scope="col" className="py-2 font-normal">Netselskab</th>
              <th scope="col" className="whitespace-nowrap py-2 text-right font-normal">
                Kl. 18–19<span className="block text-[12px]">kr./kWh</span>
              </th>
              <th scope="col" className="whitespace-nowrap py-2 pl-5 text-right font-normal">
                Kl. 02–03<span className="block text-[12px]">kr./kWh</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {lb.map((x) => {
              const short = x.row?.validTo ? (Date.parse(x.row.validTo) - Date.parse(x.row.validFrom)) / 86_400_000 <= 14 : false;
              const notes = [
                x.flat && "Flad tarif",
                short && x.row && `Gyldig til og med ${lastDayDa(x.row.validTo)}`,
                x.status === "zero" && "Prislisten viser 0 i alle timer. Ikke rangeret",
                x.status === "missing" && "Ingen gældende tarif. Ikke rangeret",
                isChecked(x.company, x.row) && "Krydstjekket",
              ].filter(Boolean);
              return (
                <tr key={x.company.number} className="border-b border-border align-top last:border-0" data-company={x.company.number}>
                  <td className="pr-2 text-right">
                    <span className="block py-3 sm:flex sm:min-h-11 sm:items-center sm:justify-end sm:py-0">{x.status === "ranked" ? x.rank : "–"}</span>
                  </td>
                  {/* Phones: the labels under the name. From 640 px: one line per company, labels after the name. The link's hit
                      area covers the whole name cell (::after), so the row is the tap target, not just the text. */}
                  <td className="relative py-3 pr-3 [overflow-wrap:anywhere] sm:py-0">
                    <span className="sm:flex sm:min-h-11 sm:flex-wrap sm:items-center sm:gap-x-3">
                      <span>
                        <Link href={`/netselskab/${x.company.slug}`} className="after:absolute after:inset-0 after:content-['']">
                          {x.company.name}
                        </Link>{" "}
                        <span className="whitespace-nowrap text-[12px] text-muted sm:text-[14px]">{x.company.zone}</span>
                      </span>
                      {notes.length > 0 && <span className="mt-1 block text-[12px] text-muted sm:mt-0 sm:inline sm:text-[14px]">{notes.join(". ")}.</span>}
                    </span>
                  </td>
                  <td className="text-right">
                    <span className="block py-3 sm:flex sm:min-h-11 sm:items-center sm:justify-end sm:py-0">
                      <span data-figure="peak">
                        <Dec v={published(x.peak)} frac={peakFrac} />
                      </span>
                    </span>
                  </td>
                  <td className="pl-5 text-right">
                    <span className="block py-3 sm:flex sm:min-h-11 sm:items-center sm:justify-end sm:py-0">
                      <span data-figure="night">
                        <Dec v={published(x.night)} frac={nightFrac} />
                      </span>
                    </span>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
        <p className="mt-3 text-[14px] text-muted">
          {ranked} selskaber er rangeret. Nogle selskaber har ekstra takster (fx regional nettarif eller rabat), som ikke er med her; de står på selskabets side.
        </p>
        <SourceLine kinds={["pricelist", "companies"]} />
      </section>
    </Page>
  );
}
