# Redesign rounds

Each round: screenshots of every key page at 375, 768 and 1440 (`.orchestra/shots/<round>/…`, not committed), a
separate critic subagent (strict senior product designer, read-only, a fresh one each pass, never shown the previous
scores) scores hierarchy, typography, spacing, colour, mobile and trust/clarity of numbers 1–10 and lists the top
issues; the top 3–5 are fixed; repeat up to 4 times. The inventory (`INVENTORY.md`) is re-checked at the end.

## Round 1 (2026-11-20, base `orch/ts-mvp-review-fixes` 91bbb59)

Reference: OWID chart page (`REFERENCE.md`). Pages: `/` (Radius, Aal, Kimbrer), `/netselskab/radius-elnet`,
`/netselskab/kimbrer-elnet`, `/netselskaber`, `/metode`, 404. Clock pinned to asOf (2026-11-18) for every shot.

### Scores (overall per page)

| Page | Before | Pass 2 | Pass 3 | Pass 4 | Final (pass 5) |
|---|---|---|---|---|---|
| Home | 7 | 7.5 | 8 | 7.5 | **8** |
| Company | 6 | 7.5 | 8 | 8 | **8.5** |
| Leaderboard | 5.5 | 6.5 | 5 ¹ | 7.5 | **7.5** |
| Metode | 6 | 7.5 | 7 | 8 | **8** |
| 404 | 7.5 | 8 | 8 | 8 | **8** |

¹ A regression I introduced in pass 2 (wider name cell made figures wrap as "0" / ",1864" at 375); fixed in pass 3
(`Dec` is nowrap).

Shots: `before/`, `after-1/` … `after-4/`, `after/` (final build, after three copy/wrap fixes from pass 5 that were
not re-scored).

### What changed

Audit (bugs, SEO, copy, states):
- **SEO:** every page had the home page's OG/Twitter title and description and no `og:url` (Next replaces the
  layout's `openGraph` per page). Now `pageMeta()` (`src/lib/seo.ts`) builds title, description, canonical and a
  matching card per page; 404 has its own title. e2e pins unique `og:title` and `og:url` per page.
- **Wrong copy:** Aal's note said the company "publishes only a few days at a time"; DataHub has its alternating
  weekday/weekend slices months ahead. The note now says what is true for any short row. `docs/STATUS.md` corrected.
- **Misleading copy:** the readout header said "ekskl. moms" above a moms row; the two answer figures read as the
  day's extremes; the period saving did not say why it is not per-run × runs; Kimbrer's saving looked like a tariff
  saving although its shown nettarif is 0 in every hour. All four now say what they are.
- **Method page:** data-sources table clipped at 375 (now stacked, labelled cells, same table element); double full
  stops after quoted sources; two names for Energinet's transmission tariff; a private repo path in reader text.
- **No-JS:** a `<noscript>` note in the explorer pointing to the company pages and the list, which work fully.
- **Picker:** a hint ("Skriv navnet eller nummeret for at søge blandt alle 35") and a quiet chevron.

Design (critic top issues):
- Company page answer first: zone line under the name; nr./GLN to the source line; code/period/spot window to the
  validity line below the chart; unranked companies say why.
- Cross-check status below the chart with the validity text, muted; the recorded check result under its period.
- Figures aligned on the decimal comma everywhere (`Dec`, text unchanged).
- Leaderboard: full-bleed on phones, short row labels with one labelled legend, only checked rows marked, rank and
  figures on the name's line, 20 px between figure columns, 3,536 px tall at 375 instead of 4,566.
- Flyt forbruget: period saving on one line, its explanation as a muted line, "billigste start", no break inside an
  amount, flat-tariff note.
- Measure: paragraphs 62ch, `text-wrap: pretty`, headings balanced (impeccable line-length findings 13 → 2).
- Semibold "Kilde:" label on every source line.

### Checks
- Lint, typecheck: clean. Unit: 89 passed. e2e: 40 passed, 1 skipped (no company without a row in force in this
  snapshot, as before). Build: static export, 35 company pages.
- No horizontal overflow at 375, 768 or 1440 on any page; no visible control under 44 px.
- Lighthouse (indexable build, `NEXT_PUBLIC_SITE_URL` set to a non-pages.dev host): 0.99 / 1 / 1 / 1 on `/`,
  `/netselskaber`, a company page and `/metode`. With the default pages.dev URL SEO is 0.66 only because robots is
  deliberately `noindex` until a real domain exists.
- axe (e2e `a11y.spec.ts`): no violations. `npx impeccable detect` on the built pages: 0 findings on `/`,
  `/netselskaber`, the company page and 404; 2 line-length findings left on `/metode` (constants list at 14 px).
- Inventory re-checked: nothing dropped; moved items listed in `INVENTORY.md`.

### Open for round 2
- Below 8.5: leaderboard (7.5), home, metode, 404 (8).
- Home at 375: the two costs in "flyt forbruget" wrap after the semicolon (taste says one line); shorten or make it
  an intentional two-row list on phones.
- Leaderboard: right-aligned headers over comma-aligned figures; long names compress the row.
- Kimbrer: the toggle says "Sommer (nu)" in November because its current row starts 1 September (season by start
  month, a documented model rule); worth a model decision.
- Elafgift's amber swatch is a second warm hue next to nettarif orange (DESIGN.md vs the taste rule); settle in docs.
- `/metode`: "Elafgift 2026" label for a rate that runs to 2027; ISO dates and field names in the data-sources
  periods come from `data/manifest.json` (pipeline text, not edited by hand).
- 404 footer fills half a phone screen.

## Round 2 (2026-11-21, base `orch/ts-redesign-r1` c24729f): the core flow

Scope: home (picker, result panel, chart, readout, notes, "flyt forbruget") and the company page (the result screen
people reach from search and links). Same reference (OWID chart page). Shots at 375, 768, 1440 of `/` (Radius, Aal,
Kimbrer) and `/netselskab/radius-elnet`, `/netselskab/kimbrer-elnet`, clock pinned to asOf (2026-11-18):
`.orchestra/shots/r2/before/`, `after-1/` … `after-4/`, `after/` (final build, after the two regression fixes below).

### Scores (overall; a fresh critic each pass, never shown earlier scores)

| Page | Before | Pass 2 | Pass 3 | Pass 4 | Pass 5 | Paired A/B ¹ |
|---|---|---|---|---|---|---|
| Home | 6.5 | 6.5 | 7 | 6.5 | 6 | **6 → 7** |
| Company | 6.5 | 6 | 6.5 | 6 | 6 | **6 → 6** |

¹ One critic scored the before shots (A) and the pass-4 shots (B) side by side on the same scale: home 6 → 7
(hierarchy 6 → 7, typography 6 → 7, mobile 6 → 7, trust 7 → 8), company 6 → 6 (trust 7 → 8, hierarchy 6 → 5 because
of an overweight head). Both company regressions it named were then fixed (body-size head; the zero notice's missing
"Derfor …" sentence) and not re-scored.

Honest reading: the round's critics were stricter than round 1's (round 1's final critic gave home 8 and company 8.5
for the same "before" state), and independent scores swing ±0.5 between passes. Some asks flipped between critics: the
nettarif figure was asked to be 20 px (pass 2), 28 px (pass 3), 20 px (pass 4) and 28 px again (pass 5). The paired
comparison is the cleaner signal. The core flow did not reach 8.5 in this round; the loop stopped after four fix passes
as the method says.

### What changed
- **Under the chart (both pages):** the table toggle sits right under the readout's total; spot, tarif, krydstjek
  and elafgift are one note list, each line led by a semibold label, 14 px muted; from 640 px the list sits beside
  the readout. The spot line names the zone and the window and says once that it is not today's price.
- **One title per chart block** ("Pris pr. kWh, time for time") above the two figures; figure labels are the binding
  "Hele prisen kl. 18–19, inkl. moms"; band named "17–21 spidslast".
- **One notice style** (thin warm rule, ink text) for zero, short validity, issues, no-current and season notes.
  Aal's short-period caveat is now a notice, not 12 px fine print.
- **Season toggle** ordered by date; a row whose months are mostly the other season is named by its months:
  Kimbrer reads "Sep.–dec. 2026 (nu)" instead of "Sommer (nu)" in November (`monthsLabel`, unit-tested); its period
  heading drops "(sommer)".
- **Flyt forbruget:** preset assumptions under the inputs at 14 px; result as per-run saving, the two costs on one
  line, the period saving with one note that names the next tariff and its per-run saving ("hvor samme flytning sparer
  32,77 kr. pr. gang"), so a period total larger than per-run × runs no longer reads as a bug; presets in one row
  from 640 px.
- **Published 0 nettarif:** a thin orange baseline under the bars, so the subject is still in the chart.
- **Company page:** rank and nettarif as two plain sentences ("Nr. 32 af 34 … den 3. dyreste"); "Se ranglisten" in
  the zone line; the calculator link is an outlined 44 px button after Kilde; period status as a quiet line above the
  date range, dates never break, one cross-check line per period.

### Checks
- Lint, typecheck clean. Unit 92 passed (3 new for `monthsLabel`). e2e 40 passed, 1 skipped (as before). Static
  build, 35 company pages.
- No horizontal overflow at 375, 768 or 1440; no visible control under 44 px.
- Lighthouse (indexable build, `NEXT_PUBLIC_SITE_URL` on a non-pages.dev host): `/` 0.98 / 1 / 1 / 1;
  `/netselskab/radius-elnet`, `/netselskaber`, `/metode` 0.99 / 1 / 1 / 1.
- `npx impeccable detect` at 1280 and 375: 0 findings on `/` and on the Radius, Kimbrer and Aal company pages.
- Inventory re-checked (`INVENTORY.md`, "Round 2" table and end-of-round row): nothing dropped.

### Open for round 3 (what the critics agreed on)
- Phone first screen: the figures start around y 600 and the chart is below a 667 px fold (all five critics). Options:
  one-line lede, hint as a field caption, finder link on the label row.
- Company page: compare periods in one table (hours × periods) from 640 px instead of three stacked tables; the
  verbatim cross-check evidence could sit under its table.
- Desktop readout column leaves an empty block under "I alt"; balance the two columns or put the notes below.
- Text density in "flyt forbruget" on phones (period note plus a second source line).
- Data display: "Aal El-Net A M B A" is the pipeline name; a display rule would need a decision (no hand edits).
- The selected-hour outline runs above the band; make it bar height.

## Round 3 (2026-11-21, base `orch/ts-redesign-r2` f8759f9): secondary pages, mobile, accessibility, performance

Scope: `/netselskaber`, `/metode`, 404, mobile polish and consistency on every page, accessibility (contrast, focus,
keyboard, forced colours, reduced motion) and a performance re-check. Same reference (OWID chart page). Shots at 375,
768, 1440 of `/` (Radius, Aal, Kimbrer), `/netselskab/radius-elnet`, `/netselskab/kimbrer-elnet`, `/netselskaber`,
`/metode`, 404, clock pinned to asOf (2026-11-18): `.orchestra/shots/r3/before/`, `after-1/` … `after-3/`, `after/`
(final build, pass-4 fixes). Forced-colours and dark shots: `.orchestra/shots/r3/a11y-before/`.

### Scores (overall; a fresh critic each pass, never shown earlier scores)

| Page | Before | Pass 2 | Pass 3 | Pass 4 | Paired A/B ¹ |
|---|---|---|---|---|---|
| Leaderboard | 6.5 | 7.2 | 7.3 | 7.5 | **6.6 → 7.8** |
| Metode | 7 | 6.8 | 7.2 | 7.5 | **6.5 → 7.6** |
| 404 | 6 | 7 | 7.5 | 7 | **5.5 → 7** |
| Company | 7.8 | 8 | 8.1 | 8 | **7.6 → 7.8** |
| Home | 8 | 8.2 | 8.2 | 8.5 | **7.8 → 8** |

¹ One critic scored the before shots (A) and the final shots (B) side by side on the same scale, not told which is
newer. Leaderboard: hierarchy 6.5 → 8, spacing 6 → 8, trust 7 → 8. Metode: hierarchy 6 → 7.5, spacing 6 → 7.5, trust
7 → 8. 404: hierarchy 5 → 7. It named four regressions; three were fixed after it and not re-scored (Kimbrer's "0"
figures sat on its label line at 768/1440; the zone could take a line of its own after a long name at 375; the
cross-checked companies had become an airy 44 px link list, now one sentence with links). The fourth (grey strip
between the last full-bleed panel and the footer rule at 375) is the same on every page since round 1 and was left.

Honest reading: the secondary pages moved by about one point; home and company moved little (they were the subject
of round 2). No page reached 8.5 in this round; the loop stopped after four fix passes as the method says.

### Scores across all rounds (each round's own first and last critic)

| Page | R1 before | R1 final | R2 before | R2 final (paired) | R3 before | R3 final (paired) |
|---|---|---|---|---|---|---|
| Home | 7 | 8 | 6.5 | 6 → 7 | 8 | **7.8 → 8** |
| Company | 6 | 8.5 | 6.5 | 6 → 6 | 7.8 | **7.6 → 7.8** |
| Leaderboard | 5.5 | 7.5 | – | – | 6.5 | **6.6 → 7.8** |
| Metode | 6 | 8 | – | – | 7 | **6.5 → 7.6** |
| 404 | 7.5 | 8 | – | – | 6 | **5.5 → 7** |

Read with care: every critic is a fresh agent and the scales drift between rounds (round 2's critics were the
strictest; round 3's first critic gave home 8 for a state round 2 scored 6.5 → 7). Within a round, the paired A/B
score (one critic, both states side by side) is the cleanest signal.

### What changed

Secondary pages:
- **Leaderboard:** title says "kl. 18–19" like its column; one 44 px line per company from 640 px (zone as a muted
  suffix, labels after it at 14 px); on phones the zone sits on the name line and only real labels wrap; the name link
  covers its cell, so the whole row is the tap target; ranks right-aligned; the note above the table is one labelled
  line per term, with "Ikke med" moved there from the lead; notes and footnote 12 → 14 px.
- **Metode:** a "På siden" contents list (2×2 grid of 44 px links on phones); "Flyt forbruget" is its own section with
  four bullet rules; the formula is a full-width panel; the eight constant cards became hairline rows in one panel
  (value at 16 px, source and check date at 14 px); "Moms: 25 %" instead of "0,25", elafgift with its unit; the
  data-sources table sits on a panel with publisher and licence under the dataset, "Periode og hentet" in Danish dates
  that never break ("Startdato fra 1. januar 2014 …" for DataHub's field name), counts on one line, the licence line
  as its muted caption; cross-checked companies are a sorted list of links; the source line now lists Danmarks
  Statistik FOLK1A like the table.
- **404:** lists all 35 company pages (most broken links are mistyped company URLs; static, works without JS); footer
  at the bottom of the screen instead of mid-page.

Everywhere:
- Header marks the current page (semibold, petrol underline, `aria-current`), also on company pages.
- Source lines: the hairline spans the block (it stopped at 80 % and read as a bug), text keeps the measure; grouped
  by publisher.
- Dates never break after the day; numbers never part from units; footer link never wraps.
- Home/company: the table toggle stays right under "I alt inkl. moms" at every width (it fell below the taller notes
  column on desktop); company period tables on a panel like the other data tables; the kommune disclosure has the
  same marker as the table toggle; the next-tariff saving figure is in ink.

Accessibility:
- **Forced colours** (Windows contrast themes): the chart bars, the 17–21 band and the legend swatches keep their
  series colours (`forced-color-adjust: none`), the selected hour's outline is `Highlight`; the selected season,
  preset chip and active picker option take `Highlight`/`HighlightText` (they were background-only and would vanish).
- **Keyboard:** the season toggle is one tab stop with arrow keys (ARIA radio group); the open company list was a tab
  stop (Chromium makes scrollable boxes focusable) and is not any more. Focus walk on `/`: every stop has the 3 px
  petrol ring.
- **Reduced motion:** transitions and animations off.
- **Contrast** (computed, tokens unchanged): muted 6.0:1 on paper and 6.8:1 on white, accent 6.4:1 and 7.3:1; dark muted 7.5:1 on surface, dark accent 9.1:1. axe clean in light and dark.
- e2e added: forced colours, reduced motion, radio group keyboard, listbox not a tab stop, the leaderboard row tap
  opens the company.

### Checks
- Lint, typecheck clean. Unit 94 passed (isoDatesDa and no-break dates added). e2e 43 passed, 1 skipped (as before).
  Static build, 35 company pages.
- No horizontal overflow at 375, 768 or 1440 on any page; no control under 44 px (the leaderboard links' measured
  box is 24 px from 768 px, their hit area is the 44 px cell).
- Lighthouse (indexable build, `NEXT_PUBLIC_SITE_URL` on a non-pages.dev host): `/`, `/netselskaber`, `/metode`,
  `/netselskab/radius-elnet` 0.99 / 1 / 1 / 1; `/netselskab/kimbrer-elnet` 0.98 / 1 / 1 / 1. CLS 0 except
  `/netselskaber` 0.043 (unchanged since round 2: the visitor-date notice mounts after hydration above the table; on
  the snapshot date it is not shown at all).
- `npx impeccable detect`: 0 findings on `/`, `/netselskaber`, `/metode` and both company pages (one line-length
  finding on `/metode` fixed during the round).
- Inventory re-checked (`INVENTORY.md`, "Round 3" table and end-of-round row): nothing dropped.

### Open after round 3
- The chart is modest on desktop (704 px column, about 260 px tall). A wider chart breaks the one-column layout decided
  in DESIGN.md; worth a deliberate decision, not a polish fix.
- 404 at 375 is a single column of 35 links (about 1,500 px). A company search there needs a picker that navigates
  (the current one is built around a selected company).
- The company cross-check evidence is one recorded sentence with slash triples; a "Prisblad, øre/kWh" column needs the
  check values stored as data, not prose.
- `/netselskaber` CLS 0.043 from the visitor-date notice mounting after hydration (would need a pre-paint script).
- "Aal El-Net A M B A" sorts last (correct Danish "Aa" collation) and is the pipeline's name; a display rule needs a
  decision.

## Redesign v2, round 1 (2026-11-21): task-first structure

Protocol: `~/code/orchestra-1117/design/REDESIGN_ROUND_TEMPLATE.md` (approved by Dima on 21.11.2026 after the visual
rounds stalled). No abstract beauty score: every critic walked `TASKS.md` on Playwright shots and a live build.
Shots (not committed): `.orchestra/shots/v2-r1/before/`, `variant-a/`, `variant-b/`, `after/` at 375, 768 and 1440, each
with `measure.json` from `scripts/measure-tasks.mjs`. Critic reports: `.orchestra/critic-before.md`,
`critic-variants.md`, `critic-after.md`.

### Inputs
- `TASKS.md`: seven reader tasks with time boxes (T1 two prices in 10 s, first viewport; T2 the saving within 30 s and
  one scroll; T3 how much of the evening price is nettarif in 20 s; T4 kommune; T5 rank and published table; T6 next
  change; T7 audit).
- `REFERENCE.md`: five same-job references (Strømligning's hourly page, Elprisen lige nu, elpris.dk, OWID, Octopus
  Agile) instead of one.
- `DESIGN.md` (in `docs/redesign/`): reader job, composition, headings, data honesty, a named "reject" list, tokens,
  verification.

### Baseline (fresh critic, before any change)
T1 passed everywhere. **T3 failed everywhere**: no line stated the evening–night gap or the nettarif part of it, so
the reader had to step through hours and subtract. **T2 failed** at 375 (saving at 2.86 viewports) and 1440 (2.16).
At 1440 the chart ended below the fold in a 704 px column. The company page's published table sat at 2.65 on phones and
2.01 at 1440. Other findings: after "Vælg" in the kommune helper the result stayed out of view; the January 2027 tariff
change was hidden behind a toggle saying "Sommer (fra apr. 2027)".

### Two compositions (composition and headings, not palette)
- **A, "understand first":** one column. The result is headed by a finding ("Kl. 18–19 koster en kWh 2,11 kr. mere end
  kl. 02–03") with the nettarif share as its caption. One panel in reader order: answer, chart and readout, calculator
  (result before inputs), notes under "Om tallene", one Kilde.
- **B, "act first":** label headings kept. From 1024 px the answer and the calculator form a rail beside a taller chart.
  On phones the calculator comes before the chart. The company page puts the published tariff beside the chart.

Variant critic (fresh, phone weighted), 1–5:

| Page, width | First screen B4 / A / B | Executive | Language | Composition | T2 (vh) | T3 (vh) |
|---|---|---|---|---|---|---|
| Home 375 | 2 / **4** / 3 | 2 / **4** / 3 | 2 / **4** / 2 | 3 / **4** / 2 | 2.86 / 2.09 / **1.21** | 1.35 F / **0.88** / 2.37 F |
| Home 768 | 2 / **4** / 3 | 3 / **4** / 3 | 2 / **4** / 2 | 3 / **4** / 2 | 1.90 / 1.52 / **0.84** | 1.06 / **0.61** / 1.69 F |
| Home 1440 | 2 / **4** / **4** | 3 / **4** / **4** | 2 / **4** / 2 | 2 / 3 / **5** | 2.16 / 1.74 / **1.06** | 1.21 / **0.69** / 1.01 |
| Company 375 | 2 / **4** / 2 | 3 / **4** / 3 | 3 / **4** / 3 | 3 / **4** / 3 | – | 1.10 F / **0.66** / 1.10 F |
| Company 1440 | 2 / **4** / 3 | 3 / 4 / 4 | 3 / **4** / 3 | 2 / 3 / **5** | T5 2.01 / 2.05 / **0.87** | 0.99 / **0.50** / 0.99 |

**Chosen: A on both pages.** It is the only state that answers T1 and T3 in the first phone screen, in words a
reader can repeat. B buried the chart at 2.16 viewports on phones, failed T3 and made the chart jump on preset taps.
**Adopted from B:** the wide grid from 1024 px, applied to A. On home the answer and calculator sit beside the chart,
which spans two of three columns, with readout and notes side by side under it. On the company page the published
tariff sits beside the chart. Phones keep A's order: the chart component dissolves into the wide grid (`lg:contents`)
instead of being rendered twice.

### After (paired blind critic: before and after side by side, not told which is newer)

| Rubric (after / before) | Home 375 | Home 768 | Home 1440 | Co. 375 | Co. 768 | Co. 1440 |
|---|---|---|---|---|---|---|
| First-screen decision | **4** / 2 | **4** / 2 | **4** / 2 | **4** / 3 | **4** / 3 | **4** / 3 |
| Executive path | **4** / 3 | **4** / 3 | **4** / 2 | **4** / 3 | **4** / 3 | **5** / 3 |
| Audit path | 3 / **4** | 3 / **4** | 3 / **4** | 4 / 4 | 4 / 4 | **5** / 4 |
| Language | **4** / 3 | **4** / 3 | **4** / 3 | **4** / 3 | **4** / 3 | **4** / 3 |
| Composition | **4** / 3 | **4** / 3 | **4** / 2 | **4** / 3 | **4** / 3 | **4** / 2 |
| Mobile and trust | 4 / 4 | 4 / 4 | 4 / 4 | 4 / 4 | 4 / 4 | 4 / 4 |

Measured task positions (bottom of the answer, in viewport heights; before → after):

| Task | 375 × 812 | 768 × 1024 | 1440 × 900 |
|---|---|---|---|
| Home T1 two prices | 0.81 → 0.78 | 0.60 → 0.53 | 0.68 → 0.70 |
| Home T1 chart baseline | 1.15 → 1.19 | 0.90 → 0.86 | 1.02 → **0.82** |
| Home T2 per-run saving | 2.86 → **2.00** | 1.90 → **1.45** | 2.16 → **1.19** |
| Home T3 gap and nettarif share | (readout 1.35, must subtract) → **0.85** | (1.06) → **0.56** | (1.21) → **0.76** |
| Company T3 | (1.10) → **0.66** | (0.87) → **0.46** | (0.99) → **0.50** |
| Company T5 published table | 2.65 → 2.74, plus an in-page link in the head | 1.77 → 1.82 | 2.01 → **0.87** |
| Home page length | 3.78 → 3.70 | 2.49 → 2.54 | 2.83 → **2.14** |

Fixed after the paired critic (not re-scored): the share caption now names its basis ("Med moms står nettariffen for
50 %"); a sceptic dividing the ekskl.-moms readout figure by 2,11 got 40 %. The Flyt intro is a question again (it had no
verb). The y-axis caption carries "time for time", the words of the old title.

Audit path dropped one point on home. The notes and the one Kilde now close the panel after the calculator, so the
chart's source is further from 4,01 kr. on a phone. That trade was made deliberately: the critic's top baseline
complaint was the audit wall between the answer and the decision.

### Also in this round
- Kommune "Vælg" closes the helper, scrolls to the result and focuses its heading (no smooth scroll with reduced motion).
- The Tarif note names the next published tariff ("Næste offentliggjorte tarif gælder fra 1. januar 2027").
- Calculator: the result comes right after the presets and keeps its height while typing. Only the amount is 28 px, so
  even 2.000,00 kr. holds one line. Errors sit under the inputs. A new e2e test checks that typing an invalid kWh does
  not move the input. That test caught a 24 px jump in variant A before release.
- `priceGap` (`src/lib/cost.ts`, `docs/MODEL.md` case E) with unit tests.

### Encoded back into the guidance
- `docs/redesign/DESIGN.md`: the composition with its task limits, finding headings, the data-honesty rules, and a
  "reject" list of 17 named reflexes. Three of them come from this round: share without its basis, verbless intro,
  merging compositions by duplication.
- `CLAUDE.md` `## taste`: a v2-r1 block (finding title, one panel in reader order, wide pages from 1024 px, the
  calculator's fixed-height result), with the superseded round 2 lines marked.
- The root `DESIGN.md` points to the rulebook.
- `REFERENCE.md` rule 4 records what the side-rail test taught.

### Checks
- Lint and typecheck clean. Unit tests: 96 passed (2 new). e2e: 43 passed, 1 skipped (as before). Static build covers
  35 company pages.
- Lighthouse, indexable build (`NEXT_PUBLIC_SITE_URL` on a non-pages.dev host, as in round 3), mobile preset:
  - `/` 0.98 / 1 / 1 / 1, CLS 0; desktop preset 1 / 1 / 1 / 1.
  - `/netselskab/radius-elnet` 0.99 / 1 / 1 / 1; `/netselskab/kimbrer-elnet` 0.99 / 1 / 1 / 1.
  - `/netselskaber` 0.99 / 1 / 1 / 1 with CLS 0.043, unchanged since round 2; `/metode` 0.99 / 1 / 1 / 1.
- No horizontal overflow at 320 (e2e) or 375. Every control is at least 44 px. The critic typed 0, 750, 30, empty, -5
  and 1,5 in "kWh pr. gang" on the live build: nothing moved.
- Inventory re-checked: every test id still renders, and the moves are listed in the v2-r1 table in `INVENTORY.md`.
  Nothing was dropped. The lead's job sentence was reworded; the five parts are named by the readout.

### Open after v2-r1 (for the review round)
1. On a phone, T2 has no margin. The saving ends at 2.00 viewports, and any notice above the figures pushes it past one
   scroll. The phone chart baseline sits at 1.19, just below the first screen.
2. Flyt mixes seasons. This predates the round. With "Sommer" selected, the per-run saving uses the summer row, but the
   period figure and the "Fra 1. januar 2027 …" note count from today.
3. The preset assumption text goes stale after an edit. This also predates the round: "18 kWh rækker til ca. 100 km"
   stays after typing 40.
4. At 1440, row 2 reads Flyt (left) before the readout, but focus order goes readout, then Flyt (phone DOM order). The
   figure labels wrap in the 24 rem column.
5. From 640 to 1023 px the home readout keeps its 22 rem width, with empty space to its right.
6. Leaderboard: the critic asked for a picture of the spread (all companies on one scale). That needs a structure
   round of its own.

## Redesign v2, round 2 (2026-11-21, base `orch/ts-v2-r1` b230a68): review round

Shape: five read-only checkers in parallel (consistency, mobile, states, live scenario with keyboard only, launch) and a
fresh task critic for the baseline; one fix pass in the main session from their combined list; then `baseline-ui`,
`fixing-accessibility`, `fixing-motion-performance`; a paired blind critic (before as X, after as Y, not told which is
newer); a short fix pass on its findings. Shots (not committed): `.orchestra/shots/v2-r2/before/` and `after/` at 375,
768 and 1440 (plus 375 dark), each with `measure.json`. Reports: `.orchestra/checks/*.md`, `.orchestra/critic-after/`.

### What the checkers found (combined, about 80 items; P1 first)
- **States, P1:** "Flyt" mixed seasons. With "Sommer" chosen, the per-run saving came from the summer row, but the period
  figure and the "Fra 1. januar 2027 …" note were counted from today. A typed EV charge (40 kWh) kept the preset's 2
  hours, which made the saving about 27 % too high against the page's own 11 kW assumption. The preset text stayed
  after edits. The focus ring vanished on the selected preset chip.
- **Live, P1:** arrow keys did not scroll the company list (Enter was pressed blind). The skip link's `#indhold` wiped
  the shared link's state. Also: Enter without typing switched company, Back did not step through companies, an unknown
  slug failed silently, "Beregn besparelsen" landed at the top of home.
- **Mobile, P1:** with enlarged text the two answer figures printed on top of each other. Sizes were in px, so the
  browser font setting was ignored. The open 24-hour table could widen the page. T2 had zero margin (2.00).
- **Consistency:** the kommune helper was a card inside the panel, with two outlined-button styles, a shadow on the
  list, warm error text, a marker that did not turn, panel padding on five values, three heading line heights, note
  labels in two colours, units written two ways, and dark moms and band colours too weak.
- **Launch:** "1 målere", kommuner in code order, no way back from /metode and /netselskaber, long titles and
  descriptions, a double space in a share title, the 404 inheriting the home card, `interest-cohort`, theme colour
  against a white header, no `/favicon.ico`.
- **Baseline critic:** the proof (chart) sat below the first phone screen behind setup chrome, and the company name was
  shown twice. The chart did not mark the second hour of its own finding. "Nettarif" and "spot" were never explained.
  The company page and leaderboard had no picture of the spread. /metode had no worked example, and the 404 offered no
  guess.

### Structural changes (composition and headings, not palette)
- **Home:** the picker is the result panel's identity row; the company is named once. The wide grid runs readout, Flyt,
  notes in DOM order, so focus order now equals reading order. The chart draws the 02–03 price as a dashed level across
  to 19, so the heading's gap reads as a height; the axis caption names it.
- **Company page:** a spread strip under the rank sentence shows every ranked company's 18–19 nettarif on one scale,
  this company in orange, with the lowest and highest at the ends. 44 px links lead to its own row in the ranking and,
  on phones, to the published table. The Tarif note names the next tariff.
- **Leaderboard:** the heading is the finding ("Kl. 18–19 spænder nettariffen fra 0,1864 til 1,5803 kr./kWh blandt de 34
  rangerede"), with a one-line lead and a shared-scale bar per row with a tick at 02–03. Rows are link targets that get
  marked, the column labels stick, and a link leads back to home.
- **/metode:** a worked example from the data sits under the formula (Radius kl. 18–19: (2,127 + 0,955573 + 0,115 +
  0,008) × 1,25 = 4,01). The formula uses the readout's five labels. "Krydstjek" has its own section, the sections follow
  audit order, and the page's one Kilde closes the Datakilder panel.
- **404:** "Mente du <navn>" is guessed in the browser from the mistyped address, plus two 44 px ways back.

### Scores

Baseline critic (fresh, before any change), mean of the seven rubric rows: home 3.6 / 3.6 / 3.6 (375 / 768 / 1440),
company 3.3 / 3.4 / 3.7, leaderboard 2.7 / 3.0 (375 / 1440), metode 3.3 / 3.3, 404 3.8.

Paired blind critic, before (X) / after (Y), 1–5. Rows: 1 first-screen decision, 2 executive path, 3 audit path,
4 language, 5 composition, 6 evidence and restraint, 7 mobile, themes and trust.

| Page, width | 1 | 2 | 3 | 4 | 5 | 6 | 7 | Mean X → Y |
|---|---|---|---|---|---|---|---|---|
| Home 375 | 4/4 | 4/4 | 4/4 | 3/**4** | 4/4 | 4/3 | 4/4 | 3.86 → 3.86 |
| Home 768 | 4/**5** | 4/4 | 4/4 | 3/**4** | 4/4 | 4/3 | 4/4 | 3.86 → 4.00 |
| Home 1440 | 4/**5** | 3/**4** | 4/4 | 3/**4** | 4/3 | 4/3 | 4/4 | 3.71 → 3.86 |
| Company 375 | 4/3 | 4/4 | 4/4 | 3/**4** | 4/3 | 4/3 | 4/4 | 3.86 → 3.57 * |
| Company 768 | 4/4 | 4/4 | 4/4 | 3/**4** | 4/3 | 4/4 | 4/4 | 3.86 → 3.86 |
| Company 1440 | 4/4 | 4/4 | 4/4 | 3/**4** | 4/4 | 4/4 | 4/4 | 3.86 → 4.00 |
| Leaderboard 375 | 3/**4** | 2/**3** | 4/4 | 3/**4** | 3/3 | 4/3 | 4/4 | 3.29 → 3.57 |
| Leaderboard 1440 | 3/**4** | 3/3 | 4/4 | 3/**4** | 4/4 | 4/3 | 4/4 | 3.57 → 3.71 |
| Metode 375 | 3/**4** | 3/**4** | 4/4 | 3/**4** | 4/4 | 4/4 | 4/4 | 3.57 → 4.00 |
| Metode 1440 | 3/**4** | 3/**4** | 4/**5** | 3/**4** | 4/4 | 4/4 | 4/4 | 3.57 → 4.14 |
| 404 375 | 3/**5** | 3/**5** | – | 4/4 | 3/**4** | 4/4 | 4/4 | 3.50 → 4.33 |

Tasks (paired critic, phone, first visit; X → Y): T1 pass 6 s → 5 s; T2 pass 22 s → 18 s; T3 pass 15 s → 10 s (the
caption now explains both words); T4 pass 30 s → 30 s; T5 pass 15 s → 12 s; T6 pass with caveat 40 s → 35 s; T7 pass
50 s → 35 s.

\* Fixed after the paired critic, not re-scored. The critic marked row 6 down on several Y pages for two reasons: the
dashed level had no name (the axis caption now says "Stiplet: kl. 02–03"), and the leaderboard range left out the
company with a published 0 (it now says "blandt de 34 rangerede"). The company head outweighed the answer on phones.
The strip caption became end labels and "(orange nedenfor)", and the links share one row, which moved the two prices from
0.78 back to 0.73. A kommune share of 99,9997 % now reads "over 99 %".

Measured task positions (bottom of the answer, viewport heights; before → after):

| Task | 375 × 812 | 768 × 1024 | 1440 × 900 |
|---|---|---|---|
| Home T1 two prices | 0.78 → **0.72** | 0.53 → **0.50** | 0.70 → **0.65** |
| Home T1 chart baseline | 1.19 → **1.16** | 0.86 → **0.85** | 0.82 → **0.64** |
| Home T2 per-run saving | 2.00 → **1.94** | 1.45 → **1.42** | 1.19 → **1.05** |
| Home T3 gap and nettarif share | 0.85 → **0.83** | 0.56 → 0.56 | 0.76 → **0.74** |
| Company T1 two prices | 0.59 → 0.73 (the spread strip sits above) | 0.43 → 0.48 | 0.46 → 0.54 |
| Company T5 published table | 2.74 → 2.95 (plus a 44 px link in the head) | 1.82 → 1.94 | 0.87 → 0.95 |
| Home page length | 3.70 → **3.64** | 2.54 → **2.51** | 2.14 → **2.05** |

### Checks
- Lint and typecheck clean. Unit tests: 99 passed (3 new: the other season's days, `chargeDate` for ended rows,
  `keepTogether`; `parseNum` cases added). e2e: 51 passed, 1 skipped as before (8 new in `tests/e2e/review-r2.spec.ts`).
- Lighthouse, indexable build (`NEXT_PUBLIC_SITE_URL` on a non-pages.dev host, as in earlier rounds), mobile preset:
  `/` 98 / 100 / 100 / 100, CLS 0; desktop preset 100 / 100 / 100 / 100. `/netselskab/radius-elnet` 98 / 100 / 100 / 100;
  `/netselskaber` 99 / 100 / 100 / 100 (CLS 0.043, the post-mount expiry notice, unchanged since round 2); `/metode`
  99 / 100 / 100 / 100. The default noindex build scores SEO 66 by design.
- No horizontal overflow at 320, 360 and 375 on any page. All controls are at least 44 px, and the company head links
  are now 44 px rows. Typing, preset taps, season flips and hour steps move nothing above the finger (checker, plus the
  existing e2e). axe was clean on all five pages, light and dark (baseline critic). Polish pipeline: `baseline-ui`
  removed letter-spacing from the H1s and used `size-*`. `fixing-accessibility` made focus visible after the kommune
  choice and after the jump to the calculator. `fixing-motion-performance` found nothing to change: only the marker
  rotation (transform, 150 ms) and a one-shot scroll that respects reduced motion.
- Inventory re-checked: every test id is in the code, and the moves are listed in the v2-r2 table in `INVENTORY.md`.
  Nothing was dropped.

### Encoded back into the guidance
- `docs/redesign/DESIGN.md`: the composition with the picker in the panel and the new wide-grid order, the finding's
  geometry, the company spread strip and the leaderboard bars, shared `PANEL` / `NOTICE` / `OUTLINE_BUTTON`, rem type, and
  seven new named reflexes: name twice, two seasons in one block, stale assumption, rank without spread, finding without
  geometry, fixed-pixel type, silent fallback.
- `CLAUDE.md` `## taste`: a v2-r2 block.

### Open after v2-r2
1. **T6, a question for Dima:** the season toggle hides a same-season change. Radius has Oct–Dec, Jan–Mar and Apr–May
   rows, and the 17–21 nettarif rises from 0,955573 to 1,043399 on 1 January, but "Vinter (nu)" shows only Oct–Dec. The
   Tarif note and the Flyt note name the date. One option per published period would fix it, but that changes the
   approved toggle labels.
2. The period saving is one figure across several tariffs (Jan and Apr steps). A line per period with its days and kr.
   per run would let a reader check it. (Funnel 2026-11-23: "Beløbet, tarif for tarif" under the period note, one line per per-run
   saving whose whole kroner add up to the figure.)
3. Company page on phones: the published table is still at 2.95 viewports, behind the readout, notes and Kilde (a 44 px
   link in the head jumps there). Moving the current period's table up would mean a second order for phones.
4. Leaderboard: a direct visitor still scrolls to find their row. A "find your company" jump and a median tick were
   suggested. (Funnel 2026-11-23: the jump is "Find dit netselskab i listen"; the median tick is still open.) (Funnel 2026-11-24 (n): the median
   is named under the ranking's heading and in each ranked company head with the distance from it, and marked on the
   company strip as a long tick.)
5. The rank sentence and the spread strip sit outside a block with a Kilde line, as the rank sentence did before.
6. From earlier rounds, still open: one shared OG card for all pages; the post-mount notice shifts on the leaderboard
   and company pages (CLS up to 0.045); expired rows sort before current ones in the toggle (a question for Dima).
   (Funnel 2026-11-24 (6): the post-mount notice is fixed. The static HTML holds one hidden notice per date range and an
   inline script shows the visitor's one before the first paint. CLS 0 on `/netselskaber` and the company pages at 375
   and 1440 on a date with a notice.) (Funnel 2026-11-24 (7): the 404 guess, which mounted late above the two links and
   the list (CLS 0.1045 on "/netselskab/trefor" at 375), is printed hidden and shown by an inline script before the first
   paint. CLS 0 at 375 and 1440.)

## Redesign v2 summary (v2-r1 + v2-r2)

v2 replaced the beauty gate with reader tasks. **Before v2**, the critic's first-screen score was 2 on every home and
company view. No line stated the evening–night gap or the nettarif part of it (T3 failed everywhere). The phone saving
sat at 2.86 viewports, and the published table at 2.65.

- **v2-r1 (structure):** two compositions were built and scored on the tasks. The winner leads with a finding ("Kl. 18–19
  koster en kWh 2,11 kr. mere end kl. 02–03") with the nettarif share as its caption. One panel holds the result in
  reader order, and from 1024 px the decision sits beside the chart. First-screen scores went from 2 to 4 everywhere,
  T3 from fail to 0.85, and T2 from 2.86 to 2.00.
- **v2-r2 (review):** five checkers found about 80 items, among them three P1 calculator faults that changed figures
  (mixed seasons, the charger's hours, stale assumptions). They also found keyboard and enlarged-text failures. The fix
  pass corrected them, folded the picker into the panel and gave the chart the finding's geometry. It added the
  missing "by how much" to the company page and leaderboard, a worked example to /metode and a guess to the 404.
  - Secondary pages moved most: leaderboard 3.29 → 3.57, metode 3.57 → 4.14, 404 3.50 → 4.33.
  - Home went to 5 for first-screen decision at 768 and 1440. Language went from 3 to 4 on every page.
- **Task results across v2 (phone, first visit):**
  - T1 passes in about 5 s.
  - T2: the saving now ends at 1.94 viewports, and the calculator never mixes tariffs.
  - T3: the gap and the nettarif share, in plain words, sit at 0.83.
  - T5: rank and spread are at 0.23, and the published table is one tap away.
  - T7: the worked example rebuilds 4,01 from the data.
  - T6 still depends on the open toggle question above.
