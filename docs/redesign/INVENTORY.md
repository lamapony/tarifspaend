# Inventory: every route, section, control and state

Read from the code and the built site on 2026-11-20 (round 1, base `orch/ts-mvp-review-fixes`, 91bbb59), clock pinned
to asOf 2026-11-18. A redesign round may move, restyle or reword, but never drop anything below. Each round ends with
the check at the bottom of this file.

Legend: **[fig]** shows figures from `data/` or `src/lib/constants.ts` (must sit in a block with a
`data-testid="source"` line) · **[JS]** needs JavaScript · **[no-JS]** what a visitor without JavaScript gets.

## Shared chrome (`src/components/Site.tsx`)

| Element | Contents and behaviour |
|---|---|
| Skip link | "Spring til indhold" (sr-only until focused) to `#indhold`. |
| Sample banner | Only when `data.sample`: "Eksempeldata, ikke rigtige tal" (`role=alert`, warn colours). |
| Header | Approved mark (`Mark.tsx`, 18 px) + live "Tarifspænd" linking to `/` (aria-label "Tarifspænd, forside"); nav "Netselskaber" (`/netselskaber`), "Metode" (`/metode`), each 44 px tall. Surface background, hairline under. |
| Footer | Bold "Uafhængigt værktøj. Ikke tilknyttet Energinet eller netselskaberne." (`FOOTER_DISCLAIMER`); "Tariffer pr. <asOf> fra Energinets DataHub-prisliste" + the licence line verbatim; "Ingen cookies, ingen sporing …" + link "Sådan regner vi" (`/metode`). |
| Head | Per-page title, description, canonical; OG/Twitter card (`/og.png` 1200×630); icons `icon.svg`, `icon-32/64.png`, `apple-touch-icon.png`; `theme-color` light/dark; `robots` noindex until `NEXT_PUBLIC_SITE_URL` is a real domain. |
| Files | `robots.txt` (disallow all until real domain), `sitemap.xml` (`/`, `/netselskaber`, `/metode`, 35 company pages, lastmod = asOf), `_headers` (security headers, no third-party). |
| Dark mode | Every token has a dark value (`globals.css`); mark bars switch to mid petrol. |

## `/` Home (`src/app/page.tsx`, `Explorer.tsx`)

### Intro
- H1 "Hvad koster en kWh hos dit netselskab, time for time?", lead naming the five parts and "hentet <asOf>".
- Inline script: while a `#selskab=` hash is pending the explorer is hidden (`data-hash-pending`, 3 s safety timeout).

### Pick a company [JS]
| Control | Details | States |
|---|---|---|
| "Dit netselskab" combobox (`CompanyPicker`) | ARIA 1.2 combobox, 48 px input, filters on name (æøå folded) or number; options show name + zone; ↑ ↓ Enter Esc; blur closes after 150 ms and restores the selected name | closed (shows selected name) · open list (max 18 rem, scroll) · no match "Intet netselskab matcher «…»" |
| "Ved du ikke, hvilket netselskab du har?" disclosure | text: postcode does not decide the company; link "Find netselskab ud fra adresse" (elnet.dk, new tab); "Kommune" select (98 kommuner, "Vælg kommune") | empty · result list `kommune-result`: per company name, "<n> målere (<share> %)" (or "under 1 %"), button "Vælg" (44 px) → picks company · **[fig]** source line `kommuner` + note (E17 meters, names from Danmarks Statistik) |
| URL hash | `#selskab=<slug>[&saeson=vinter|sommer]`, written with `replaceState` on every choice, read on load and on `hashchange` | unknown slug → default company (`DEFAULT_COMPANY` 791) |

### Result panel (full-bleed below 640 px) **[fig]**
- H2 company name; "<zone>, Vestdanmark/Østdanmark".
- Season toggle (radiogroup "Sæson", only if both a winter and a summer row exist): "Vinter (nu)", "Sommer (fra apr. 2027)" or "(udløbet)"; 44 px.
- `CompanyFlags` compact: `verified` "Perioden … er krydstjekket mod selskabets eget prisblad den …" or `unverified` "Ikke krydstjekket mod selskabets prisblad"; `zero` (all 0,00); `short-validity` (≤ 14 days, Aal); company `issues`.
- `no-current`: "Prislisten hentet … har ingen C-tarif for …, der gælder <date>. Tjek selskabets eget prisblad."
- `season-note` (shown row not current): "Kommende/Udløbet <sæson>tarif, gyldig fra …, med spotgennemsnittet fra … til …. Den viser forskellen i nettarif, ikke en egentlig <sæson>pris."
- The answer: two figures "Kl. 18–19, inkl. moms" and "Kl. 02–03, inkl. moms" in kr./kWh (2 decimals).
- `TariffChart`: y-axis label "kr./kWh inkl. moms", ticks, 17–21 peak band labelled "17–21", 24 stacked bars (nettarif bottom, spot, Energinet, elafgift, moms), selected hour outlined, x labels 00 06 12 17 21; bars clickable (mouse only, not the tap target).
- Selected-hour readout = legend: prev/next 44 px buttons ("Forrige time"/"Næste time"), "Kl. HH–HH" + band name (lavlast/højlast/spidslast), list "Del af prisen / kr./kWh ekskl. moms": Nettarif (published decimals, `data-figure=grid`), Spotpris gennemsnit, Energinet, Elafgift, Moms (25 %) (3 decimals), "I alt inkl. moms" (`hour-total`, 2 decimals); `aria-live=polite`.
- Spot range note for the hour ("gennemsnit over N dage …; laveste dag …, højeste …"); `elafgift-note` read from EA-001 with its period.
- Disclosure "Se alle 24 timer som tabel": 24 rows × (Kl., Nettarif, Spot, Energinet, Elafgift, Moms, I alt), peak rows shaded, note; `negative-spot-note` only if an hour has negative spot.
- `validity`: "Nettarif «note» (code), gælder nu/kommende/udløbet, gyldig <period>." + link "Alle perioder for <navn>".
- `data-age` (explorer, > 10 days after asOf): "Prislisten er N dage gammel (hentet …). Nyere tariffer er ikke med."
- Source line: DatahubPricelist (gældende asOf, hentet …); DayAheadPrices (gennemsnit from–to) + note (40000/41000/EA-001, spot is a dated average for the zone, supplier markup and subscriptions excluded).
- No published row at all: "Der findes ingen offentliggjort C-tarif for … i prislisten."

### Flyt forbruget (`MoveBlock.tsx`) **[fig]** [JS]
- H2 "Flyt forbruget væk fra kl. 18", sub "Samme forbrug kl. 18 og i den billigste time hos …, med <sæson>tariffen ovenfor."
- Preset radio chips (fieldset "Hvad vil du flytte?"): Elbil, Opvask, Vask + tørring, Varmepumpe (44 px, 2×2).
- Inputs: "kWh pr. gang" (disabled unless the preset allows editing), "Gange om ugen"; `inputMode=decimal`.
- Errors: `kwh-error` "Skriv antal kWh pr. gang som et tal over 0 og under 1.000." · `perweek-error` "Skriv antal gange om ugen som … for at se besparelsen over flere uger." (`aria-invalid`, `aria-describedby`).
- Result `move-result`: big "Du sparer X kr. pr. gang"; `year` "ca. N kr. <savingLabel>" (+ "(tarifferne er offentliggjort til og med …)" when covered days are shorter than 364) "ved N gange om ugen"; costs line "Kl. 18–20: X kr. Kl. 03–05 (billigst): Y kr."; method/assumption small print with kWh source link (FDM etc.); source line.
- `savingLabel` wording rules: "om året" only for 364 covered days; "over de næste N uger/dage"; "på N dage med offentliggjort tarif mellem … og …" with a gap.

### No-JS
The prerendered HTML shows the default company (Radius Elnet) with figures, chart, table, sources and move result for the
Elbil preset. Picker, kommune select, season toggle, prev/next and presets do nothing.

## `/netselskab/[slug]` Company page (35 pages, `src/app/netselskab/[slug]/page.tsx`)
- Back link "Alle netselskaber".
- H1 company name. Rank sentence: "Nettariffen kl. 18–19 pr. <asOf> er X kr./kWh ekskl. moms: nr. N af M netselskaber (nr. 1 er lavest)." (link to leaderboard) or "Selskabet er ikke med i ranglisten; se forklaringen nedenfor."
- Meta line: "Netselskab nr. …, GLN … (or "GLN ikke fundet i prislisten"), elspotområde DKx (…)."
- `CompanyFlags` full: verified/unverified, zero, short validity with period, extras sentence "Prislisten har også «…» …", issues.
- Section "Pris pr. kWh, time for time" **[fig]**: subtitle (code, period, spot window, parts), `SnapshotNotice` (`row-ended`: row ended + next row or "ingen nyere tarif"; or `data-age`), the two figures, `TariffChart` (same as home), link "Beregn, hvad du sparer ved at flytte elbil eller vask" (`/#selskab=<slug>`), source line.
- No row in force: "Ingen C-tarif gælder pr. <asOf> i prislisten." + notice.
- Section "Nettarif C som offentliggjort" **[fig]**: subtitle (C-kunder 0,4 kV, codes, kr. ekskl. moms, merged hours); `TariffPeriod` for "Gælder pr. <asOf>", up to 3 "Kommende"; disclosure "Flere perioder (N kommende, N tidligere)"; each period: heading with period + season, cross-check badge (period-bound), runs table "Kl. / kr./kWh ekskl. moms" (published decimals).
- "Andre takster i selskabets prisliste, som ikke er lagt til" (extras, with periods and runs) when present.
- "Krydstjek: <result>" when recorded; source line (pricelist, GLN, ChargeType D03).
- Metadata: title "<navn>: nettarif time for time | Tarifspænd" (no season), description with the 18-hour price ekskl. moms and the seasons present.

## `/netselskaber` Leaderboard
- H1 "Nettarif kl. 18 hos alle netselskaber"; lead (C-kunder, gældende asOf, ekskl. moms, nr. 1 lowest, other parts equal per zone).
- `SnapshotNotice` with `expiries` (`rows-ended`: "For N selskaber er tariffen i listen ikke længere gældende …"; or `data-age`).
- Table `leaderboard` **[fig]**: Nr., Netselskab (link, 44 px), Kl. 18, Kl. 02 (published decimals); under each name: zone, "Flad tarif …", "Gyldig til og med …" (≤ 14 days), "Prislisten viser 0,00 … Ikke rangeret", "Ingen gældende tarif. Ikke rangeret", "Ikke krydstjekket mod selskabets prisblad". Unranked rows show "–".
- Footnote: "N selskaber er rangeret …" flat-tariff caveat, extras caveat; source line (pricelist, companies).

## `/metode` Method
- H1 "Sådan regner vi"; intro; formula box (`formula`); five-part list with live Energinet/elafgift values (`c-40000`, `c-41000`, `c-ea001`); "Ikke med"; "Flyt forbruget" method.
- "Hvilken tarif er husholdningens?": code selection, validity rule, list of cross-checked companies with dates, period-bound rule, kommune helper.
- "Konstanter og antagelser" (`constants`): Moms, Elafgift 2026, Tidsperioder, Sæsoner, four presets, each with source link and "kontrolleret <dato>".
- "Datakilder" table (`manifest`): dataset (link), licence, publisher, period, fetched, rows/used.
- Licence attribution, independence line, sample warning; source line (all four kinds).

## 404 (`not-found.tsx`)
- H1 "Siden findes ikke", links to `/` and `/netselskaber`. `noindex`.

## States checklist (data-testid; plus the ids `kwh-error`, `perweek-error`)
`source`, `verified`, `unverified`, `zero`, `short-validity`, `no-current`, `season-note`, `validity`, `data-age`,
`row-ended`, `rows-ended`, `elafgift-note`, `hour-total`, `negative-spot-note`, `kommune-result`, `move-result`, `year`,
`leaderboard`, `formula`, `constants`, `manifest`, `brand-mark`.

## Added in round 1
- Picker hint "Skriv navnet eller nummeret for at søge blandt alle N." (`aria-describedby`) and a muted chevron.
- `<noscript>` note in the explorer pointing to the company pages and the list (they work without JavaScript).
- `flat-grid-note` in "flyt forbruget" when the shown nettarif is the same in all hours.
- `crosscheck-evidence` under the period the recorded check was made for (fallback "Krydstjek: …" at the end).
- `leaderboard-notes` (labelled "Flad tarif" / "Krydstjekket" legend) above the leaderboard; `move-costs`.
- Per-page `og:title`, `og:description`, `og:url`; 404 title "Siden findes ikke | Tarifspænd".

## Moved in round 1 (nothing dropped)
| Item | Before | After |
|---|---|---|
| Netselskab nr. and GLN (company page) | meta line under the name | the period section's source line |
| Chart intro (code, period, spot window) | above the figures | `validity` line below the chart |
| Cross-check status (`verified`/`unverified`) | flags above the figures | `CheckLine` below the chart, with the validity text |
| "Krydstjek: <result>" | end of the periods section | under the checked period |
| "(tarifferne er offentliggjort til og med …)" | inside the period-saving line | muted line under it |
| Flat-tariff and cross-check caveats (leaderboard) | full sentence in every row | short label per row + one labelled note |
| Data sources (`/metode`) below 640 px | clipped table | stacked, labelled cells (same table element) |

## End-of-round check

| Round | Date | Result |
|---|---|---|
| 1 | 2026-11-20 | Every route, section, control, state and data-testid above was re-checked on the after-3 build: all present (e2e 40 passed, 1 skipped as before; the moved items are listed above). No figure or source line dropped. |
