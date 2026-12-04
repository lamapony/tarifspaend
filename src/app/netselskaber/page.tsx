import type { Metadata } from "next";
import Link from "next/link";
import { BackToPrice } from "@/components/BackToPrice";
import { DatedScript } from "@/components/DatedScript";
import { Dec, fracLen } from "@/components/Dec";
import { FindRow } from "@/components/FindRow";
import { GridFixed } from "@/components/GridFixed";
import { Page } from "@/components/Site";
import { RowNotes, SnapshotNotice } from "@/components/SnapshotNotice";
import { SourceLine } from "@/components/SourceLine";
import { extraCharges, isChecked, leaderboard, leaderboardSnippet, medianPeak } from "@/lib/cost";
import { data } from "@/lib/data";
import { dateDa, published } from "@/lib/format";
import { pageMeta } from "@/lib/seo";
import { PANEL } from "@/lib/ui";

export const metadata: Metadata = pageMeta({
  title: "Nettarif kl. 18–19 hos alle netselskaber | Tarifspænd",
  // Funnel 2026-11-24 (q): the snippet said "Alle 35 netselskaber rangeret" over a page that ranks 34, and gave a searcher
  // no figure to judge. It now leads with the H1's range, the two companies at its ends and the ranked count.
  description: leaderboardSnippet(leaderboard(data.companies, data.asOf), data.asOf),
  path: "/netselskaber",
});

export default function Leaderboard() {
  const lb = leaderboard(data.companies, data.asOf);
  const ranked = lb.filter((x) => x.status === "ranked").length;
  const peakFrac = Math.max(0, ...lb.map((x) => fracLen(published(x.peak))));
  const nightFrac = Math.max(0, ...lb.map((x) => fracLen(published(x.night))));
  // One scale for every row (the spread at a glance): 0 to the highest published value at 18 or 02.
  const scaleMax = Math.max(0, ...lb.filter((x) => x.status === "ranked").flatMap((x) => [x.peak ?? 0, x.night ?? 0]));
  const at = (v: number) => `${Math.max(0, Math.min(1, v / scaleMax)) * 100}%`;
  const rankedPeaks = lb.filter((x) => x.status === "ranked").map((x) => x.peak as number);
  const lo = Math.min(...rankedPeaks);
  const hi = Math.max(...rankedPeaks);
  // Funnel 2026-11-24 (n): the middle of the ranking, so a row can be read as above or below a typical company.
  const median = ranked > 2 ? medianPeak(rankedPeaks) : null;
  // Companies with a non-zero extra charge in DataHub (rebate, regional or transport tariff): marked per row so the
  // reader knows which rows carry an un-added charge instead of only a footnote saying "some companies".
  const extrasCount = lb.filter((x) => x.company.extras.some(extraCharges)).length;
  return (
    <Page current="netselskaber">
      {/* The finding, built from the ranked rows below (v2-r2: the label H1 left "by how much" to mental arithmetic). */}
      <h1 className="text-[1.75rem] font-semibold leading-tight sm:text-[2.25rem]">
        {ranked > 1 ? (
          <>
            Kl.{"\u00a0"}18–19 spænder nettariffen fra <span className="whitespace-nowrap">{published(lo)}</span> til{" "}
            <span className="whitespace-nowrap">{published(hi)} kr./kWh</span> blandt de {ranked} rangerede
          </>
        ) : (
          "Nettarif kl. 18–19 hos alle netselskaber"
        )}
      </h1>
      <p className="mt-2 text-[1rem] text-muted">
        Husholdningstariffen pr. {dateDa(data.asOf)}, ekskl. moms, som offentliggjort. Nr.{"\u00a0"}1 er billigst.
        {median && (
          <span data-testid="leaderboard-median">
            {" "}
            Midten (medianen) er <span className="whitespace-nowrap" data-figure="median">{median.text} kr./kWh</span>.
          </span>
        )}
      </p>
      {/* Funnel 2026-11-24 (5): a ranking invites "can I switch to nr. 1?". It cannot be done, so say it before the list and
          offer the one thing the reader can change, with the company they came with. */}
      <GridFixed companies={data.companies.map((c) => ({ slug: c.slug, name: c.name }))} className="mt-3 text-[1rem]" />
      {/* Once the visitor's date passes a listed row's end, the notice names those companies (and their rows say so). */}
      <SnapshotNotice
        ended={lb
          .filter((x) => x.row)
          .map((x) => ({
            name: x.company.name,
            slug: x.company.slug,
            validTo: x.row!.validTo,
            nextFrom: (x.row!.validTo && x.company.rows.find((r) => r.validFrom >= x.row!.validTo!)?.validFrom) || null,
          }))}
      />
      {/* Shows the notice for the visitor's date before the first paint, so it does not push the list down after mount. */}
      <DatedScript />
      <section aria-labelledby="liste" className={`mt-6 ${PANEL}`}>
        <h2 id="liste" className="sr-only">Rangliste</h2>
        {/* A direct visitor jumps to their own row instead of scrolling through every company. */}
        <FindRow
          ranked={ranked}
          rows={lb.map((x) => ({
            slug: x.company.slug,
            name: x.company.name,
            rank: x.status === "ranked" ? x.rank : null,
            peak: x.status === "ranked" ? published(x.peak) : null,
          }))}
        />
        {/* One labelled line per term, so the labels in the rows are explained once. */}
        <div className="space-y-1 text-[0.875rem] leading-relaxed text-muted" data-testid="leaderboard-notes">
          <p>
            <strong className="font-semibold">Flad tarif:</strong> samme nettarif hele døgnet, så flytning sparer kun på spotprisen. Flade tariffer ser
            billige ud kl. 18, men er dyre om natten.
          </p>
          <p>
            <strong className="font-semibold">Krydstjekket:</strong> perioden er sammenlignet med selskabets eget prisblad; de øvrige er ikke krydstjekket.
          </p>
          {extrasCount > 0 && (
            <p data-testid="extras-leaderboard-note">
              <strong className="font-semibold">Ekstra takst ikke med:</strong> prislisten har også en regional nettarif, transporttakst eller rabat for selskabet, som ikke er lagt til her; den står på selskabets side.
            </p>
          )}
          {/* Only while two ranked companies publish the same price kl. 18–19 (src/lib/cost.ts): "12, 12, 14" explained once. */}
          {lb.some((x) => x.tiedWith.length > 0) && (
            <p data-testid="rank-shared-note">
              <strong className="font-semibold">Samme nr.:</strong> samme nettarif kl.{" "}18–19 giver samme nr., og det næste nr.
              springes over.
            </p>
          )}
          <p>
            <strong className="font-semibold">Søjlen:</strong> nettariffen kl.{"\u00a0"}18–19 på én skala for alle; stregen er kl.{"\u00a0"}02–03.
          </p>
          <p>
            <strong className="font-semibold">Ikke med:</strong> spot, Energinet, elafgift og moms. De er ens i samme område.
          </p>
        </div>
        <table className="mt-3 w-full text-[0.875rem] sm:text-[1rem]" data-testid="leaderboard">
          <caption className="sr-only">Netselskaber efter nettarif kl. 18–19, laveste først, kr. pr. kWh ekskl. moms</caption>
          <thead>
            {/* The column labels stay in view while a phone scrolls through 35 rows. */}
            <tr className="border-b border-border text-left align-bottom text-[0.875rem] text-muted [&>th]:sticky [&>th]:top-0 [&>th]:z-10 [&>th]:bg-surface">
              <th scope="col" className="py-2 pr-2 text-right font-normal">Nr.</th>
              <th scope="col" className="py-2 font-normal">Netselskab</th>
              <th scope="col" className="whitespace-nowrap py-2 text-right font-normal">
                Kl. 18–19<span className="block text-[0.75rem]">kr./kWh</span>
              </th>
              <th scope="col" className="whitespace-nowrap py-2 pl-5 text-right font-normal">
                Kl. 02–03<span className="block text-[0.75rem]">kr./kWh</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {lb.map((x) => {
              const short = x.row?.validTo ? (Date.parse(x.row.validTo) - Date.parse(x.row.validFrom)) / 86_400_000 <= 14 : false;
              // The validity label sits between these two groups; it is decided on the visitor's date (RowNotes).
              const before = [x.flat && "Flad tarif"].filter((n): n is string => !!n);
              const after = [
                x.status === "zero" && "Prislisten viser 0 i alle timer. Ikke rangeret",
                x.status === "missing" && "Ingen gældende tarif. Ikke rangeret",
                x.company.extras.some(extraCharges) && "Ekstra takst ikke med",
                isChecked(x.company, x.row) && "Krydstjekket",
              ].filter((n): n is string => !!n);
              return (
                // id = the company's slug: "Se … i ranglisten" and the home page's "Sammenlign" land on this row, marked.
                <tr
                  key={x.company.number}
                  id={x.company.slug}
                  className="group scroll-mt-20 border-b border-border align-top last:border-0 target:bg-accent-soft"
                  data-company={x.company.number}
                >
                  <td className="pr-2 text-right">
                    <span className="block py-3 sm:py-2.5">{x.status === "ranked" ? x.rank : "–"}</span>
                  </td>
                  {/* Phones: the labels under the name. From 640 px: one line per company, labels after the name. The link's hit
                      area covers the whole name cell (::after), so the row is the tap target, not just the text. */}
                  <td className="relative py-3 pr-3 [overflow-wrap:anywhere] sm:py-2.5">
                    <span className="sm:flex sm:flex-wrap sm:items-baseline sm:gap-x-3">
                      <span>
                        <Link href={`/netselskab/${x.company.slug}`} prefetch={false} className="after:absolute after:inset-0 after:content-['']">
                          {x.company.name}
                        </Link>
                        {/* A no-break space ties the zone to the name's last word, so it never takes a line of its own. */}
                        {"\u00a0"}
                        <span className="whitespace-nowrap text-[0.75rem] text-muted sm:text-[0.875rem]">{x.company.zone}</span>
                      </span>
                      <RowNotes
                        before={before}
                        after={after}
                        validTo={x.row?.validTo ?? null}
                        short={short}
                        className="mt-1 block text-[0.75rem] text-muted sm:mt-0 sm:inline sm:text-[0.875rem]"
                      />
                    </span>
                    {/* The spread on one scale: the bar is the 18–19 nettarif, the tick the 02–03 one. The figures are in the
                        row's own cells, so the picture is decorative for screen readers. */}
                    {x.status === "ranked" && x.peak !== null && scaleMax > 0 && (
                      <span className="relative mt-1.5 block h-2 forced-color-adjust-none" aria-hidden="true" data-spread>
                        <span className="absolute inset-y-0 left-0 rounded-r-[3px]" style={{ width: at(x.peak), background: "var(--s-grid)" }} />
                        {x.night !== null && (
                          <span className="absolute -inset-y-0.5 w-[2px] -translate-x-1/2 bg-foreground" style={{ left: at(x.night) }} />
                        )}
                      </span>
                    )}
                    {/* Only on the marked row (:target: the visitor came from this company's home panel or page): the way
                        back to its whole price, where the eye is, above the cell's stretched link. CSS only, so it also
                        works without JavaScript and follows the hash. */}
                    <Link
                      href={`/#selskab=${x.company.slug}`}
                      prefetch={false}
                      className="relative z-[1] hidden min-h-11 items-center text-[0.875rem] group-target:inline-flex sm:text-[1rem]"
                      data-testid="row-back"
                    >
                      Hele prisen time for time<span className="sr-only"> hos {x.company.name}</span>
                    </Link>
                  </td>
                  <td className="text-right">
                    <span className="block py-3 sm:py-2.5">
                      <span data-figure="peak">
                        <Dec v={published(x.peak)} frac={peakFrac} />
                      </span>
                    </span>
                  </td>
                  <td className="pl-5 text-right">
                    <span className="block py-3 sm:py-2.5">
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
        <p className="mt-3 text-[0.875rem] text-muted">
          {ranked} selskaber er rangeret.
          {extrasCount > 0 &&
            ` De ${extrasCount} selskaber med en ekstra takst i prislisten (fx regional nettarif eller rabat) er mærket i listen; taksten står på selskabets side.`}
        </p>
        <SourceLine kinds={["pricelist", "companies"]} />
      </section>
      <p className="mt-6 text-[1rem]">
        <BackToPrice companies={data.companies.map((c) => ({ slug: c.slug, name: c.name }))} className="inline-flex min-h-11 items-center" />
      </p>
    </Page>
  );
}
