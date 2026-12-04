import type { Metadata } from "next";
import Link from "next/link";
import { BackToPrice } from "@/components/BackToPrice";
import { Page } from "@/components/Site";
import { SourceLine } from "@/components/SourceLine";
import { WorkedExample, type Example } from "@/components/WorkedExample";
import { CHARGER_KW, DEFAULT_COMPANY, ELAFGIFT_2026, GRID_FIXED, MOMS_C, PRESETS, SEASONS, TIME_BANDS } from "@/lib/constants";
import { chargesOn, dayProfile, isChecked, MAX_PER_WEEK } from "@/lib/cost";
import { currentRow } from "@/lib/tariff-core.mjs";
import { data } from "@/lib/data";
import { dateDa, fixed, isoDatesDa, keepTogether, manifestPeriodDa, published } from "@/lib/format";
import { mainCompany, soleCompany } from "@/lib/meters";
import { pageMeta } from "@/lib/seo";
import { PANEL } from "@/lib/ui";

export const metadata: Metadata = pageMeta({
  title: "Metode: sådan regner Tarifspænd prisen pr. kWh | Tarifspænd",
  description: "Formel, kilder og datagrundlag: nettarif fra Energinets DataHub-prisliste, spotpris fra DayAheadPrices, Energinets tariffer, elafgift og 25 % moms.",
  path: "/metode",
});

const H2 = ({ id, children }: { id: string; children: React.ReactNode }) => (
  <h2 id={id} className="mt-12 text-[1.25rem] font-semibold leading-snug">
    {children}
  </h2>
);

export default function Metode() {
  const ch = chargesOn(data.energinet, data.asOf);
  const verified = data.companies.filter((c) => isChecked(c, currentRow(c.rows, data.asOf))).sort((a, b) => a.name.localeCompare(b.name, "da"));
  const checkedOn = [...new Set(verified.map((c) => c.crosscheck?.checkedOn).filter((d): d is string => !!d))].sort();
  // The worked example, from the same data as the home page, so a sceptic can rebuild a figure they saw: one per company
  // with a row in force, formatted here; the page shows the visitor's company, else the preset (WorkedExample).
  const examples: Example[] = data.companies.flatMap((c) => {
    const row = currentRow(c.rows, data.asOf);
    const h = row ? dayProfile(row, data.spot.zones[c.zone], data.energinet, data.asOf)[18] : null;
    if (!h || h.total === null) return [];
    return [{ slug: c.slug, name: c.name, spot: fixed(h.spot, 3), grid: published(h.grid), energinet: fixed(h.energinet, 3), elafgift: fixed(h.elafgift, 3), total: fixed(h.total) }];
  });
  const presetSlug = data.companies.find((c) => c.number === DEFAULT_COMPANY)?.slug ?? "";
  const townCount = data.manifest.find((m) => m.id === "bynavne")?.kept ?? null;
  return (
    <Page current="metode">
      <h1 className="text-[1.75rem] font-semibold leading-tight sm:text-[2.25rem]">Sådan regner vi</h1>
      <div className="mt-4 max-w-[36rem] space-y-3 text-[1rem] leading-relaxed">
        <p>
          Prisen for én kWh i en given time er summen af fem dele. Alle tal kommer fra Energinets Energi Data Service, undtagen momssatsen og antagelserne om
          forbrug nedenfor.
        </p>
      </div>
      {/* A plain contents list for a long page: four links, no numbering. */}
      <nav aria-label="På siden" className="mt-3">
        <ul className="grid grid-cols-2 gap-x-6 text-[1rem] sm:flex sm:flex-wrap">
          {[
            ["#krydstjek", "Krydstjek"],
            ["#valg", "Hvilken tarif"],
            ["#flyt", "Flyt forbruget"],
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
      <div className={`my-4 ${PANEL}`}>
        {/* The five labels are the readout's own words (v2-r2), so the formula reads like the chart's legend. */}
        <p className="max-w-none text-[1rem] font-semibold" data-testid="formula">
          Pris pr. kWh = (spotpris + nettarif + Energinet + elafgift)&nbsp;×&nbsp;1,25
        </p>
        <p className="mt-1 text-[0.875rem] text-muted">Energinet er transmissionsnettarif plus systemtarif; × 1,25 lægger 25&nbsp;% moms til.</p>
        <WorkedExample examples={examples} preset={presetSlug} date={dateDa(data.asOf)} />
      </div>
      <div className="max-w-[36rem] space-y-3 text-[1rem] leading-relaxed">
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

      <H2 id="krydstjek">Krydstjek</H2>
      <div className="mt-3 max-w-[36rem] space-y-3 text-[1rem] leading-relaxed">
        {verified.length > 0 && (
          <p>
            Den gældende periode er krydstjekket mod selskabets eget prisblad ({checkedOn.map(dateDa).join(", ")}) hos{" "}
            {verified.map((c, i) => (
              <span key={c.number}>
                {i === 0 ? "" : i === verified.length - 1 ? " og " : ", "}
                <Link href={`/netselskab/${c.slug}`}>{c.name}</Link>
              </span>
            ))}
            .
          </p>
        )}
        <p>
          Et krydstjek gælder én periode og de 24 timepriser, vi sammenlignede. Ændrer DataHub prisen, eller træder en ny periode i kraft, vises perioden med mærket
          «Ikke krydstjekket mod selskabets prisblad», indtil den er tjekket igen. Det gælder også alle andre selskaber.
        </p>
      </div>
      <H2 id="valg">Hvilken tarif er husholdningens?</H2>
      <div className="mt-3 max-w-[36rem] space-y-3 text-[1rem] leading-relaxed">
        <p>
          Hvert netselskab har mange takster i prislisten. Vi har gennemgået teksterne (Note og Description) og valgt husholdningstariffen, typisk «Nettarif C». Koden
          står ved hver tabel på selskabets side. Ved hver opdatering melder scriptet nye koder, der ligner en C-tarif.
        </p>
        <p>
          En tarif gælder fra «gyldig fra» og til, men ikke med, «gyldig til». Dækker flere rækker samme dag, gælder den nyeste. Tariffer kan være startet i et tidligere år.
        </p>
        <p>
          Kommunehjælpen viser, hvilke netselskaber der har forbrugsmålere i kommunen (DatahubMeasuringPointStatistics, {isoDatesDa(data.kommuner.month)}). Har kun ét
          netselskab målere i kommunen, siger hjælperen, at det er dit, hvis du bor der (det gælder{" "}
          {data.kommuner.list.filter((k) => soleCompany(k) !== null).length} af de {data.kommuner.list.length} kommuner). Har ét netselskab over 99 % af målerne,
          siger den, at det næsten sikkert er dit (det gælder {data.kommuner.list.filter((k) => mainCompany(k) !== null).length} kommuner). Har flere
          netselskaber tilsammen over 99 % af målerne, og rykker selskaber med under 1 % på prisspændet, vises forskellen først mellem dem med over 99 % og
          derefter for hele listen. Ellers afgør den ikke dit
          netselskab; brug adressesøgningen hos Green Power Denmark.
        </p>
        <p>
          Skriver du en by, der ikke er navnet på en kommune, i feltet «Dit netselskab», tilbyder feltet byens kommune ud fra Danmarks Statistiks liste over byområder
          (BY1{townCount ? `, ${townCount.toLocaleString("da-DK")} byer` : ""}). Kun hele bynavnet tæller. Findes byen i flere kommuner,
          tilbydes de alle. Byen afgør ikke netselskabet, den åbner kun kommunehjælpen.
        </p>
      </div>

      <H2 id="flyt">Flyt forbruget</H2>
      <div className="mt-3 max-w-[36rem] space-y-3 text-[1rem] leading-relaxed">
        <ul className="list-disc space-y-1 pl-5">
          <li>En opgave bruger et antal kWh fordelt ligeligt over et helt antal timer.</li>
          <li>
            Vi sammenligner den starttid, du vælger (forvalgt kl. 18, midt i spidslasten), med den starttid, der giver den laveste pris på samme repræsentative døgn (timer efter midnat regnes på samme døgn).
          </li>
          <li>
            Besparelsen over de næste 52 uger regnes dag for dag: gangene om ugen (højst {MAX_PER_WEEK}, for en dag har kun én gang den valgte starttid) fordeles jævnt over ugens syv dage, og hver dag får besparelsen med den nettarif,
            der er offentliggjort for netop den dag. Spotgennemsnittet er det samme for alle dage.
          </li>
          <li>
            Dage uden offentliggjort tarif tæller ikke med; så skriver vi «over de næste N uger» (eller dage) i stedet for «om året». Er der et hul i de offentliggjorte
            dage, skriver vi antallet af dage og datoerne i stedet for «de næste».
          </li>
          <li>
            Vælger du den anden sæson på forsiden, tæller perioden kun de dage, hvor den tarif gælder, så besparelsen pr. gang og beløbet for perioden hører til
            samme tarif.
          </li>
          <li>
            Elbil: skriver du flere kWh, end en {CHARGER_KW}{"\u00a0"}kW-lader når på forvalgets timer, regner vi med det antal hele timer, ladningen tager (antagelse).
          </li>
        </ul>
      </div>

      <H2 id="konstanter">Konstanter og antagelser</H2>
      <p className="mt-2 text-[0.875rem] text-muted">Tal, der ikke kommer fra de hentede data. Hver har en kilde og en dato for kontrol.</p>
      {/* One panel with hairline rows (not a stack of cards): label and value at body size, the source on a muted line. */}
      <ul
        className="-mx-4 mt-3 divide-y divide-border border-y border-border bg-surface px-4 sm:mx-0 sm:rounded-[10px] sm:border sm:px-6"
        data-testid="constants"
      >
        {[MOMS_C, ELAFGIFT_2026, TIME_BANDS, SEASONS, GRID_FIXED].map((c) => (
          <li key={c.label} className="py-3">
            <p className="text-[1rem]">
              <strong className="font-semibold">{c.label}</strong>
              {typeof c.value === "number" ? <>: {c === MOMS_C ? `${published(c.value * 100)}\u00a0%` : `${published(c.value)}\u00a0kr./kWh`}</> : null}
              {Array.isArray(c.value) ? <>: {c.value.map((b) => `${b.name} ${b.hours}`).join(", ")}</> : null}
              {typeof c.value === "string" ? <>: {c.value}</> : null}
            </p>
            <p className="mt-1 text-[0.875rem] text-muted">
            {keepTogether(/[.»]$/.test(c.source) ? c.source : `${c.source}.`)}{" "}
            <a href={c.url} target="_blank" rel="noopener noreferrer" aria-label={`Kilde for ${c.label}`}>
              Kilde
            </a>
            , kontrolleret {dateDa(c.verifiedOn)}.
            </p>
          </li>
        ))}
        {PRESETS.map((p) => (
          <li key={p.id} className="py-3">
            <p className="text-[1rem]">
              <strong className="font-semibold">{p.label}</strong>: {published(p.kwh)} kWh over {p.hours} {p.hours === 1 ? "time" : "timer"}, {p.perWeek} gange om ugen.
            </p>
            <p className="mt-1 text-[0.875rem] text-muted">
            {keepTogether(`${p.kwhSource} ${p.assumption.replace(" Ret tallene ovenfor.", "")}`)}{" "}
            {p.kwhUrl && (
              <a href={p.kwhUrl} target="_blank" rel="noopener noreferrer" aria-label={`Kilde for ${p.label}`}>
                Kilde
              </a>
            )}
            {p.kwhUrl ? ", k" : "K"}ontrolleret {dateDa(p.verifiedOn)}.
            </p>
          </li>
        ))}
      </ul>

      <H2 id="kilder">Datakilder</H2>
      <div className={`mt-3 ${PANEL}`}>
        <table className="manifest w-full text-left text-[0.875rem]" data-testid="manifest">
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
        <p className="mt-3 mb-2 text-[0.875rem] leading-relaxed text-muted">
          Licensens foreslåede kildeangivelse: «{data.licence.attribution}» Tarifspænd er et uafhængigt værktøj og er ikke godkendt af eller tilknyttet Energinet eller netselskaberne. Data vises, som de er
          offentliggjort, uden garanti.
        </p>
        {/* The page's one Kilde line closes the panel it describes (it stood on bare paper below it). */}
        <SourceLine kinds={["pricelist", "spot", "companies", "kommuner", "kommunenavne", "bynavne"]} />
      </div>
      {data.sample && <p className="mt-2 font-semibold text-warn">Siden viser eksempeldata, ikke rigtige tal.</p>}
      <p className="mt-6 text-[1rem]">
        {/* Names and carries the company the visitor came from ("Sådan regner vi" on the home page), as on the ranking. */}
        <BackToPrice companies={data.companies.map((c) => ({ slug: c.slug, name: c.name }))} className="inline-flex min-h-11 items-center" />
      </p>
    </Page>
  );
}
