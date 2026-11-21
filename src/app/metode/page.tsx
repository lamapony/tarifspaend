import type { Metadata } from "next";
import Link from "next/link";
import { Page } from "@/components/Site";
import { SourceLine } from "@/components/SourceLine";
import { ELAFGIFT_2026, MOMS_C, PRESETS, SEASONS, TIME_BANDS } from "@/lib/constants";
import { chargesOn, isChecked } from "@/lib/cost";
import { currentRow } from "@/lib/tariff-core.mjs";
import { data } from "@/lib/data";
import { dateDa, isoDatesDa, manifestPeriodDa, published } from "@/lib/format";
import { pageMeta } from "@/lib/seo";

export const metadata: Metadata = pageMeta({
  title: "Metode: sådan regner Tarifspænd prisen pr. kWh | Tarifspænd",
  description: "Formel, kilder og datagrundlag: nettarif fra Energinets DataHub-prisliste, spotpris fra DayAheadPrices, Energinets tariffer, elafgift og 25 % moms.",
  path: "/metode",
});

const H2 = ({ id, children }: { id: string; children: React.ReactNode }) => (
  <h2 id={id} className="mt-10 text-[20px] font-semibold">
    {children}
  </h2>
);

export default function Metode() {
  const ch = chargesOn(data.energinet, data.asOf);
  const verified = data.companies.filter((c) => isChecked(c, currentRow(c.rows, data.asOf))).sort((a, b) => a.name.localeCompare(b.name, "da"));
  const checkedOn = [...new Set(verified.map((c) => c.crosscheck?.checkedOn).filter((d): d is string => !!d))].sort();
  return (
    <Page current="metode">
      <h1 className="text-[28px] font-semibold leading-tight tracking-tight sm:text-[36px]">Sådan regner vi</h1>
      <div className="mt-4 max-w-[36rem] space-y-3 text-[16px] leading-relaxed">
        <p>
          Prisen for én kWh i en given time er summen af fem dele. Alle tal kommer fra Energinets Energi Data Service, undtagen momssatsen og antagelserne om
          forbrug nedenfor.
        </p>
      </div>
      {/* A plain contents list for a long page: four links, no numbering. */}
      <nav aria-label="På siden" className="mt-3">
        <ul className="grid grid-cols-2 gap-x-5 text-[16px] sm:flex sm:flex-wrap">
          {[
            ["#flyt", "Flyt forbruget"],
            ["#valg", "Hvilken tarif"],
            ["#konstanter", "Konstanter"],
            ["#kilder", "Datakilder"],
          ].map(([href, label]) => (
            <li key={href}>
              <a href={href} className="flex min-h-11 items-center">
                {label}
              </a>
            </li>
          ))}
        </ul>
      </nav>
      {/* The formula is a panel like the other panels: full column width, full-bleed on phones. */}
      <p
        className="-mx-4 my-4 max-w-none border-y border-border bg-surface px-4 py-4 text-[16px] font-semibold sm:mx-0 sm:rounded-[10px] sm:border sm:px-5"
        data-testid="formula"
      >
        Pris pr. kWh = (spotpris + nettarif + transmissionsnettarif + systemtarif + elafgift)&nbsp;×&nbsp;1,25
      </p>
      <div className="max-w-[36rem] space-y-3 text-[16px] leading-relaxed">
        <ul className="list-disc space-y-1 pl-5">
          <li>
            <strong>Nettarif:</strong> netselskabets tarif for husholdninger (C-kunder, 0,4 kV) for hver af døgnets 24 timer, fra DataHub-prislisten (ChargeType D03).
            Hvis kun første time har en pris, gælder den hele døgnet, som datasættet foreskriver.
          </li>
          <li>
            <strong>Spotpris:</strong> gennemsnittet af day-ahead-prisen for selskabets elspotområde (DK1 eller DK2) i hver klokketime over {dateDa(data.spot.from)} til{" "}
            {dateDa(data.spot.to)}. Først gennemsnit pr. dag og time, derefter over dagene, så hver dag vejer lige meget. Det er et dateret øjebliksbillede, ikke dagens pris.
          </li>
          <li>
            <strong>Energinet:</strong> transmissionsnettarif (40000) <span data-figure="c-40000">{published(ch.transmission)}</span>&nbsp;kr./kWh og systemtarif (41000){" "}
            <span data-figure="c-41000">{published(ch.system)}</span>&nbsp;kr./kWh pr. {dateDa(data.asOf)}. For en kommende tarif bruges Energinets satser på tariffens startdato.
          </li>
          <li>
            <strong>Elafgift:</strong> DataHub-taksten EA-001, <span data-figure="c-ea001">{published(ch.elafgift)}</span>&nbsp;kr./kWh pr. {dateDa(data.asOf)}. Krydstjekket mod
            Skattestyrelsen (se konstanter).
          </li>
          <li>
            <strong>Moms:</strong> 25&nbsp;% af summen.
          </li>
        </ul>
        <p>
          <strong>Ikke med:</strong> elselskabets eget tillæg pr. kWh, abonnementer (netselskabets og Energinets), gebyrer, rabatordninger og særlige tariffer for
          egenproducenter, elvarme over 4.000&nbsp;kWh, B- og A-kunder. Din faktiske regning er derfor højere.
        </p>
      </div>

      <H2 id="flyt">Flyt forbruget</H2>
      <div className="mt-3 max-w-[36rem] space-y-3 text-[16px] leading-relaxed">
        <ul className="list-disc space-y-1 pl-5">
          <li>En opgave bruger et antal kWh fordelt ligeligt over et helt antal timer.</li>
          <li>
            Vi sammenligner start kl. 18 med den starttid, der giver den laveste pris på samme repræsentative døgn (timer efter midnat regnes på samme døgn).
          </li>
          <li>
            Besparelsen over de næste 52 uger regnes dag for dag: gangene om ugen fordeles jævnt over ugens syv dage, og hver dag får besparelsen med den nettarif,
            der er offentliggjort for netop den dag. Spotgennemsnittet er det samme for alle dage.
          </li>
          <li>
            Dage uden offentliggjort tarif tæller ikke med; så skriver vi «over de næste N uger» (eller dage) i stedet for «om året». Er der et hul i de offentliggjorte
            dage, skriver vi antallet af dage og datoerne i stedet for «de næste».
          </li>
        </ul>
      </div>

      <H2 id="valg">Hvilken tarif er husholdningens?</H2>
      <div className="mt-3 max-w-[36rem] space-y-3 text-[16px] leading-relaxed">
        <p>
          Hvert netselskab har mange takster i prislisten. Vi har gennemgået teksterne (Note og Description) og valgt husholdningstariffen, typisk «Nettarif C». Koden
          står ved hver tabel på selskabets side. Ved hver opdatering melder scriptet nye koder, der ligner en C-tarif.
        </p>
        <p>
          En tarif gælder fra «gyldig fra» og til, men ikke med, «gyldig til». Dækker flere rækker samme dag, gælder den nyeste. Tariffer kan være startet i et tidligere år.
        </p>
        {verified.length > 0 && (
          <>
            <p>Den gældende periode er krydstjekket mod selskabets eget prisblad ({checkedOn.map(dateDa).join(", ")}) hos:</p>
            <ul className="list-disc pl-5">
              {verified.map((c) => (
                <li key={c.number}>
                  <Link href={`/netselskab/${c.slug}`} className="inline-flex min-h-11 items-center">
                    {c.name}
                  </Link>
                </li>
              ))}
            </ul>
          </>
        )}
        <p>
          Et krydstjek gælder én periode og de 24 timepriser, vi sammenlignede. Ændrer DataHub prisen, eller træder en ny periode i kraft, vises perioden med mærket
          «Ikke krydstjekket mod selskabets prisblad», indtil den er tjekket igen. Det gælder også alle andre selskaber.
        </p>
        <p>
          Kommunehjælpen viser, hvilke netselskaber der har forbrugsmålere i kommunen (DatahubMeasuringPointStatistics, {isoDatesDa(data.kommuner.month)}). Den afgør ikke dit
          netselskab; brug adressesøgningen hos Green Power Denmark.
        </p>
      </div>

      <H2 id="konstanter">Konstanter og antagelser</H2>
      <p className="mt-2 text-[14px] text-muted">Tal, der ikke kommer fra de hentede data. Hver har en kilde og en dato for kontrol.</p>
      {/* One panel with hairline rows (not a stack of cards): label and value at body size, the source on a muted line. */}
      <ul
        className="-mx-4 mt-3 divide-y divide-border border-y border-border bg-surface px-4 sm:mx-0 sm:rounded-[10px] sm:border sm:px-5"
        data-testid="constants"
      >
        {[MOMS_C, ELAFGIFT_2026, TIME_BANDS, SEASONS].map((c) => (
          <li key={c.label} className="py-3">
            <p className="text-[16px]">
              <strong className="font-semibold">{c.label}</strong>
              {typeof c.value === "number" ? <>: {c === MOMS_C ? `${published(c.value * 100)}\u00a0%` : `${published(c.value)}\u00a0kr./kWh`}</> : null}
              {Array.isArray(c.value) ? <>: {c.value.map((b) => `${b.name} ${b.hours}`).join(", ")}</> : null}
              {typeof c.value === "string" ? <>: {c.value}</> : null}
            </p>
            <p className="mt-1 text-[14px] text-muted">
            {/[.»]$/.test(c.source) ? c.source : `${c.source}.`}{" "}
            <a href={c.url} target="_blank" rel="noopener noreferrer">
              Kilde
            </a>
            , kontrolleret {dateDa(c.verifiedOn)}.
            </p>
          </li>
        ))}
        {PRESETS.map((p) => (
          <li key={p.id} className="py-3">
            <p className="text-[16px]">
              <strong className="font-semibold">{p.label}</strong>: {published(p.kwh)} kWh over {p.hours} {p.hours === 1 ? "time" : "timer"}, {p.perWeek} gange om ugen.
            </p>
            <p className="mt-1 text-[14px] text-muted">
            {p.kwhSource} {p.assumption.replace(" Ret tallene ovenfor.", "")}{" "}
            {p.kwhUrl && (
              <a href={p.kwhUrl} target="_blank" rel="noopener noreferrer">
                Kilde
              </a>
            )}
            {p.kwhUrl ? ", k" : "K"}ontrolleret {dateDa(p.verifiedOn)}.
            </p>
          </li>
        ))}
      </ul>

      <H2 id="kilder">Datakilder</H2>
      <div className="-mx-4 mt-3 border-y border-border bg-surface px-4 py-2 sm:mx-0 sm:rounded-[10px] sm:border sm:px-5">
        <table className="manifest w-full text-left text-[14px]" data-testid="manifest">
          <caption className="sr-only">Datakilder med udgiver, periode, hentetidspunkt og antal rækker</caption>
          <thead>
            <tr className="border-b border-border text-muted max-sm:sr-only">
              <th scope="col" className="py-1 pr-3 font-normal">Datasæt</th>
              <th scope="col" className="pr-3 font-normal">Periode og hentet</th>
              <th scope="col" className="text-right font-normal">Rækker</th>
            </tr>
          </thead>
          <tbody>
            {data.manifest.map((m) => (
              <tr key={m.id} className="border-b border-border align-top last:border-0">
                <td className="py-2 pr-3">
                  <a href={m.url} target="_blank" rel="noopener noreferrer">
                    {m.dataset}
                  </a>
                  <span className="block text-muted">
                    {m.publisher}. Licens:{" "}
                    <a href={m.licenceUrl} target="_blank" rel="noopener noreferrer">
                      {m.licence}
                    </a>
                  </span>
                </td>
                <td className="py-2 pr-3" data-label="Periode">
                  {manifestPeriodDa(m.period)}
                  <span className="block text-muted">hentet {dateDa(m.fetchedAt).replace(/ /g, "\u00a0")}</span>
                </td>
                <td className="whitespace-nowrap py-2 text-right" data-label="Rækker">
                  {m.rows.toLocaleString("da-DK")}
                  <span className="block text-muted">{m.kept.toLocaleString("da-DK")} brugt</span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        <p className="mt-3 mb-2 text-[14px] leading-relaxed text-muted">
          Licensens foreslåede kildeangivelse: «{data.licence.attribution}» Tarifspænd er et uafhængigt værktøj og er ikke godkendt af eller tilknyttet Energinet eller netselskaberne. Data vises, som de er
          offentliggjort, uden garanti.
        </p>
      </div>
      {data.sample && <p className="mt-2 font-semibold text-warn">Siden viser eksempeldata, ikke rigtige tal.</p>}
      <SourceLine kinds={["pricelist", "spot", "companies", "kommuner", "kommunenavne"]} />
    </Page>
  );
}
