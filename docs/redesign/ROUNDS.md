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
