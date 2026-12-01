# Tarifspænd

Static Danish open-data tool. See README.md, PRODUCT.md, DESIGN.md, docs/STATUS.md, docs/MODEL.md.

Rules: every number on screen comes from data/ (via `npm run data`) or src/lib/constants.ts (with source and
verified date) and sits in a block with a `data-testid="source"` line. Missing values render as missing, never 0.
No third-party requests, no cookies, no analytics.

## taste
- Cool grid-grey paper (`#eef1f3`) with petrol accent (`#005f73`); deliberately not cream + terracotta, and not
  Lønspænd's cobalt. Same studio calm, own identity.
- One typeface, IBM Plex Sans, tabular figures. Six sizes max.
- The 24-hour stacked chart is the one bold element; everything else stays quiet. The 17–21 spidslast band is a
  soft warm shade behind the bars, named in text, not just colour.
- Nettarif sits at the bottom of every stack: it is the subject, and a baseline-anchored segment is easiest to compare.
- One colour per cost component, identical on every page; text never wears the series colour.
- Published tariff values are printed with all published decimals (no rounding away); computed totals use 2
  decimals, computed components 3.
- The selected-hour breakdown doubles as the legend; prev/next buttons (44 px) are the tap targets, bars are not.
- No eyebrow labels in caps, no "→" on links, no middle-dot meta strings, no numbered section markers.
- Wordmark: the approved Recraft mark (direction B, four-bar peak: petrol bars, nettarif peak; 2026-11-18) next to live
  "Tarifspænd" in Plex Sans semibold. The mark is the logo everywhere: header, favicon, touch icon, OG card.
- Critic round 1 (2026-11-18): no cards inside cards; result panels go full-bleed below 640 px; the answer (two
  figures) comes right after the company name; validity text goes below the chart.
- Moms is a neutral grey in the chart; nettarif orange is the only warm colour, so the subject stands out.
- In "flyt forbruget" the per-run saving is the one big figure; the period saving is second; the two costs are one line
  (on a phone it may break between the two costs, never inside one).
- Never say "om året" unless all 52 weeks (364 days) have a published tariff; otherwise "over de næste N uger", or
  "over de næste N dage" when the covered days are not whole weeks (the saving is prorated per day, never a full week
  for a few-day slice). "De næste" only when the covered days run unbroken from today; with a publication gap say
  "på N dage med offentliggjort tarif mellem <første> og <sidste>".
- The period saving leaves out days whose row is published as 0 in every hour (their per-run figure lacks the nettarif): the
  figure then says "på N dage med kendt nettarif mellem ...", the note names the left-out days, and no part line shows the
  spot-only figure (`yearlySaving().zero` in src/lib/cost.ts).
- With no season in the URL the explorer shows the row in force now; the toggle marks that row's season as "(nu)".
- "Krydstjekket" belongs to one period and its 24 prices, never to a company.
- Season toggle labels say which row is current ("Vinter (nu)", "Sommer (fra apr. 2027)").
- "Gælder nu" follows the visitor's Danish date (never before asOf; src/lib/today.ts). Static pages (company page,
  leaderboard) say "pr. <asOf>" and show one warm notice once the row they present has ended; the explorer shows a
  muted "hentet …, for N dage siden" line after 10 days. One notice at a time, above the figures, never over the chart.
- Validity wording: closed rows "X til og med Y"; open rows "fra X, uden slutdato" (never "til og med indtil videre").
- The elafgift sentence is read from EA-001 with its period; no rate is typed into component text.
- Company page titles name no season ("<navn>: nettarif time for time").
- Equal nettarif kl. 18–19 shares one rank (1, 2, 2, 4) on the ranking, the company page and its snippet; the company page
  names the companies it shares the rank with, and the ranking explains "Samme nr." once, only while a tie exists.
- An address typed in the company box ("Vestergade 12, 8000 Aarhus C") is read by its postal town, the words after the last
  postnummer (`addressTown` in src/lib/search.ts), so it offers that kommune; a postal town that is no kommune name says so
  ("Postbyen «Hellerup» er ikke navnet på en kommune."), never the supplier note. A postnummer alone still names no kommune.
- Each kommune has a static page, `/kommune/<ascii-navn>` (`kommuneSlug`), answering "which company?" from the E17 meter
  counts in the helper's words, with no price (prices depend on the visitor's date, meter counts do not); where 2+ companies
  have meters it opens the home helper on that kommune (`#vis=kommune&kommune=<slug>`), the preset still a preset.
- The kommune helper prices each listed company with the whole price kl. 18–19 inkl. moms it shows once chosen (same season),
  and opens with the range across them ("ligger mellem X og Y kr./kWh ..., en forskel på Z"), or "den samme ... så det ændrer
  ikke prisen" only when every listed company is priced. A row published as 0 gets no price and no conclusion is drawn over it.
- A ranked company page's meta description leads with its rank, in the head's words ("<navn> har den 7. dyreste nettarif
  kl. 18–19 af de 34 i ranglisten: …"), within the first 100 characters; unranked pages keep the plain sentence.
- A notice that depends on the visitor's date is never inserted after mount above content: the static page prints one hidden
  notice per date range and `DatedScript` shows the visitor's one before the first paint (src/lib/notice.ts, src/lib/dated.ts).
- The ranking's meta description is its H1's finding: the range kl. 18–19, the company at each end ("hos N selskaber" when an
  end is shared) and the ranked count ("de 34 rangerede"), never every listed company (`leaderboardSnippet` in src/lib/cost.ts).
- The middle of the ranking (median of the ranked nettariffs kl. 18–19, `medianPeak` in src/lib/cost.ts) is named under the
  ranking's heading and in a ranked company page's head, which also says how far its own value is from it ("0,359 kr./kWh
  højere"); the strip marks it with a long ink tick ("den lange streg"). An odd count prints the published value, an even
  count the mean of the two middle values with 3 decimals.
- The per-run saving line under the answer (Elbil, 18 kWh, from kl. 18; `AnswerSaving`) is on the home page and on every
  company page whose row is not published as 0, from the same row as the figures above it; on the company page its link
  opens the home calculator for that company, and the panel's Kilde names the Elbil kWh source (FDM).
- The 404's "Mente du" guess is in the static HTML (row and one hidden link per company); `GUESS_SCRIPT` shows the guessed
  ones before the first paint and must give the same result as `guessCompanies` (unit test over every slug's near misses).
- Redesign round 1 (2026-11-20, reference: OWID chart page, docs/redesign/REFERENCE.md):
  - The answer figures say "Hele prisen kl. 18–19, inkl. moms"; nettarif-only figures always say "ekskl. moms".
  - Company page: name, rank line, nettarif figure, zone, then the chart block opens with its title and the two figures. Netselskab nr. and GLN
    live in the source line; code, period and spot window in the validity line below the chart.
  - The cross-check status (CheckLine) sits with the validity text below the chart, as a muted line in both states;
    the warm block is kept for the one notice above the figures. The recorded check result sits under its period.
  - Columns of figures align on the decimal comma (`Dec`, text unchanged, never wraps inside a number).
  - Leaderboard: short row labels ("Flad tarif", "Krydstjekket") explained once in a labelled note above the table;
    only cross-checked rows are marked.
  - Every source line starts with a semibold "Kilde:". Every page builds its own OG card (`src/lib/seo.ts`).
  - Running text has a 62ch measure and text-wrap pretty; headings balance.
  - A flat shown nettarif gets a muted note in "flyt forbruget": the per-run saving then comes from spot only.
- Redesign round 2 (2026-11-21, core flow):
  - One title per chart block, above the two figures; the unit is the y-axis caption. The figure labels are the binding "Hele prisen kl. 18–19, inkl. moms". (v2-r1: the title is now the finding, see below.)
  - Under the chart: the readout, the table toggle right under its total, then one note list (Spot, Tarif, Krydstjek,
    Elafgift), each line led by its semibold label, 14 px muted. Then Kilde. (v2-r1: on the home page the notes close the
    panel under "Om tallene", after the calculator; beside the readout only from 1024 px. The company page keeps them
    beside the readout from 640 px.)
  - One notice style everywhere (`NOTICE` in `src/lib/ui.ts`): a thin warm rule and ink text, never a filled block
    (the warm fill means the 17–21 band) and never warm text.
  - The season toggle is ordered by date. A row whose months mostly belong to the other season (1 Sep–31 Dec) is named
    by its months ("Sep.–dec. 2026 (nu)", "tariffen for sep.–dec. 2026"), and its period heading drops the season.
  - Flyt forbruget: preset assumptions sit under the inputs at 14 px; the period saving has one 14 px note, tariff change
    first, with the per-run saving under the next tariff; the price caveats go in the source line.
  - Company page head at body size: "Nr. N af M" semibold, "rangerede netselskaber kl. 18–19, den K. dyreste/billigste
    (nr. 1 er billigst)", then the nettarif sentence; no third figure tier above the chart's two figures (paired critic:
    a 20 px rank line plus a separate nettarif figure made the head outweigh the name). "Se ranglisten" sits in the zone
    line. The calculator link is an outlined button, the panel's last row.
  - A published 0 nettarif keeps a thin orange baseline under its bars, so the subject never vanishes from the chart.
- Redesign round 3 (2026-11-21, secondary pages, mobile, accessibility):
  - Every data table sits on a surface panel (full-bleed below 640 px), never on bare paper and never in nested cards;
    prose stays on the paper. `/metode` constants are hairline rows in one panel, not a stack of cards.
  - Leaderboard: one line per company from 640 px; the name link covers its cell as the tap target; ranks right-aligned;
    the note above the table has one labelled line per term ("Flad tarif", "Krydstjekket", "Ikke med").
  - The header marks the current page (semibold, petrol underline, `aria-current`).
  - Dates never break after the day; numbers never part from their unit.
  - Pipeline text is shown as written, but ISO dates and the field name "ValidFrom" are read in Danish on screen.
  - The 404 lists every company page (most broken links are mistyped company URLs); footer at the screen bottom.
  - Forced colours keep the chart's series colours and mark selected controls with the system highlight.
- Redesign v2 round 1 (2026-11-21, task-first structure; `docs/redesign/DESIGN.md` is the rulebook, `TASKS.md` the
  reader tasks, `ROUNDS.md` the scores):
  - The chart block is headed by the finding the reader can repeat, built from the two shown figures: "Kl. 18–19 koster
    en kWh 2,11 kr. mere end kl. 02–03"; one caption under the figures names the nettarif share ("Med moms står nettariffen for
    50 % af forskellen, resten er spotgennemsnittet"). No gap or a missing price: the label "Pris pr. kWh, time for time".
  - Home is one result panel in reader order: answer, chart, readout, "Flyt forbruget", "Om tallene" (notes), one Kilde
    for the whole panel. The audit path never sits between the answer and the decision.
  - From 1024 px home and company pages go wide (76 rem): home has the answer and calculator beside the chart, readout and
    notes side by side under it; the company page has the published tariff beside the chart. Secondary pages stay 46 rem.
  - In "flyt forbruget" the saving comes right after the presets and keeps its height while the visitor types; only the
    amount is big ("Du sparer **37,16 kr.** pr. gang"), so the line never wraps; errors sit under the inputs.
  - Lead under the H1 is one line (source and date). The readout's hour and band share one line.
- Redesign v2 round 2 (2026-11-21, review round: five checkers and a task critic, then one fix pass):
  - The picker is the result panel's identity row; the company is named once (the panel's H2 is screen-reader only).
  - Every figure in "flyt forbruget" comes from the row the panel shows; on the other season the period counts only that
    row's days ("på N dage med sommertariffen, X til og med Y"). An Elbil charge takes ceil(kWh / 11) hours (11 kW,
    antagelse); once an input differs, the assumption line starts "Du regner med …" and calls the preset "Forvalget".
  - The chart marks the finding's second hour: a dashed ink level at the 02–03 price, carried across to 19.
  - The company page shows the rank's spread: one tick per ranked company on a 0–max scale, this company orange. The
    leaderboard is headed by the 18–19 range and has a shared-scale bar per row; its rows are link targets.
  - /metode carries a worked example from the data (default company, kl. 18–19) under the formula, which uses the
    readout's five labels.
  - Type sizes are rem. One notice slot in priority order (unknown link, no row in force, other season).
- Funnel 2026-11-21: until the visitor or their link names a company, the preset (Radius, about 30 % of E17 meters) is
  called a preset under the picker ("Forvalgt, fordi det har flest målere. …"); the label "Dit netselskab" alone made a
  first visit read another company's prices as the visitor's own. The line goes once a company is chosen.
- Funnel 2026-11-22: a visitor who does not know the company types the town, and 97 of 98 kommune names matched no
  company ("Intet netselskab matcher «Aarhus»", a dead end in the first control). From three letters the picker offers
  "Netselskaber i <kommune>" after the companies; it opens the kommune helper (meter shares, address finder, "Vælg"),
  never picks a company for the visitor, because the kommune does not decide the company.
- Funnel 2026-11-22 (2): a shared link with a near-miss name ("#selskab=radius", "trefor", "791") said "som vi ikke kender"
  and showed the preset, while the 404 already guessed. The unknown-link notice now offers "Mente du" with every equally
  close company (one guess function for both, `src/lib/guess.ts`); it never picks one, because "trefor" fits two companies.
- Funnel 2026-11-22 (3): a search that matched nothing ("Norlys", "8000") said "Se hjælpen under feltet" in a box that
  covered the helper, and leaving the box wiped the search. The no-match list now has one option, "Find dit netselskab ud
  fra kommune eller adresse", that opens the helper; a postcode is told it does not decide the company, a name that the
  supplier is not the grid company. It names no company and guesses no supplier-to-company mapping.
- Funnel 2026-11-22 (4): the reader's first task starts from a friend's link, but the home page's canonical URL has no hash
  and Safari on iPhone shares the canonical URL without the fragment (WebKit bug 250317), so a page shared with the
  browser's own button opened on the preset. The result panel ends with "Del linket" (Web Share, else clipboard), which
  hands over `#selskab=…` and a chosen season; the muted line says why the browser's own button may not do. Above the Kilde,
  never in the first screen; nothing stored.
- Funnel 2026-11-22 (5): "Sammenlign med de andre" opens the ranking on the visitor's row, but the only in-site way back
  ("Se hele prisen time for time hos dit netselskab", or the logo) opened the preset, so the comparison cost the choice.
  The marked row (`:target`) now offers "Hele prisen time for time" for that company, and the closing link names it and
  carries `#selskab=`. Without a company in the hash both stay as before; nothing stored.
- Funnel 2026-11-22 (6): #17 kept the company only on "Sammenlign med de andre"; the header, the footer and the panel's "Sådan regner
  vi" still dropped it, and the method page's "Se prisen time for time hos dit netselskab" opened the preset. The site's own links
  now carry the company the visitor or their link named (`CarryLink`, in memory for the tab, never the preset): the ranking opens
  on its row, `/metode?selskab=` names it in the way back, the logo returns to it. Without a company the links stay plain.
- Funnel 2026-11-22 (7): the method page's worked example was always the preset ("Radius kl. 18–19 = 4,01"), so a visitor who
  came from "Sådan regner vi" with another company could not rebuild the figure they saw (Dinel 3,40). It now follows
  the company named by `?selskab=` or carried in the tab, the same lookup as the closing link; without one it is the preset.
- Funnel 2026-11-23 (3): the leaderboard is built on asOf, and once a listed row ended its notice only said "For 1 selskab er
  tariffen i listen ikke længere gældende", without naming it; a row longer than 14 days carried no date at all (FLOW, Zeanet
  and TREFOR El-net Øst end 30 November). A visitor from a search could not tell whether the rank they read was still true.
  The notice now names the ended companies with a link to their page, and each ended row says "Gjaldt til og med …",
  decided on the visitor's date. Ranks stay the snapshot's (the page says "pr. <asOf>").
- Funnel 2026-11-23 (4): the company box matched each typed word as written, so the usual spellings "Trefor Elnet",
  "Ikast Elnet", "Radius El-net" or "Nordenergi" found nothing and were told "Netselskabet er ikke det selskab, du køber strøm
  af", which is false for a grid company. A typed word now also matches the name with spaces, hyphens and dots ignored
  (`matchesCompany` in `src/lib/search.ts`); a supplier name ("Norlys") or a postcode still finds nothing, and no kommune name
  gains a company match.
- Funnel 2026-11-23 (5): "Del linket" handed over the company and season only, so a visitor who typed their own car
  (40 kWh, 5 times a week) sent a friend the preset's saving. The link now adds `&flyt=…[&kwh=…][&gange=…]` once the
  inputs are not the first preset's, and the share line names "din beregning (…)". Never an invalid field; a rejected
  number in a link falls back to the preset's own number, not an error. The address bar stays the company link.
- Funnel 2026-11-23 (6): a direct visitor to the ranking (header, a search) scrolled to find their row among 35: on a phone
  the median row ended 2.57 screens down, the last 4.10 (ROUNDS.md, open after v2-r2, item 4). "Find dit netselskab i listen"
  at the top of the list panel is a native select, A–Å, that sets `#<slug>`: the same marked row and way back as "Sammenlign
  med de andre". It says the rank to screen readers in a status line, never adds a second rank figure on screen, and is
  hidden without JavaScript. Nothing stored.
- Funnel 2026-11-23 (7): "Flyt forbruget" moved every load away from kl. 18, so a visitor who plugs in at 21 read the kl. 18
  saving (Elbil preset, median over the companies 28,40 kr.) instead of theirs (9,31 kr.). A native select "Du starter normalt"
  (kl. 00–23, default 18) under the inputs sets the heading, the cost line and both savings, survives a preset change, and
  goes in "Del linket" as `&fra=` when it is not 18. A start that is already the cheapest says so and saves 0,00 kr. Nothing stored.
- Funnel 2026-11-23 (8): a "Del linket" link with a calculation (`&flyt=…`) was sent for its saving, but the friend landed at
  the top and the saving ended 1.94 screens down on a phone (1.42 at 768, 1.05 at 1440). Opened from the address bar, such a
  link now scrolls to "Flyt forbruget" and focuses its heading when the saving is below the first screen (the same reveal as
  `vis=flyt`, run after the render); never on Back, never under the unknown-link notice; a plain company link still opens on
  the answer. The lead names the company again ("Regnet med vintertariffen hos <navn> ovenfor"): v2-r1 dropped it when the
  calculator sat under the picker, but a link that opens on the calculator leaves the picker 1.6 screens up. Nothing stored.
- Funnel 2026-11-23 (9): "Del linket" on a first visit offered "Send prisen for Radius Elnet A/S" and handed over
  `#selskab=radius-elnet`, so the friend's page took the preset for a choice and dropped the "Forvalgt" note (the 2026-11-21
  fault, passed on by link). While no company is chosen the row says "Send siden til en anden.", the link names no company
  (`/`, or `#flyt=…` / `#saeson=…` with what the visitor chose) and the friend sees the preset called a preset. Same rule
  as the carried links: the preset is never handed over as a choice. Nothing stored.
- Funnel 2026-11-23 (10): the season toggle went through the company choice, so one tap on the preset's "Sommer" dropped the
  "Forvalgt" note and wrote `#selskab=<preset>`; the share row, "Sammenlign med de andre", the header links, a reload and the
  friend's page then read the preset as the visitor's own (the 2026-11-21 fault, reached by a season tap). On the preset the
  toggle now sets the season only (`#saeson=…`); the note, or the unknown-link notice, stays. An own hash without `selskab`
  shows the preset, called a preset (Back from a choice included). On a chosen company the toggle is unchanged. Nothing stored.
- Funnel 2026-11-23 (11): the company page is built on asOf, so once the row in its chart ended, the notice named the first
  row after it ("Fra 21. november gælder en ny tarif; den står under «Kommende»") even when that row had ended too, and the
  row in force was still labelled "Kommende" (Aal on 23 November: the third of four, from 30 November inside the closed
  "Flere perioder"; every company on 1 January until the refresh is merged). The notice now names the row in force on the
  visitor's date with a link that lands on it (opening "Flere perioder" when needed), and the period labels say "Gælder nu"
  and "Tidligere" on that date (`PeriodLabel`); static HTML and the snapshot date keep "Gælder pr. <asOf>" and "Kommende".
- Funnel 2026-11-23 (13): the period saving in "Flyt forbruget" was one figure across several tariffs ("ca. 2.707 kr. over
  de næste 180 dage" for Radius: 37,16, 38,92 and 25,61 kr. pr. gang), and the note only said it "er ikke prisen pr. gang
  ganget op", so no reader could check it from the screen. Under the note, "Beløbet, tarif for tarif" now lists one line per
  per-run saving: its days (one or two date ranges, else "N dage mellem … og …" for Aal's alternating slices), the kr. per
  run and whole kroner that add up to the figure (largest remainder, `wholeParts`). Only when there is more than one
  per-run saving, never for the other season's days (`only`). Below the period figure, so nothing above it moves.
- Funnel 2026-11-24: T2 ("how much per charge?") was answered only in "Flyt forbruget", past the readout: 2.25 viewports
  down on the primary 360 × 740 phone, 2.02 at 375 × 812 (one scroll is 2.0); the line ends at 1.14 and 1.01. A line under the answer's gap caption now
  states the calculator's opening figure with its inputs named ("Elbil (18 kWh) startet kl. 03 i stedet for kl. 18: du
  sparer 37,16 kr. pr. gang. Regn med dine egne tal"), from the same `runMove` as the big figure. It is a fixed scenario,
  not a mirror of the inputs: a line above the inputs that changes height on typing would move the box under the finger.
- Funnel 2026-11-24 (5): the ranking says "Nr. 1 er billigst" and the company page "den 2. dyreste", and nothing said the grid
  company cannot be chosen, so a reader could leave to "switch to nr. 1". The ranking now says it under its lead, with its
  source (forbrug.dk, `GRID_FIXED`), and offers "Beregn, hvad du sparer" (the named company's calculator, else `#vis=flyt`
  on the preset, still called a preset). The company page says it after the chart, above its calculator button, never in
  the head (it pushed the answer figures below the first screen). Nothing stored.
- Funnel 2026-11-24 (8): at 360 px (the primary phone) the semibold current link made the header's nav 3 px too wide, so the
  ranking and every company page opened with a two-line header (89 px, not 45) and a search visitor's answer figures ended
  at 0.989 of the first screen (0.93 after). Each nav label reserves its semibold width (an aria-hidden copy), the last
  link's padding hangs into the page margin, and the header is one line from 347 px on every page. Below that it wraps.
- Funnel 2026-11-24 (9): a row published as 0 in every hour (Kimbrer Elnet, Sep.–dec. 2026, 4.661 meters in Vesthimmerland)
  got no price in the kommune helper and no rank, but "Vælg", the company page and its snippet still said "Hele prisen
  kl. 18–19, inkl. moms 2,71", "koster en kWh 0,96 kr. mere end kl. 02–03", "Nettariffen er den samme i de to timer" and
  "du sparer 16,70 kr. pr. gang", conclusions over a 0 the page itself says is not a free grid. On such a row (`zeroGrid`)
  the answer is titled "Pris pr. kWh uden nettarif, time for time", the figures say "Uden nettarif kl. …", one caption says
  it is not the whole price, the saving line under the answer is not shown, the calculator's note says its per-run figure
  lacks the nettarif's part, and the snippet says what the price list shows. Figures, chart and readout stay as published.
- Funnel 2026-11-24 (10): a visitor who cuts a company address short ("/netselskab/radius-elnet" to "/netselskab") lands on the
  404, and its guess offered "Mente du Netselskabet Elværk A/S" (the one slug that starts with "netselskab"), naming another
  company as the page they meant. The company folder with no company ("/netselskab", "/netselskab/", "/netselskaber/",
  `LIST_PATH`) now offers "Alle netselskaber" (the ranking, which lists every company) and no company, in the static HTML
  and the inline script alike. A company under the folder keeps its own guess.
- Funnel 2026-11-24 (11): T6 ("does it change in January?") had no answer in words. The Tarif note on home and on the company
  page only said "Næste offentliggjorte tarif gælder fra 1. januar 2027", so a reader had to find two tables and compare
  them; on asOf 19 of the 28 companies with a later row publish a dearer kl. 18–19 (TREFOR El-net Øst 0,852 to 1,26 from
  1 December, Elektrus 0,3263 to 0,668 from 1 January), 7 a cheaper one, 1 the same, and Kimbrer goes from a published 0. The note now adds "Da stiger
  nettariffen kl. 18–19 fra X til Y kr./kWh ekskl. moms" (or "falder", or "Da er … den samme, X"), both values as published
  (`nextPeakChange` in `src/lib/cost.ts`). No sentence over a missing hour or a published 0 (a 0 is not a free grid).
- Funnel 2026-11-24 (o): a visitor from a friend's link (T1) saw their company's two prices on the home page but no rank, so
  "is it dear?" took a tap on "Sammenlign med de andre" and a scroll to the row; the rank lived only on the ranking and the
  company page. The zone line now says the ranking's own rank before that link ("Nettariffen kl. 18–19 er den 3. dyreste af
  34."), with the same words and shared ties as the company page (`rankLine` in `src/lib/cost.ts`). Only while the panel
  shows the very row the ranking ranked (asOf): the other season, a later tariff or an ended Aal slice gets no rank, and an
  unranked company (0 in every hour) none. The answer figures move down 0.02–0.03 viewports on a phone and stay in the
  first screen.
- Funnel 2026-11-24 (r): in 50 of the 98 kommuner only one company has consumption meters (E17, November 2026), but the kommune
  helper still showed a list of one with "Vælg" under "Den sikre vej er adressesøgningen", so a visitor who does not know
  their company (T4) got no answer. The helper now says "Kun <navn> har forbrugsmålere i <kommune>, så bor du i kommunen, er
  det dit netselskab." (`soleCompany` in `src/lib/meters.ts`), and `/metode` says when it does. The company is still chosen
  by the visitor's own "Vælg"; a kommune with two companies, even one meter (København: Cerius 1), gets no such line.
- Funnel 2026-11-24 (s): T1 starts from a friend's link, but the link preview cannot name the company (the hash never reaches a
  server, so every shared home link gets the home card) and the share sheet sent only a title and the address. With a named
  company "Del linket" now sends the two answer figures as the message ("Hos Cerius A/S koster en kWh 4,11 kr. kl. 18–19 og
  1,92 kr. kl. 02–03, hele prisen inkl. moms."), from the same row as the panel (`shareText`), with the season when the link
  carries one. No message on the preset, a row published as 0 or a missing hour; the clipboard keeps the bare link.
- Funnel 2026-11-25: on the primary 360 × 740 phone the company page's answer figures ended below the first screen on 34 of
  35 pages (median 760 px; the check compared with 812, not the viewport). Below 640 px the head drops its "Alle
  netselskaber" line (the header's marked "Netselskaber" and "Se ranglisten" lead to the same ranking) and the zone line
  reads as on home ("DK2, Østdanmark.", "Elspotområde" kept for screen readers): median 687 px (0.93). A caveat about the
  price (`company-flags`) or a shared rank may still push the figures down; first-screen checks use the viewport height.
- Funnel 2026-11-25 (e): in 10 kommuner one company has over 99 % of the consumption meters while others have a handful
  (København: Radius 381.347 of 381.348, Cerius 1; Randers: N1 131 62.337, Konstant 1), yet the helper opened on "ligger mellem
  ... en forskel på 0,30 kr./kWh" in bold, as if the visitor's company were a toss-up. The helper now leads with "<navn> har N af
  de M forbrugsmålere i <kommune> (over 99 %), så bor du i kommunen, er det næsten sikkert dit netselskab." (`mainCompany` in
  `src/lib/meters.ts`); the gap stays, unbolded, and every row stays. `/metode` counts these kommuner. Still the visitor's "Vælg".
- Funnel 2026-11-25 (f): the ranking says "der er kun ét, som ejer kablerne ved din bolig" and asks "Find dit netselskab i listen",
  a select by name, so a reader who does not know which company is theirs (T4) had no way from the ranking to find out. Under the
  select, "Ved du ikke, hvilket du har? Find det ud fra kommune eller adresse" opens `/#vis=kommune`: the home page's kommune
  helper on the preset (still called a preset), focus on the kommune select, as a typed town opens it. With `selskab` in the
  hash `vis=kommune` is ignored. The visitor still chooses with "Vælg"; nothing stored.
- Funnel 2026-11-25 (j): a misspelt company in the box ("Radus", "Cerus", "Dinell", "trefr") matched nothing and was told
  "Netselskabet er ikke det selskab, du køber strøm af", false for a grid company, while the 404 and a link already said "Mente
  du". With no match the line now ends "Mente du:" and lists every equally close company above "Find dit netselskab ud fra
  kommune eller adresse" (`boxGuesses` in `src/lib/guess.ts`). Only the first typed word is guessed on ("Aarhus Elnet" and
  "Norlys Elnet" were near misses of Radius Elnet and Vores Elnet as a whole); an address, a number or a supplier ("Norlys",
  "Andel Energi", "EWII") guesses nothing and keeps its sentence. Never chosen for the visitor; nothing stored.
- Funnel 2026-11-25 (k): a misspelt town in the box ("Fredriksberg", "Københaven", "Næsved", "Rosklide") matched no company
  and no kommune and was told "Netselskabet er ikke det selskab, du køber strøm af", while the town spelt right opened the
  kommune helper. With no match the "Mente du:" list now also offers "Netselskaber i <kommune>" (after any company guess,
  above the helper option); a tap or Enter opens the helper on that kommune, as a typed town does (`placeGuesses` in
  `src/lib/guess.ts`). Only one dropped, added or swapped letter and the same first letter count: a replaced letter or two
  edits offered real postal towns the wrong kommune (Hellerup gave Ballerup, Hørning Herning, Kastrup Høje-Taastrup). An
  address guesses no kommune (its postal town keeps "Postbyen «…» er ikke navnet på en kommune"). Nothing chosen or stored.
- Funnel 2026-11-25 (l): "Kbh", the usual short form of København (the kommune with the most meters, 381,348 of 3,652,249),
  matched nothing in the box and was told "Netselskabet er ikke det selskab, du køber strøm af"; so did its postal forms
  ("Kbh. K", "2200 Kbh N"). A typed town word "Kbh" now reads as København (`TOWN_SHORT` in `src/lib/search.ts`), so it
  offers "Netselskaber i København" like the full name. Only the whole word counts; nothing chosen or stored.
- Funnel 2026-11-25 (m): a visitor from a search who opens a company page's "Har målere i …" and does not find their kommune
  has another company, but the list's only way on was the external address finder (T5 to T4). The list now ends "Bor du i en
  anden kommune? Find dit netselskab ud fra kommune eller adresse", a link to `/#vis=kommune`: the home page's kommune helper on
  the preset, still called a preset, never this company. Inside the closed disclosure, so the head keeps its height.
- Funnel 2026-11-25 (n): typing a kommune's full name with "kommune" or "regionskommune" ("Aarhus kommune", "Københavns
  Kommune", "Bornholms Regionskommune") matched 0 of 98 kommuner in the box and was told "Netselskabet er ikke det selskab, du
  køber strøm af". `matchesPlace` and `townWords` (`src/lib/search.ts`) now skip a trailing "kommune" / "regionskommune" (with a
  genitive "-s" right before it allowed as an exact word match, and at least three letters before the suffix), so all 98 open
  the kommune helper like the bare name and a misspelt town with "kommune" still offers "Mente du". Nothing chosen or stored.
- Funnel 2026-11-25 (o): typing a grid company with a generic word not in its DataHub name ("N1 Elnet", "N1 Net", "N1
  netselskab", "Cerius Elnet", "Dinel Elnet", "Konstant Elnet", "Radius netselskab") missed in the box — for N1 (833,383 of
  3,652,249 meters, 22.8 %, too short for `boxGuesses`), it matched nothing and gave the false supplier message.
  `searchCompanies` (`src/lib/search.ts`) runs strict `matchesCompany` first (now also matching the hyphenated slug like
  "N1-131"), and only on zero matches drops generic grid-company words ("elnet", "el-net", "el net", "net", "netselskab",
  "netselskabet"); a lone two-character stem ("N1") must match a whole name/slug word and cannot be digits only, so suppliers
  ("Norlys Elnet") and towns ("Aarhus Elnet") still match nothing. Nothing chosen or stored.
- Funnel 2026-11-25 (p): in 8 of the 38 shared kommuner (545,140 of 3,652,249 meters, 14.9 %, Aarhus and Odense among them),
  2–4 companies hold over 99 % of the meters while 1–2 border companies with under 1 % (1–16 meters) lie outside their price
  range and drove the kommune helper's bold gap (Aarhus: Konstant 151 at 3,39 and Dinel at 3,40 differ by 0,01 kr./kWh, while
  N1 131's 2 meters at 3,69 turned it into a bold 0,30 kr./kWh gap, 0,80 in summer; Odense: 0,12 became 0,36 from 1 meter).
  When two or more companies with at least 1 % each together hold over 99 % (`majorCompanies` in `src/lib/meters.ts`), all of
  them are priced and the remaining <1 % meters widen the range, `kommune-spread` now leads with the range and bold gap of
  those >99 % companies and follows with the full-list range ("Med den sidste måler / de sidste N målere i listen er spændet
  X–Y kr./kWh."). Every company row stays, nothing is chosen, and kommuner where <1 % rows stay inside the range keep the
  plain line. `/metode` states the rule.
- Funnel 2026-11-26 (a): N1 (`n1-016`, `n1-131`, `n1-344`, 833,383 of 3,652,249 meters, 22.8 %) has a two-character first
  slug word ("n1"), so `guessCompanies` and `GUESS_SCRIPT` (`src/lib/guess.ts`) rejected `/#selskab=n1`, `/netselskab/n1`,
  `n1-elnet` and `n1-as` with no guess, offered the wrong companies (`NOE Net`, `L-Net`, `Aal El-Net`) on `n1-net` and
  `n1-el-net`, and gave the false supplier message for "N1 Aarhus" / "N1-elnet" in the box (`boxGuesses`). An exact
  two-character first slug word now matches on its own (never a prefix or fuzzy edit, so "ok", "se", "ra" and two-digit
  numbers still guess nothing) and scores 1.5 inside compound strings (closer than 2-edit look-alikes, while 1-edit typos
  like "n1-16" or "n1-132" still prefer their own company). Nothing chosen or stored.
- Funnel 2026-11-26 (c): the 404 asked "Ledte du efter et netselskab?" and listed 35 company names, so a visitor who does not
  know which company is theirs (T4) could only guess a name; the ranking (2026-11-25 (f)) and the company page (2026-11-25 (m))
  already opened the kommune helper. Under that heading, "Ved du ikke, hvilket du har? Find det ud fra kommune eller adresse"
  now links to `/#vis=kommune` (the preset, still called a preset). Static HTML, so it moves nothing after load; the guess row
  above it is unchanged. Nothing chosen or stored.
- Funnel 2026-11-26 (c): most towns are not kommune names (Hinnerup is in Favrskov, Nykøbing F in Guldborgsund, Nørresundby in
  Aalborg, Skjern in Ringkøbing-Skjern), and a typed town matched no company and no kommune and was told "Netselskabet er ikke
  det selskab, du køber strøm af"; an address in such a town got "Postbyen «Hinnerup» er ikke navnet på en kommune". When no
  kommune name matches, the town's whole name (Danmarks Statistik BY1, `data/byer.json`, 1,437 towns, `townPlaces` in
  `src/lib/search.ts`) offers "Netselskaber i <kommune>" with "<by> er en by i kommunen" under it, once per kommune the town is
  listed in. Never a prefix ("Nykøbing" alone names none) and never a big-city district that is no town of its own ("Viby J",
  "Hellerup", "Valby"). The list is a file of its own, fetched from the site once a search reaches 3 letters, never on load.
  Postcodes still name no kommune (DAWA is 410 Gone). The visitor still chooses with "Vælg"; nothing chosen or stored.
- Funnel 2026-11-27 (b): most people know their town, not their kommune, and the kommune page (2026-11-27 (a)) named no town,
  so a searcher for "netselskab Hinnerup" had no page to land on and a visitor could not check that their town is in the
  kommune. Under the company list, each kommune page now lists its Danmarks Statistik BY1 towns in Danish order ("Byer i
  Favrskov. Bor du i en af dem, er det svaret ovenfor, der gælder:"), a name listed in other kommuner too saying "(også i
  <kommune>)" with links to their pages (`kommuneTowns` in `src/lib/meters.ts`); the Kilde adds BY1. Static HTML, read at
  build time, never in the client bundle; the 11 kommuner with no town of their own in BY1 (København, Frederiksberg, ...)
  show no list. Nothing above the list moves.
- Funnel 2026-11-27 (c): the kommune pages spell æ, ø, å as ae, oe, aa ("/kommune/koebenhavn"), but 25 of the 98 names are as
  often written with o and a ("kobenhavn", "hoje-taastrup"), and people also type the Danish letters, capitals or "-kommune".
  Each landed on the 404 with no guess or a wrong company ("Mente du NOE Net" for "/kommune/hoje-taastrup", Cerius and Radius
  for "/kommune/aarhus-kommune"). Under the kommune folder (`KOMMUNE_PATH` in `src/lib/guess.ts`) the 404 now offers "Mente du
  **Netselskab i <kommune>**" and never a company: an exact `kommuneKey` (aa/ae/oe read as a/a/o, trailing "kommune" dropped;
  the whole name or a hyphen part of four letters or more, so "lyngby" offers Lyngby-Taarbæk) wins, else one dropped, added
  or swapped letter with the same first letter (`oneOff`, never a replaced letter: "horning" offers no Herning). Static HTML
  with one hidden link per kommune, shown by `GUESS_SCRIPT` before the first paint (unit test: same result as `guessKommuner`).
- Funnel 2026-11-28 (a): five of the 35 companies (268,680 of 3,652,249 E17 meters, 7.36 %: Konstant Net 151 and 245 with a
  -0,0996 kr./kWh kl. 18–19 rebate, Forsyning Elnet with +0,0375 kr./kWh regional tariff, Aal El-Net with +0,3281 kr./kWh
  transport tariff, Hurup Elværk Net with +0,063 kr./kWh) publish a non-zero extra charge in DataHub (`extraCharges` in
  `src/lib/cost.ts`), while five others publish only a 0 kr. rebate. The company page already named the non-zero ones (#49),
  but the home page hid them completely (`CompanyFlags compact`) and the ranking only noted "Nogle selskaber" in the
  footnote without marking the rows. On the home page, "Om tallene" now adds an "Andre takster:" line (`extras-note`) for
  companies with a non-zero extra, naming each and linking to `/netselskab/<slug>#andre-takster` (below T1 and T2, so
  nothing above the fold moves). On `/netselskaber`, only those rows carry "Ekstra takst ikke med", explained once in the
  labelled note above the table (`extras-leaderboard-note`) and counted in the footnote. Zero-only extras stay silent on both.
- Polish 2026-11-30 (a): on the home page, viewing an expired season (17 of 35 companies, 976,844 of 3,652,249 E17 meters,
  26.7 %: Dinel, Konstant 151/245, N1-344, Elektrus, Hurup, Elnet Midt, etc.) looked up the next tariff as
  `validFrom > shown.row.validFrom` and called an already-active or already-expired past row "Næste offentliggjorte tarif"
  (for Elektrus and Hurup, even quoting an already-expired October tariff price as if it were upcoming). `nextTariffInfo`
  (`src/lib/cost.ts`) now looks strictly after both `date` and `shown.row.validFrom` for current and upcoming rows, returns
  nothing for an expired season while another row is already in force, and during a publication gap (`!inForce`) names only
  the next future start date without drawing a rise/fall across unpriced days.
