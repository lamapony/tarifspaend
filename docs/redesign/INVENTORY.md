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
| Files | `robots.txt` (disallow all until real domain), `sitemap.xml` (`/`, `/netselskaber`, `/metode`, 35 company pages, 98 kommune pages, lastmod = asOf), `_headers` (security headers, no third-party). |
| Dark mode | Every token has a dark value (`globals.css`); mark bars switch to mid petrol. |

## `/` Home (`src/app/page.tsx`, `Explorer.tsx`)

### Intro
- H1 "Hvad koster en kWh hos dit netselskab, time for time?", lead "Vælg dit netselskab og se, hvor kronen går hen, time for time" + "hentet <asOf>" (round 2: the five parts are named by the readout legend and the page description).
- Inline script: while a `#selskab=` hash is pending the explorer is hidden (`data-hash-pending`, 3 s safety timeout).

### Pick a company [JS]
| Control | Details | States |
|---|---|---|
| "Dit netselskab" combobox (`CompanyPicker`) | ARIA 1.2 combobox, 48 px input, filters on name (æøå folded) or number; every typed word must match, with spaces, hyphens and dots ignored inside a name word ("trefor elnet", "ikast elnet", "radius el-net", "nordenergi", "n1-131" find their company; funnel 2026-11-23 (4), `src/lib/search.ts`); if nothing matches as typed, generic grid-company words ("elnet", "el-net", "el net", "net", "netselskab", "netselskabet") are ignored (`searchCompanies`, funnel 2026-11-25 (o)), so "N1 Elnet", "N1 Net", "Cerius Elnet", "Dinel Elnet", "Konstant Elnet" and "Radius netselskab" match directly while suppliers ("Norlys Elnet") still match nothing; options show name + zone; ↑ ↓ Enter Esc; blur closes after 150 ms and restores the selected name | closed (shows selected name) · open list (max 18 rem, scroll) · no match "Intet netselskab matcher «…»" |
| Kommune options in the picker (funnel, 2026-11-22) | from 3 typed letters, up to 3 kommuner whose name words start with every typed word follow the company matches, after a hairline: "Netselskaber i <kommune>", right column "Kommune" (`data-place`). Picking one chooses no company: it opens the "Ved du ikke" helper on that kommune (select set, list and Kilde shown), scrolls to the helper line (caveat in view) and focuses the select. Nothing goes into the URL | no match (funnel, 2026-11-22, `data-testid="no-match"`): "Intet netselskab eller kommune matcher «…»." ("eller kommune" only from 3 letters, when kommuner were searched), then for four digits "Postnummeret afgør ikke netselskabet.", for a name "Netselskabet er ikke det selskab, du køber strøm af. Det afhænger af, hvor du bor."; the list's one option, active at once, "Find dit netselskab ud fra kommune eller adresse" opens the "Ved du ikke" helper (scroll to its line, focus on the kommune select), chooses nothing; a misspelt company (funnel 2026-11-25 (j), `boxGuesses` in `src/lib/guess.ts`: the first typed word, the 404's near-miss rule; never an address or a number) ends the line "Mente du:" instead of the supplier sentence and lists every equally close company (name + zone, `data-guess`, first one active) above the helper option, after a hairline; a guess is chosen only by the visitor's tap or Enter; a misspelt town (funnel 2026-11-25 (k), `placeGuesses`: one dropped, added or swapped letter, same first letter, never an address) adds "Netselskaber i <kommune>" (right column "Kommune", `data-place-guess`) after the company guesses and above the helper option, the status line saying "Mente du netselskaberne i <kommune>?"; a tap or Enter opens the helper on that kommune like a kommune option; the town word "Kbh" reads as København (funnel 2026-11-25 (l), `TOWN_SHORT`), so "Kbh", "Kbh. K" and "2200 Kbh N" offer "Netselskaber i København"; a trailing "kommune" or "regionskommune" is skipped, with a genitive "-s" right before it allowed as an exact word match (funnel 2026-11-25 (n), `KOMMUNE_SUFFIX`), so "Aarhus kommune", "Københavns Kommune", "Bornholms Regionskommune" and "Kbh kommune" offer their kommune instead of the supplier sentence; a town that is not a kommune name (funnel 2026-11-26 (c), `townPlaces`, Danmarks Statistik BY1 in `data/byer.json`, 1,437 towns; only the whole name, also as an address's postal town, only when no kommune name matches) offers "Netselskaber i <kommune>" for each kommune the town is listed in (max 3), with a muted second line "<by> er en by i kommunen" (`data-town`) and the right column "Kommune"; the town list (`/data/towns.json`, 27 KB, 8.6 KB gzip) is fetched from the site once a search reaches 3 letters, never on load, and a failed fetch leaves the box as before · status line also counts kommuner ("2 netselskaber matcher, 2 kommuner") |
| Preset note `preset-note` (funnel, 2026-11-21) | muted 14 px line under the box, read with it (`aria-describedby`): "Forvalgt, fordi det har flest målere. Har du et andet netselskab, så vælg det i feltet." The reason is shown only while the kommune data confirms the preset has the most E17 meters; the panel's Kilde then adds `kommuner` | shown until a company is picked or a link names one · hidden while the unknown-link notice shows |
| "Ved du ikke, hvilket netselskab du har?" disclosure | text: postcode does not decide the company; link "Find netselskab ud fra adresse" (elnet.dk, new tab); "Kommune" select (98 kommuner, "Vælg kommune") | empty · result list `kommune-result`: `kommune-sole` (1 company, 100 %) or `kommune-main` (1 company > 99 %); `kommune-spread` (kl. 18–19 price range and gap; when 2+ companies with >= 1 % each together hold > 99 % and < 1 % rows widen the range, leads with the > 99 % group's range and bold gap followed by the full-list range `spread-all` with the remaining meter count, funnel 2026-11-25 (p)); per company name, price kl. 18–19, "<n> målere (<share> %)" (or "under 1 %" / "over 99 %"), button "Vælg" (44 px) → picks company · **[fig]** source line `pricelist`, `spot`, `kommuner` + note (E17 meters, names from Danmarks Statistik) |
| URL hash | `#selskab=<slug>[&saeson=vinter|sommer]`, written with `replaceState` on every choice, read on load and on `hashchange` | unknown slug → default company (`DEFAULT_COMPANY` 791) and the `bad-slug` notice · near miss (funnel, 2026-11-22, 2026-11-26 (a), `src/lib/guess.ts`): the notice adds `bad-slug-guess`, "Mente du" with one outlined button per equally close company ("trefor" → both TREFORs, "n1" / "n1-elnet" / "n1-net" → all three N1s, "radius" → Radius Elnet, "791" → Radius Elnet; none when more than three tie); a tap is a choice (hash, history, focus on the picker), nothing is chosen for the visitor |

### Result panel (full-bleed below 640 px) **[fig]**
- H2 company name; "<zone>, Vestdanmark/Østdanmark" (round 2: a muted suffix on the name line).
- Season toggle (radiogroup "Sæson", only if both a winter and a summer row exist): "Vinter (nu)", "Sommer (fra apr. 2027)" or "(udløbet)"; 44 px. Round 2: ordered by date; a row whose months mostly belong to the other season is named by its months ("Sep.–dec. 2026 (nu)").
- Season toggle on the preset (funnel, 2026-11-23 (10)): while no company is chosen (first visit, a link without a company, or the unknown-link notice over the preset) a tap or an arrow key sets the season only: the address becomes `#saeson=vinter|sommer` (`replaceState`), the "Forvalgt" note (or the unknown-link notice) stays, the share row and the site's links name no company. On a chosen company it is part of the choice, as before (`#selskab=<slug>&saeson=…`). The home hash reader shows the preset, called a preset, for any own hash without `selskab` (`#saeson=…`, `#flyt=…`), so Back from a choice to such an entry returns to the preset instead of keeping the earlier company under an address that no longer names it. Before: one tap on "Sommer" wrote `#selskab=radius-elnet&saeson=sommer`, dropped the note, and the share row ("Send prisen for Radius Elnet A/S"), "Sammenlign med de andre" and the header (`/netselskaber#radius-elnet`), a reload and the friend's page all read the preset as the visitor's own. Nothing stored.
- `CompanyFlags` compact: `verified` "Perioden … er krydstjekket mod selskabets eget prisblad den …" or `unverified` "Ikke krydstjekket mod selskabets prisblad"; `zero` (all 0,00); `short-validity` (≤ 14 days, Aal); company `issues`.
- `no-current`: "Prislisten hentet … har ingen C-tarif for …, der gælder <date>. Tjek selskabets eget prisblad."
- `season-note` (shown row not current): "Kommende/Udløbet <sæson>tarif, gyldig fra …, med spotgennemsnittet fra … til …. Den viser forskellen i nettarif, ikke en egentlig <sæson>pris."
- Title "Pris pr. kWh, time for time" (kr. inkl. moms), then the answer: two figures "Hele prisen kl. 18–19, inkl. moms" and "Hele prisen kl. 02–03, inkl. moms" in kr./kWh (2 decimals).
- Saving line under the answer `answer-saving` (funnel, 2026-11-24) **[fig]**: after the gap caption, "Elbil (18 kWh) startet kl. HH i stedet for kl. 18: du sparer X kr. pr. gang." and a 44 px link "Regn med dine egne tal" (`#flyt` without JavaScript; with it, scrolls to "Flyt forbruget" and focuses its heading without writing the hash). The figure is the calculator's opening one (first preset, its kWh, kl. 18), computed by the same `runMove` as `move-saving`, so the two are equal until the visitor types; it does not follow the inputs, so typing below never moves the boxes. Hidden when kl. 18 is already the cheapest start. Before: the per-run saving ended at 2.25 viewports on a 360 × 740 phone (2.02 at 375 × 812, 1.13 at 1440 × 900); the line ends at 1.14, 1.01 and 0.91 (all 35 companies within 1.21 at 360 × 740). The calculator itself moves down by the line (big figure at 2.39, 2.15 and 1.24); the chart's bottom moves from 1.37 to 1.51 at 360 × 740.
- `TariffChart`: y-axis label "kr./kWh inkl. moms", ticks, 17–21 peak band labelled "17–21", 24 stacked bars (nettarif bottom, spot, Energinet, elafgift, moms), selected hour outlined, x labels 00 06 12 17 21; bars clickable (mouse only, not the tap target).
- Selected-hour readout = legend: prev/next 44 px buttons ("Forrige time"/"Næste time"), "Kl. HH–HH" + band name (lavlast/højlast/spidslast), list "Del af prisen / kr./kWh ekskl. moms": Nettarif (published decimals, `data-figure=grid`), Spotpris gennemsnit, Energinet, Elafgift, Moms (25 %) (3 decimals), "I alt inkl. moms" (`hour-total`, 2 decimals); `aria-live=polite`.
- Spot range note for the hour ("gennemsnit over N dage …; laveste dag …, højeste …"); `elafgift-note` read from EA-001 with its period.
- Disclosure "Se alle 24 timer som tabel": 24 rows × (Kl., Nettarif, Spot, Energinet, Elafgift, Moms, I alt), peak rows shaded, note; `negative-spot-note` only if an hour has negative spot.
- `validity`: "Tarif: «note» (code), gælder nu/kommende/udløbet, gyldig <period>." + (for current or upcoming rows, the next future tariff and its kl. 18–19 move; never a past or already-active row on an expired season while another row is in force; during a publication gap only the next future start date, `nextTariffInfo`, polish 2026-11-30 (a)) + link "Alle perioder for <navn>".
- `extras-note` (funnel, 2026-11-28 (a), in "Om tallene" on `/`, only when `company.extras.some(extraCharges)`): "Andre takster: Prislisten har også «…» for selskabet. Den/De er ikke lagt til her; se alle takster for <navn>" → `/netselskab/<slug>#andre-takster`. Zero-only extras stay silent; T1/T2 above the fold do not move.
- `data-age` (explorer, > 10 days after asOf): "Prislisten er N dage gammel (hentet …). Nyere tariffer er ikke med."
- Share row `share` (funnel, 2026-11-22, `src/components/ShareLink.tsx`), right above the Kilde: "Send prisen for <navn> til en anden." and a muted line "Linket åbner siden med <navn>[ og <tariffens navn>, when a season was chosen]. Browserens egen del-knap sender i nogle browsere kun forsiden."; outlined 44 px button "Del linket" (fixed 13 rem width) → Web Share API with `<origin>/#selskab=<slug>[&saeson=…]`, else the clipboard ("Linket er kopieret", sr-only status), else a prompt with the link. Reason: the home page's canonical URL has no hash, and Safari on iPhone shares the canonical URL without the fragment (WebKit bug 250317), so a shared page opened on the preset. Nothing stored, no third party.
- Share row from the preset (funnel, 2026-11-23 (9), `shareHash` in `src/lib/moveLink.ts`): while no company is chosen (first visit, a `#flyt=…` link without a company, or the unknown-link notice) the row says "Send siden til en anden." and "Du har ikke valgt et netselskab, så linket åbner forsiden, og modtageren vælger selv sit netselskab." (no del-knap sentence, the link has no hash), or with a calculation or season "… så linket åbner siden med din beregning (…), og modtageren vælger selv sit netselskab."; the link is `<origin>/`, `#flyt=…` or `#saeson=…`, never `#selskab=<preset>`; share title "Hvad koster en kWh hos dit netselskab?", status "Linket er kopieret.". The home hash reader treats `flyt` as its own (company and season untouched, calculation applied, opens on the saving). Before: the row offered "Send prisen for Radius Elnet A/S til en anden." and handed over `#selskab=radius-elnet`, which the friend's page read as a choice: no "Forvalgt" note, the preset's prices read as the friend's own. Once a company is chosen the row is as above.
- Shared calculation (funnel, 2026-11-23, `src/lib/moveLink.ts`): once the "Flyt forbruget" inputs are not the first preset's own (another preset, or typed kWh / gange om ugen), the share link adds `&flyt=<preset>[&kwh=<n>][&gange=<n>]` (only the numbers that differ from the preset, decimals with a full stop) and the muted line names it: "… med <navn> og din beregning (Elbil, 40 kWh, 5 gange om ugen)." With a season too: "<navn>, <tariffens navn> og din beregning (…)". A field the calculator rejects (empty, kWh over 253, more than 7 a week) is never handed over: the link is the plain company link. Opening such a link sets the preset and the numbers; a rejected number in the link (kwh=9999, gange=14) shows the preset's own number, not an error; an unknown preset is ignored; a hash without `flyt` (Back, an edited URL) keeps what the visitor typed. The inputs are held by `Explorer` (`MoveBlock` is controlled). The address bar and the carried links stay `#selskab=…[&saeson=…]`. Opening (funnel, 2026-11-23 (8)): a loaded link with a known company (or none) and a calculation scrolls `#flyt` to the top and focuses it when `move-saving` ends below the first screen; never on Back or another hash change, never under the unknown-link notice; a plain link still opens at the top. Before, the friend landed at the top with the saving at 1.94 viewports (375 × 812), 1.42 (768 × 1024), 1.05 (1440 × 900); after, 0.33, 0.19, 0.27. Before: the friend saw the preset (Dinel, 40 kWh 5 times a week: sender "48,21 kr. pr. gang, ca. 4.593 kr.", friend "27,78 kr., ca. 1.586 kr."). Nothing stored.
- Source line: DatahubPricelist (gældende asOf, hentet …); DayAheadPrices (gennemsnit from–to) + note (40000/41000/EA-001, spot is a dated average for the zone, supplier markup and subscriptions excluded).
- No published row at all: "Der findes ingen offentliggjort C-tarif for … i prislisten."

### Flyt forbruget (`MoveBlock.tsx`) **[fig]** [JS]
- H2 "Flyt forbruget væk fra kl. <HH>" (kl. 18 until the visitor picks another start), sub "Hvad koster samme forbrug kl. <HH> og på døgnets billigste starttid? Regnet med <tariffen> hos <navn> ovenfor." (the company back in the lead, funnel 2026-11-23 (8): a shared calculation opens here, about 1.6 screens below the picker on a phone)
- Preset radio chips (fieldset "Hvad vil du flytte?"): Elbil, Opvask, Vask + tørring, Varmepumpe (44 px, 2×2).
- Inputs: "kWh pr. gang" (disabled unless the preset allows editing), "Gange om ugen"; `inputMode=decimal`.
- Start hour (funnel, 2026-11-23): native select "Du starter normalt" (`#from`, "kl. 00" to "kl. 23", default kl. 18) under the two inputs. It sets the heading, the cost line ("Kl. 21–23: …"), the per-run and period savings, and the assumption line ("Du regner med 18 kWh 3 gange om ugen med start kl. 21. Forvalget: …"); it survives a change of preset. Starting at the cheapest hour already: the cost line says "Kl. 03–05 er allerede døgnets billigste start: 33,88 kr." (`move-already`) and the saving is 0,00 kr. The share link adds `&fra=<0–23>` when it is not 18 and the share line names "start kl. 21"; a link value that is not a whole hour 0–23 reads as kl. 18. Before: every visitor got the kl. 18 saving; Elbil preset, 23 November 2026, median over the companies 28,40 kr. from kl. 18 against 9,31 kr. from kl. 21 and 6,83 kr. from kl. 22 (Radius 37,16 / 11,08 / 8,37 kr.). Nothing stored.
- Errors: `kwh-error` "Skriv antal kWh pr. gang som et tal over 0 og under 1.000." · `perweek-error` "Skriv antal gange om ugen som et tal over 0 og højst 7 for at se besparelsen over flere uger.", or above 7 "Beregningen flytter én start kl. <HH> om dagen, så skriv højst 7 gange om ugen." (+ "Skriv to opladninger samme dag som én med de samlede kWh." for Elbil) (`aria-invalid`, `aria-describedby`).
- Result `move-result`: big "Du sparer X kr. pr. gang"; `year` "ca. N kr. <savingLabel>" (+ "(tarifferne er offentliggjort til og med …)" when covered days are shorter than 364) "ved N gange om ugen"; costs line "Kl. 18–20: X kr. Kl. 03–05 (billigst): Y kr."; method/assumption small print with kWh source link (FDM etc.); source line.
- `savingLabel` wording rules: "om året" only for 364 covered days; "over de næste N uger/dage"; "på N dage med offentliggjort tarif mellem … og …" with a gap.

### No-JS
The prerendered HTML shows the default company (Radius Elnet) with figures, chart, table, sources and move result for the
Elbil preset. Picker, kommune select, season toggle, prev/next and presets do nothing.

## `/netselskab/[slug]` Company page (35 pages, `src/app/netselskab/[slug]/page.tsx`)
- Back link "Alle netselskaber".
- H1 company name. Rank sentence: "Nettariffen kl. 18–19 pr. <asOf> er X kr./kWh ekskl. moms: nr. N af M netselskaber (nr. 1 er lavest)." (link to leaderboard) or "Selskabet er ikke med i ranglisten; se forklaringen nedenfor."
- Meta line: "Netselskab nr. …, GLN … (or "GLN ikke fundet i prislisten"), elspotområde DKx (…)."
- Meters by kommune `company-kommuner` (funnel, 2026-11-23, `src/components/CompanyKommuner.tsx`) **[fig]**: under the zone line, before `CompanyFlags`, a disclosure whose summary is the answer to "is this my company?": "Har målere i A, B og C" (all kommuner, up to three, most meters first) or "Har målere i N kommuner, flest i A, B og C". Open: the address caveat (adds "flere af kommunerne har mere end ét netselskab" when any listed kommune is shared) with "Find netselskab ud fra adresse" (elnet.dk, new tab); every kommune where the company has an E17 meter, by Danish name order, "<n> målere (<share> %)" as in the home helper (share of all meters in the kommune; "under 1", "over 99"); under the list, 14 px muted "Bor du i en anden kommune?" and the link "Find dit netselskab ud fra kommune eller adresse" (44 px, `kommuner-elsewhere`, funnel 2026-11-25 (m)) to `/#vis=kommune`, the home page's kommune helper on the preset (this company is not handed over); source line `kommuner`. Hidden when the metering data names the company nowhere. Before: the page named no place, so a visitor from a search could not tell whether the company was theirs.
- Calculator link in the head `head-flyt` (funnel, 2026-11-23): after "Se ranglisten" and "Tariffen som offentliggjort", a 44 px link "Beregn, hvad du sparer" → `/#selskab=<slug>&vis=flyt` (the home calculator for this company, scrolled to and focused). Only when a row is in force, as the button after the chart. Before, that button was the only way to the calculator: its bottom at 2.24–2.39 viewports on a 375 × 812 phone, 1.42–1.52 at 768 × 1024, 1.58–1.69 at 1440 × 900; the head link ends at 0.40–0.60, 0.30–0.38 and 0.30–0.38. The answer figures move down one 44 px row on phones and at 768 and still end in the first screen (0.81–0.93 at 375). The button after the chart stays.
- Grid company line `grid-fixed-text` (funnel, 2026-11-24): the same sentence as on the ranking, after the panel's Kilde and above "Hvad sparer du … / Beregn besparelsen". Not in the head: there it pushed the answer figures to 1.04 viewports at 375 × 812.
- `CompanyFlags` full: verified/unverified, zero, short validity with period, extras sentence "Prislisten har også «…» …", issues.
- Section "Pris pr. kWh, time for time" **[fig]**: subtitle (code, period, spot window, parts), `SnapshotNotice` (`row-ended`: row ended + next row or "ingen nyere tarif"; or `data-age`), the two figures, `TariffChart` (same as home), link "Beregn, hvad du sparer ved at flytte elbil eller vask" (`/#selskab=<slug>`), source line.
- Notice `row-ended` (the chart's row has ended on the visitor's date): "Tariffen i grafen gjaldt til og med …" + "Fra <start> gælder en ny tarif: se den under «Gælder nu» nedenfor" (the row in force on that date, a link that opens "Flere perioder" when the row sits inside it), else "Den næste offentliggjorte tarif gælder fra …: se den under «Kommende» nedenfor", else no newer row / no row for today.
- No row in force: "Ingen C-tarif gælder pr. <asOf> i prislisten." + notice.
- Section "Nettarif C som offentliggjort" **[fig]**: subtitle (C-kunder 0,4 kV, codes, kr. ekskl. moms, merged hours); `TariffPeriod` for "Gælder pr. <asOf>", up to 3 "Kommende" (each label decided on the visitor's date once it differs: a listed row now in force says "Gælder nu", an ended one "Tidligere"; funnel 2026-11-23 (11)); disclosure "Flere perioder (N kommende, N tidligere)"; each period: heading with period + season, cross-check badge (period-bound), runs table "Kl. / kr./kWh ekskl. moms" (published decimals).
- "Andre takster i selskabets prisliste, som ikke er lagt til" (extras, with periods and runs) when present.
- "Krydstjek: <result>" when recorded; source line (pricelist, GLN, ChargeType D03).
- Metadata: title "<navn>: nettarif time for time | Tarifspænd" (no season), description with the 18-hour price ekskl. moms and the seasons present.

## `/kommune/[slug]` Kommune page (98 pages, `src/app/kommune/[slug]/page.tsx`, funnel 2026-11-27 (a))

- For a searcher who knows the kommune, not the company (T4 from a search, works without JavaScript). Address: the kommune
  name in ASCII (`kommuneSlug` in `src/lib/meters.ts`: "koebenhavn", "lyngby-taarbaek", "aeroe"); unknown names are the 404.
- H1 "Netselskab i <kommune>", lead "Forbrugsmålere pr. netselskab i kommunen, <month>."; one panel **[fig]**:
  `kommune-page-answer` in the helper's words (sole company, over 99 %, the over-99 % group, else "N netselskaber har
  forbrugsmålere i …: … Hvilket af dem du har, afhænger af adressen."); `kommune-page-next` outlined button "Se prisen hos
  <company>" to its page (sole or over 99 % only); when 2+ companies have meters, the address-finder caveat (elnet.dk) and
  `kommune-page-compare` "Sammenlign hele prisen kl. 18–19 hos de N selskaber" (`/#vis=kommune&kommune=<slug>`: the home
  helper opens on that kommune, the preset stays a preset); `kommune-page-company` rows, most meters first, name linked to
  the company page, "<n> målere (<share> %)"; then `kommune-page-towns` (funnel 2026-11-27 (b), `kommuneTowns`): 14 px
  muted "Byer i <kommune>. Bor du i en af dem, er det svaret ovenfor, der gælder:" and every BY1 town in the kommune, Danish
  order, one `data-town` each, a name listed in other kommuner too followed by "(også i <kommune>)" linked to their pages;
  hidden for the 11 kommuner with no BY1 town of their own; source line `kommuner` (+ `bynavne` with the list). Below the panel: "Find dit netselskab ud fra en anden
  kommune eller adresse" (`/#vis=kommune`). No price on the page: meter counts do not depend on the visitor's date.
- Title "Netselskab i <kommune>: hvem ejer elnettet | Tarifspænd"; description = the answer + the meter month. In the
  sitemap (monthly, 0.5). Linked from every kommune name in a company page's "Har målere i …" list.

## `/netselskaber` Leaderboard
- H1 "Nettarif kl. 18 hos alle netselskaber"; lead (C-kunder, gældende asOf, ekskl. moms, nr. 1 lowest, other parts equal per zone).
- `SnapshotNotice` with `ended` (`rows-ended`, on the visitor's date: one company "Tariffen i listen for <link> gjaldt til og med …" plus the next published row or "ingen nyere tarif"; several "For N selskaber er tariffen i listen ikke længere gældende: <links>"; or `data-age`).
- Funnel 2026-11-24 (6): both pages print one hidden `SnapshotNotice` per date range (`data-dated-from`, `data-dated-to`, `src/lib/notice.ts`) and an inline script (`DatedScript`, `src/lib/dated.ts`) shows the visitor's one before the first paint; the test id and `role="status"` sit only on the one shown. Same texts, same place, nothing dropped; the notice no longer pushes the list or the figures down after mount (CLS 0.042 → 0 at 375 on `/netselskaber`, 0.011 → 0 on `/netselskab/aal-el-net`).
- Table `leaderboard` **[fig]**: Nr., Netselskab (link, 44 px), Kl. 18, Kl. 02 (published decimals); under each name: zone, "Flad tarif …", "Gyldig til og med …" (≤ 14 days), "Gjaldt til og med …" once the visitor's date passes the row's end (any length, `row-ended-label`), "Prislisten viser 0,00 … Ikke rangeret", "Ingen gældende tarif. Ikke rangeret", "Ekstra takst ikke med" (funnel 2026-11-28 (a), only when `company.extras.some(extraCharges)`, explained once in `extras-leaderboard-note`), "Ikke krydstjekket mod selskabets prisblad". Unranked rows show "–".
- Footnote: "N selskaber er rangeret." + count of companies with non-zero extra charges ("De N selskaber med en ekstra takst … er mærket i listen; taksten står på selskabets side."); source line (pricelist, companies).
- Find your row (funnel, 2026-11-23, `src/components/FindRow.tsx`): at the top of the list panel, "Find dit netselskab i listen" (16 px semibold label) over a native select, 48 px, "Vælg netselskab" then every company A–Å (ranked or not). Picking one sets `#<slug>`, so the browser scrolls to that row and marks it (`:target`, `row-back`), and the closing link names it; Back returns to the top. Opened on a row, the select shows that company. An sr-only status line says "<navn> er nr. N af M, X kr./kWh kl. 18–19, ekskl. moms." (or "er ikke rangeret."). Hidden without JavaScript. Before, a direct visitor scrolled to their row: median row bottom 2.57 viewports on a 375 × 812 phone, the last at 4.10. Nothing stored.
- Kommune way in `find-row-kommune` (funnel, 2026-11-25 (f), `FindRow.tsx`): under the select, 14 px muted "Ved du ikke, hvilket du har?" and the link "Find det ud fra kommune eller adresse" (44 px) to `/#vis=kommune`. The home page reads `vis=kommune` (only without `selskab`) like a typed town: it opens the "Ved du ikke" helper on the preset (still called a preset, "Forvalgt" note kept), scrolls to its line and focuses the kommune select; "Vælg" then chooses as usual. Hidden without JavaScript with the rest of `FindRow`. Nothing stored.
- Grid company cannot be chosen `grid-fixed` (funnel, 2026-11-24, `src/components/GridFixed.tsx`): under the lead, 16 px: "Du kan ikke selv vælge netselskab: der er kun ét, som ejer kablerne ved din bolig (forbrug.dk). Men du kan flytte forbruget til timer med lav nettarif." (source link to forbrug.dk, Konkurrence- og Forbrugerstyrelsen, `GRID_FIXED` in constants), then a 44 px link "Beregn, hvad du sparer" `grid-fixed-flyt` → `/#selskab=<slug>&vis=flyt` when the row hash or the tab names a company (sr-only "hos <navn>"), else `/#vis=flyt` (the preset's calculator, the preset still called a preset). Before, the ranking had no way to the calculator: two taps through a company page. The block is 152 px on a 375 phone; the list's select moves from 0.56 to 0.75 viewports and stays in the first screen.
- Way back to the whole price (funnel, 2026-11-22): the home page's "Sammenlign med de andre" (once a company is chosen; the preset opens the plain `/netselskaber`, see below) and the company page's "Se ranglisten" open `/netselskaber#<slug>`, which marks that row (`:target`). Only the marked row shows `row-back`, "Hele prisen time for time" (sr-only "hos <navn>", 44 px, above the cell's stretched link, CSS only, so it works without JavaScript) → `/#selskab=<slug>`. The closing link `back-to-price` (`src/components/BackToPrice.tsx`) reads "Se hele prisen time for time hos <navn>" → `/#selskab=<slug>` while the hash names a company, else "… hos dit netselskab" → `/`. Before, both ways back opened the preset company under the words "hos dit netselskab". Nothing stored.

## `/metode` Method
- H1 "Sådan regner vi"; intro; formula box (`formula`); five-part list with live Energinet/elafgift values (`c-40000`, `c-41000`, `c-ea001`); "Ikke med"; "Flyt forbruget" method.
- "Hvilken tarif er husholdningens?": code selection, validity rule, list of cross-checked companies with dates, period-bound rule, kommune helper.
- "Konstanter og antagelser" (`constants`): Moms, Elafgift 2026, Tidsperioder, Sæsoner, Netselskabet (funnel 2026-11-24), four presets, each with source link and "kontrolleret <dato>".
- "Datakilder" table (`manifest`): dataset (link), licence, publisher, period, fetched, rows/used.
- Licence attribution, independence line, sample warning; source line (all four kinds).
- Carried company (funnel, 2026-11-22): once the visitor or their link named a company on the home page (never the preset), the site's own links keep it in memory for the tab (`src/lib/carried.ts`, `CarryLink`): header logo → `/#selskab=<slug>[&saeson=…]`, header "Netselskaber" → `/netselskaber#<slug>` (plain link, so the row is the `:target`), header "Metode", footer and panel "Sådan regner vi" → `/metode?selskab=<slug>` (a query, because the page's contents links use the hash). The closing link is `back-to-price`: "Se hele prisen time for time hos <navn>" → `/#selskab=<slug>` (was "Se prisen time for time hos dit netselskab" → `/`, which opened the preset); a hyphenated name never breaks at its hyphen. Without a company, or without JavaScript, every link is the plain one. Nothing stored.
- Worked example follows the company (funnel, 2026-11-22): `worked-example` under the formula is worked for the company named by `?selskab=` (or carried in the tab), the same lookup as `back-to-price` (`useNamedCompany` in `src/lib/carried.ts`), so its total (`worked-total`) is the kl. 18–19 figure the visitor saw on the home page; its link opens `/#selskab=<slug>`. The static HTML, a visit without a company and an unknown slug show the preset. Figures are formatted on the server (one per company with a row in force pr. asOf); no tariff data ships to the browser.
- Preset stays a preset (funnel, 2026-11-22): the home panel's "Sammenlign med de andre" is a `CarryLink` too. With the preset (no choice yet, or an unknown link) it opens the plain `/netselskaber`: no marked row, no "Hele prisen time for time hos <preset>", closing link "… hos dit netselskab" → `/`, so a round trip comes back with the "Forvalgt" note. Before, it opened `/netselskaber#<preset>`, the ranking carried the preset in its header and ways back, and home reopened it as a choice (`#selskab=<preset>`, note gone).

## 404 (`not-found.tsx`)
- H1 "Siden findes ikke", links to `/` and `/netselskaber`. `noindex`.
- `guess` (funnel, 2026-11-22, 2026-11-26 (a)): every equally close company page from the typed address, one outlined link each ("/netselskab/trefor" → both TREFORs, "/netselskab/n1", "/netselskab/n1-elnet", "/netselskab/n1-net" → all three N1s); the first word is compared on its own, so "cerius-elnet" offers Cerius, not Radius, and an exact two-character first slug word ("n1") matches without prefix or fuzzy edits. Funnel 2026-11-24 (7): the row and one hidden link per company are in the static HTML, and an inline script (`GUESS_SCRIPT`, `src/lib/guess.ts`) shows the guessed ones before the first paint, so the row no longer pushes the two links and the list down after load (CLS at 375: "trefor" 0.1045 → 0, "radius-elnt" 0.0623 → 0). Without JavaScript the row stays hidden, as before; a far miss shows nothing.
- Company folder (funnel, 2026-11-24 (10)): "/netselskab", "/netselskab/" and "/netselskaber/" (`LIST_PATH`) are the folder of the company pages with no company in it, where a visitor lands who cuts a company address short. The guess row offers "Mente du **Alle netselskaber**" → `/netselskaber` and no company; before, it offered "Netselskabet Elværk A/S", whose slug starts with "netselskab". Same rule in `GUESS_SCRIPT` and `GuessCompany`, shown before the first paint (CLS 0).
- Kommune folder (funnel, 2026-11-27 (c), `KOMMUNE_PATH`): a 404 address under `/kommune/` or `/kommuner/` ("/kommune/kobenhavn", "/kommune/K%C3%B8benhavns-Kommune", "/kommune/hoje-taastrup", "/kommune/Aarhus-kommune/") offers "Mente du **Netselskab i <kommune>**" → `/kommune/<slug>` (`guessKommuner`: exact `kommuneKey` of the whole name or a hyphen part, else one dropped, added or swapped letter with the same first letter; max 3) and never a company. The row holds one hidden link per kommune (`data-guess-kommune` = its keys), shown by `GUESS_SCRIPT` before the first paint (CLS 0). The folder itself and a far miss show no row. 404 HTML 9.1 KB → 15.3 KB gzip.
- Kommune link (funnel, 2026-11-26 (c), `notfound-kommune`): under "Ledte du efter et netselskab?", above the 35 company links, the muted line "Ved du ikke, hvilket du har? **Find det ud fra kommune eller adresse**" → `/#vis=kommune`, the home page's kommune helper on the preset (focus on the kommune select), as on the ranking and the company page. In the static HTML (works with the bundle blocked, no layout shift); 44 px tap target.

## States checklist (data-testid; plus the ids `kwh-error`, `perweek-error`)
`source`, `verified`, `unverified`, `zero`, `short-validity`, `no-current`, `season-note`, `validity`, `data-age`,
`row-ended`, `rows-ended`, `row-ended-label`, `elafgift-note`, `hour-total`, `negative-spot-note`, `kommune-result`, `move-result`, `year`,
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
| 2 | 2026-11-21 | Re-checked on the final build (`.orchestra/shots/r2/after/`): every test id in the checklist is still rendered by the code (grep of all 31 ids), e2e 40 passed, 1 skipped as before; every figure, note and source line of round 1 is present, moved or merged as listed in "Round 2" below (the only text removed is a repeated sentence: "Spotprisen er et dateret gennemsnit for <zone>, ikke dagens pris" in the chart source note, now said once in the Spot note with the zone). |
| 3 | 2026-11-21 | Re-checked on the final build (`.orchestra/shots/r3/after/`): every test id in the checklist still rendered (grep), e2e all green (1 skipped as before); every figure, note, link and source line present, moved or reworded as listed in "Round 3" below. Nothing removed. |
| v2-r1 | 2026-11-21 | Re-checked on the final build (`.orchestra/shots/v2-r1/after/`): every test id in the checklist still rendered (grep below), e2e 43 passed, 1 skipped as before; every figure, note, link, control and source line of round 3 present; the moves are listed in the v2-r1 table at the end. |
| v2-r2 | 2026-11-21 | Re-checked on the final build (`.orchestra/shots/v2-r2/after/`): all 35 test ids of the checklist and the rounds below are still in the code (grep), e2e 51 passed, 1 skipped as before; every figure, note, link, control and source line of v2-r1 is present, moved or reworded as listed in the v2-r2 table at the end. The picker hint is now read to screen readers only; nothing removed. |

## Round 2 (2026-11-21): added, moved, reworded (nothing dropped)

| Item | Before (round 1) | After (round 2) |
|---|---|---|
| Spot range note for the hour | 12 px under the readout, inside the live region | first line of the note list ("Spot:"), now with the zone and the spot window; it also carries "Det er ikke dagens pris", so the chart source note drops its repeat ("Spotprisen er et dateret gennemsnit for <zone>, ikke dagens pris") |
| `validity` | 14 px line below the table toggle | "Tarif:" line in the note list (same text from the code onwards; "gælder nu", "gyldig …", link "Alle perioder for …") |
| `verified` / `unverified` | own 12 px paragraph | "Krydstjek:" line in the note list; the test ids sit on the status text (exact text unchanged) |
| `elafgift-note` | 12 px under the spot note | "Elafgift:" line in the note list ("… kr./kWh ekskl. moms i alle timer, <period>") |
| Table toggle "Se alle 24 timer som tabel" | after the notes | directly under the readout's total |
| Chart y-axis caption "kr./kWh inkl. moms" | above the y-axis | unchanged (above the y-axis); the block title "Pris pr. kWh, time for time" sits above the two figures |
| Band label | "17–21" | "17–21 spidslast" |
| Zero / short validity / issues / no-current / season-note | filled warm box or 12 px muted text | one notice style (thin warm rule, ink text) |
| Flyt: costs | "Kl. 18–20: X kr.; kl. 03–05 (billigste start): Y kr." | "Kl. 18–20: X kr. Billigste start, kl. 03–05: Y kr." (`move-costs`), right under the per-run saving |
| Flyt: "ved N gange om ugen" + method sentence + "(tarifferne er offentliggjort til og med …)" | after the period figure and in the 12 px small print | one 14 px `year-note` under the period figure (tariff change first) |
| Flyt: preset kWh source, link and assumption | 12 px small print after the result | `move-assumptions`, 14 px under the inputs |
| Flyt: "Priserne er inkl. moms … tillæg og abonnementer er ikke med" | 12 px small print | the block's source line note |
| Company: rank sentence | one 16 px sentence with the figure and the rank link inside | 16 px: semibold "Nr. N af M" + "rangerede netselskaber kl. 18–19, den K. dyreste/billigste (nr. 1 er billigst). Nettariffen kl. 18–19 er <`peak-now`> kr./kWh ekskl. moms."; zone line adds "Pr. <asOf>" and link "Se ranglisten" (the rank link moved there) |
| Company: zero rank text | "Selskabet er ikke med i ranglisten; noten nedenfor siger hvorfor." + notice ending "Derfor er selskabet ikke med i ranglisten." | shortened to "Ikke med i ranglisten; noten nedenfor siger hvorfor."; the notice keeps "Derfor er selskabet ikke med i ranglisten." |
| Company: chart section H2 | "Pris pr. kWh, time for time" | same words + muted "kr. inkl. moms" |
| Company: spot window | in the validity line | in the "Spot:" note line (and the source line, as before) |
| Company: "Beregn, hvad du sparer ved at flytte elbil eller vask" | 16 px link before Kilde | question "Hvad sparer du ved at flytte elbil, opvask eller vask væk fra kl. 18?" + outlined 44 px button "Beregn besparelsen" after Kilde |
| Company: cross-check per period | status line + separate 12 px "Krydstjek af denne periode: …" | one 14 px line: semibold "Krydstjekket mod selskabets prisblad:" + the recorded evidence (`crosscheck-evidence`); other periods keep the status line |
| Flyt: tariff change inside the period | "fra <dato> gælder en anden …" | adds the per-run saving under that next tariff (`data-figure="next-saving"`, computed as the period sum does) |
| Flyt: period figure across tariffs | one figure, "ikke prisen pr. gang ganget op" | (funnel 2026-11-23) `year-parts`: "Beløbet, tarif for tarif", one line per per-run saving with its days, kr. pr. gang and whole kroner (`data-figure="part-total"`) that add up to `year`; only with more than one per-run saving |
| Company: period headings | "<label>: <period> (season)" | label as a quiet line, then the period; season name omitted when it contradicts the months |
| Chart, published 0 nettarif | no orange at all | 3 px orange baseline under each such bar |

New test ids: `chart-notes`, `move-assumptions`; attribute `data-zero-grid`.

## Round 3 (2026-11-21): added, moved, reworded (nothing dropped)

| Item | Before (round 2) | After (round 3) |
|---|---|---|
| Leaderboard H1 | "Nettarif kl. 18 hos alle netselskaber" | "Nettarif kl. 18–19 hos alle netselskaber" (same hour as the column and the company page) |
| Leaderboard row labels (zone, "Flad tarif", "Gyldig til og med …", "Ikke rangeret", "Krydstjekket") | 12 px line under the name | phones: unchanged; from 640 px on the name's line at 14 px (one line per company) |
| Leaderboard labelled note and ranked-count footnote | 12 px | 14 px (same text) |
| Table toggle "Se alle 24 timer som tabel" (home, company) | under both columns from 640 px (below the taller notes) | in the readout column, right under "I alt inkl. moms"; the table opens in that column at 12 px |
| Source line hairline | as wide as the 62ch text | runs the width of its block; the text keeps the measure (same text, same test id) |
| `/metode` constants and presets | eight bordered cards | one panel with hairline rows: label and value 16 px, source and check date 14 px muted (same text, links, dates) |
| `/metode` data sources | columns Datasæt, Udgiver, Periode, Hentet, Rækker; ISO dates | Datasæt (publisher and licence under the name), "Periode og hentet" (period read in Danish dates, "hentet …" under it), Rækker; the pipeline text is unchanged, dates are shown in Danish and never break |
| Source line `companies` / `kommuner` period | "2026-10" | "oktober 2026" (display of the same manifest value) |
| `/metode` kommune helper month | "2026-11" | "november 2026" |
| 404 | H1 and one sentence with two links | same, plus "Ledte du efter et netselskab?" with links to all 35 company pages (static, no JavaScript); footer sits at the bottom of the screen |
| Footer link "Sådan regner vi" | could wrap inside the link | never wraps |
| Season toggle (keyboard) | two tab stops | one tab stop, arrow keys move and select (ARIA radio group) |
| Company list (keyboard) | the open list was a tab stop | not a tab stop (driven from the input) |
| Forced colours | bars and selected states would vanish (backgrounds become Canvas) | bars, band and legend swatches keep their colours; selected season, preset chip and active option take the system highlight |
| Header nav | no current-page state | `aria-current="page"`, semibold with a petrol underline on its own page |
| Leaderboard labelled note | one paragraph ("Flad tarif:", "Krydstjekket:") + "Spot, Energinet, elafgift og moms er ens i samme område og er ikke med." in the lead | one line per label: "Flad tarif:", "Krydstjekket:", "Ikke med: spot, Energinet, elafgift og moms. De er ens i samme område." (the sentence moved from the lead into the note) |
| Leaderboard rank column | left-aligned | right-aligned (tabular) |
| Leaderboard name link | 44 px link box | the link covers its whole name cell (`::after`), so the row is the tap target; the zone is a muted suffix tied to the name with a no-break space; the other labels end with a full stop |
| Dates everywhere | "18. november 2026" could break after "18." | no-break space after the day (`dateDa`) |
| `/metode` formula | inset card inside the prose | full-width panel, full-bleed on phones (same text, `formula`) |
| `/metode` "Flyt forbruget" method | two paragraphs in the intro | own section "Flyt forbruget" (`#flyt`) with four bullets (same rules and wording) |
| `/metode` contents | none | "På siden" list: Flyt forbruget, Hvilken tarif, Konstanter, Datakilder |
| `/metode` cross-checked companies | run-on sentence, data order | the same sentence, sorted, each name a link to the company page |
| `/metode` constants: Moms | "Moms: 0,25" | "Moms: 25 %" (the same constant × 100); Elafgift value gains its unit "kr./kWh" |
| `/metode` DataHub period | "ValidFrom 2014-01-01 til …" | "Startdato fra 1. januar 2014 til …" (display of the same manifest text) |
| `/metode` data sources and licence line | bare table; licence line 16 px ink | table on a panel; licence line 14 px muted (same text) |
| Company "Nettarif C som offentliggjort" | on the paper | on a panel like the other data tables (full-bleed on phones) |
| 404 link | "alle netselskaber" | "listen over alle netselskaber" |

## Redesign v2 round 1 (2026-11-21): added, moved, reworded (nothing dropped)

| Item | Before (round 3) | After (v2-r1) |
|---|---|---|
| Home H1 | "Hvad koster en kWh hos dit netselskab, time for time?" | "Hvad koster en kWh hos dit netselskab?" ("time for time" stays in the page title, description and OG card) |
| Home lead | "Vælg dit netselskab og se, hvor kronen går hen, time for time. Tariffer fra Energinets DataHub, hentet <asOf>." | "Tal fra Energinet, hentet <asOf>." (one line on a phone; the five parts are named by the readout, the datasets by the Kilde line) |
| Chart block title (home, company) | "Pris pr. kWh, time for time" | the finding "Kl. 18–19 koster en kWh X kr. mere end kl. 02–03" (`answer-title`; gap of the two shown figures, `priceGap`); the label returns when there is no positive gap or a price is missing |
| Gap caption | none | `gap`: "Med moms står nettariffen for N % af forskellen, resten er spotgennemsnittet." (or the flat / lower / dominant sentences in `gapCaption`) |
| Two answer figures | `dl` | same text, now `answer-figures` inside `answer` |
| Home: notes (Spot, Tarif, Krydstjek, Elafgift, data age) | beside the readout from 640 px | own block "Om tallene" after the calculator (`chart-notes`, same lines); beside the readout from 1024 px |
| Tarif note (home) | "… gyldig <period>. Alle perioder for …" | adds "Næste offentliggjorte tarif gælder fra <dato>." when a later row is published (any season), then "Da stiger/falder nettariffen kl. 18–19 fra X til Y kr./kWh ekskl. moms." (or "Da er … den samme, X"); no such sentence over a missing hour or a published 0 |
| Flyt forbruget | own panel with its own H2 and Kilde | inside the result panel (`move`, `role=region`, H3 "Flyt forbruget væk fra kl. 18"); its caveat text moved into the panel's one Kilde line (same words) |
| Flyt lead | "Hvad koster det samme forbrug, startet kl. 18 eller på døgnets billigste starttid? Regnet med <tarif> hos <navn> ovenfor." | "Hvad koster samme forbrug kl. 18 og på døgnets billigste starttid? Regnet med <tarif> ovenfor." |
| Flyt order | presets → inputs → assumptions → result → period | presets → result (`move-result`: `move-saving`, `move-costs`, `flat-grid-note`; fixed height) → inputs → errors → assumptions → period (`year`, `year-note`) |
| Flyt big figure | "Du sparer X kr. pr. gang" all at 28 px | "Du sparer" and "pr. gang" at 16 px, the amount at 28 px (never wraps while typing) |
| `kwh-error` | replaced the result | under the inputs; the result shows "Du sparer – pr. gang" and "Skriv antal kWh pr. gang nedenfor." |
| `perweek-error` | inside the result | under the inputs |
| Chart y-axis caption | "kr./kWh inkl. moms" | "kr./kWh inkl. moms, time for time" (the words of the old block title) |
| Readout hour | "Kl. 18–19" with the band on a second line | one line: "Kl. 18–19 spidslast" |
| Kommune "Vælg" | picked the company, helper stayed open, result out of view | picks the company, closes the helper, scrolls to the result and focuses its heading (reduced motion: no smooth scroll) |
| Home and company width | 46 rem | 76 rem from 1024 px (header and footer follow); secondary pages unchanged |
| Company: "Nettarif C som offentliggjort" | under the chart panel | from 1024 px the right column beside the chart panel; on phones the zone line ends "Se ranglisten eller tariffen som offentliggjort" (in-page link to `#perioder`) |

New test ids: `answer`, `answer-title`, `answer-figures`, `gap`, `move`, `move-saving`. New unit: `priceGap`
(`docs/MODEL.md` case E). New e2e assertion: typing an invalid kWh does not move the input.

## Redesign v2 round 2 (2026-11-21): added, moved, reworded (nothing dropped)

| Item | Before (v2-r1) | After (v2-r2) |
|---|---|---|
| "Dit netselskab" picker and "Ved du ikke" disclosure | own section above the result panel; the panel repeated the name as a visible H2 | first row of the result panel (column 1 from 1024 px); the H2 with the company name stays (`#result`, screen-reader only, still the panel's label) |
| Picker hint "Skriv navnet eller nummeret …" | 14 px muted line | screen-reader only (`aria-describedby`, same text) |
| Picker list | opened on focus, `shadow-lg`, no-match line inside the listbox, arrows did not scroll | opens on click, typing or ↓ (starting on the chosen company); no shadow; the active option scrolls into view; the chosen company is semibold; the no-match line and the match count are a `role=status` line outside the listbox; search matches every word, the URL name, and ø/oe/o, æ/ae, å/aa alike |
| Kommune helper | bordered card, code order, "1 målere" | hairline group inside the panel, kommuner by name, "1 måler"; "Vælg" now focuses the picker (visible ring) instead of the hidden heading |
| Zone line | "DK2, Østdanmark" | adds the link "Sammenlign med de andre" (`/netselskaber#<slug>` once a company is chosen, plain `/netselskaber` for the preset) |
| Notices on home | `no-current` and `season-note` could show together | one slot in priority order: new `bad-slug` (an unknown company in the link is named), then `no-current`, then `season-note` |
| `season-note` | "Kommende sommertarif, gyldig fra 1. april 2027, med spotgennemsnittet fra … til …. Den viser forskellen i nettarif, ikke en egentlig sommerpris." | "Kommende: sommertariffen, 1. april 2027 til og med 16. maj 2027. Spotprisen er det seneste gennemsnit, så tallene viser forskellen i nettarif, ikke en egentlig pris for perioden." (closed rows "til og med"; the spot window stays in the Spot note and Kilde) |
| Tarif note status | "gælder nu" also in the static HTML | "gælder pr. <asOf>" until the visitor's date is known, then "gælder nu"; the note ends with a link "Sådan regner vi" (`/metode`) |
| Gap caption | "… resten er spotgennemsnittet." | "Med moms står nettariffen, netselskabets egen pris, for N % af forskellen; resten er spotprisen, elprisens gennemsnit på markedet." |
| Chart | 18–19 outlined | adds a dashed ink level at the 02–03 price from 02 to 19 (`data-night-level`) and an "02" axis label |
| Readout live region | whole readout incl. buttons announced | one screen-reader line (`hour-announce`: "Kl. 19–20, spidslast, i alt 4,01 kr. pr. kWh inkl. moms") |
| 24-hour table | could widen the page with enlarged text | own horizontal scroll region ("Alle 24 timer", focusable) |
| Answer figures | always two columns | two columns from 19 rem, stacked below (narrow phones, enlarged text) |
| Home wide grid | readout middle, Flyt left (focus went readout first) | readout left, Flyt middle, notes right (DOM order); columns 22 rem / 1fr / 1fr |
| Flyt: legend "Hvad vil du flytte?" | visible 16 px | screen-reader only (the heading and its question name the chips) |
| Flyt: hours | always the preset's hours | Elbil: max(preset hours, ceil(kWh / 11)) on the stated 11 kW charger (`CHARGER_KW`, antagelse); the costs line names the real hours |
| Flyt: Elbil kWh above 253 | a saving from hours counted twice (300 kWh: 28 h, "Kl. 18–22", 69,74 kr. pr. gang, ca. 4.914 kr.) | `kwh-error`: "Med en 11 kW-lader fylder X kWh hele døgnet … højst 253 kWh", no per-run or period figure (`MAX_MOVE_HOURS` × `CHARGER_KW`) |
| Flyt: "Gange om ugen" above 7 | a period figure multiplied past one run a day (999: ca. 874.796 kr. over de næste 25 uger) | `perweek-error` names the cap of one start kl. 18 a day (`MAX_PER_WEEK` = 7), no period figure; the per-run figure stays |
| Flyt: `move-assumptions` | preset text even after edits | "Du regner med X kWh N gange om ugen[, ladet over H timer med en 11 kW-lader (antagelse)]. Forvalget: …" once an input differs |
| Flyt: period figure on the other season | counted today's rows | counts only the shown row's days (`rowSavingLabel`: "på N dage med sommertariffen, X til og med Y"); new `year-none` for an ended row |
| Flyt: next-tariff note | also when the per-run saving does not change | only when it changes |
| Flyt: kWh field for fixed presets | disabled, no reason | read-only, focusable, `kwh-fixed` hint "Fast tal for opvask. Vælg Elbil for at skrive dit eget antal kWh." |
| Flyt: errors | 16 px warm text | the notice style (warm rule, ink text); invalid fields get a 2 px warn border; "1.000" and "1e2" are rejected |
| Flyt: "1 gange om ugen" | plural | "1 gang" |
| Shared link while the bundle loads | after 3 s the default company was revealed | stays hidden; `data-hash-slow-note` offers the company's own page |
| Hash handling | the skip link's `#indhold` reset the season; picking added no history entry; "CERIUS" unknown | foreign hashes are ignored and the state hash restored; a new company is a history entry (Back works); slugs case-insensitive; `vis=flyt` scrolls to the calculator; a loaded link with `&flyt=` scrolls there when the saving is below the first screen |
| Company head | rank sentence, zone line with "Se ranglisten" and "tariffen som offentliggjort" inline | rank sentence; new `rank-spread` strip (all ranked companies' 18–19 nettarif on one scale, this one orange, caption with min and max); zone line; 44 px links "Se <navn> i ranglisten" (`/netselskaber#<slug>`) and, below 1024 px, "Tariffen som offentliggjort" |
| Company Tarif note | validity only | adds "Næste offentliggjorte tarif gælder fra <dato>. Da stiger/falder nettariffen kl. 18–19 fra X til Y kr./kWh ekskl. moms. Se den under tariffen som offentliggjort." (without the kl. 18–19 sentence, over a missing hour or a published 0: "…fra <dato>: se den under …") |
| Company "Beregn besparelsen" | `/#selskab=<slug>` (top of home) | `/#selskab=<slug>&vis=flyt` (the calculator, focused) |
| Company "Flere perioder" marker | did not turn | turns like the other disclosures |
| Leaderboard H1 | "Nettarif kl. 18–19 hos alle netselskaber" | the finding "Kl. 18–19 spænder nettariffen fra <min> til <max> kr./kWh" (falls back to the label) |
| Leaderboard lead | three lines | one line: "Husholdningstariffen pr. <asOf>, ekskl. moms, som offentliggjort. Nr. 1 er billigst." |
| Leaderboard rows | figures only | a shared-scale bar under each name (18–19 nettarif) with a tick at 02–03 (`data-spread`), explained by a new "Søjlen:" note; each row has `id=<slug>` and is marked when targeted; column labels stick while scrolling; a closing link back to home |
| Leaderboard notes | labels in ink | labels semibold muted, like every other note |
| Metode | formula "(spotpris + nettarif + transmissionsnettarif + systemtarif + elafgift) × 1,25"; Krydstjek inside "Hvilken tarif"; Kilde on bare paper | formula with the readout's labels and a muted line "Energinet er transmissionsnettarif plus systemtarif; × 1,25 lægger 25 % moms til"; new `worked-example` (default company kl. 18–19 from the data, link to the same hour on home); own section "Krydstjek"; sections in audit order; two new Flyt bullets (other season, charger hours); the Kilde line closes the Datakilder panel; a closing link back to home; "Kilde" links named per constant |
| 404 | H1, sentence with two inline links, list of 35 | H1, muted line, new `guess` ("Mente du <navn>", from the typed address, in the browser), two 44 px links, the list of 35 |
| Head | theme-color = paper; 404 inherited the home OG card; `interest-cohort` | theme-color = header surface; 404 has its own description and no card; `browsing-topics`; `/favicon.ico`; titles and descriptions shortened, double spaces collapsed |
| Type sizes | px | rem (12/14/16/20/28/36 px at the default size; the browser's font setting now scales them) |

New test ids: `bad-slug`, `hour-announce`, `year-none`, `kwh-fixed` (id), `rank-spread`, `worked-example`, `guess`;
attributes `data-night-level`, `data-spread`, `data-hash-slow-note`. New units: `rowSavingLabel`, `yearlySaving(…, only)`,
`chargeDate` for ended rows, `keepTogether`, stricter `parseNum`. New e2e: `tests/e2e/review-r2.spec.ts` (8 tests).

## Funnel 20261125g: DK-prefixed postal address

The home company picker accepts `DK-8000 Aarhus C` (also lowercase `dk-`) through the existing kommune option. Choosing it opens the kommune helper and preserves the preset until a company is chosen. A prefixed postcode without a town offers the existing helper only. No routes, controls, figures or data sources were added or removed.
