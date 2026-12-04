# Tarifspænd: product design system (v2)

Read this before every UI change. It is built from five same-job references (`REFERENCE.md`), the reader tasks
(`TASKS.md`) and three rounds of critic complaints (`ROUNDS.md`). Token tables and per-component detail from rounds 1–3
stay in the root `DESIGN.md`; this file is the rulebook that decides between them. `CLAUDE.md` `## taste` holds the
product decisions Dima approved; where they conflict with this file, `CLAUDE.md` wins and this file is fixed.

Order of competing goals: **preserve the facts** (every figure traceable, nothing rounded away, missing stays missing) →
**make the reader's question, answer and evidence clear in the first viewport** → only then brand, composition, detail.

## 1. The reader's job

A Danish household, phone first, often from a shared link, wants to know: *what does one kWh cost me at the evening peak
versus at night, how much of that gap is my grid company's nettarif, and what is moving the EV charge or the wash worth?*

- **Strongest supported answer:** the two whole prices (kl. 18–19 and kl. 02–03, inkl. moms) and the gap between them,
  with the nettarif share of the gap; then the per-run saving of moving a load.
- **Evidence:** the 24-hour stacked chart (nettarif at the bottom), the selected-hour readout, the 24-hour table.
- **Caveat that could change it:** the spot part is a 30-day average, not today's price; supplier markup and
  subscriptions are not included; a different tariff may start soon (named with its date).
- **Audit, never louder than the answer:** published decimals, validity, cross-check, elafgift, Kilde, `/metode`.

## 2. Composition

Chosen in v2-r1 by the task rubric (`ROUNDS.md`: variant A "understand first", with variant B's wide grid).

**Opening = the decisive number and its basis, co-primary.** The first phone screen holds: company, season toggle, the
finding (gap), the two whole prices, the nettarif-share caption and the top of the chart. Nothing else is allowed above
the result panel than the H1 (one question) and a one-line lead (source and date). v2-r2: the picker is the panel's
identity row (the company is named once, in the box; the panel's H2 is screen-reader only), with "Ved du ikke" under it.

**One result panel, reader order** (home):

```
phone / tablet (block order)              ≥ 1024 px (three columns, 22rem | 1fr | 1fr; v2-r2)
H1 · lead                                 H1 · lead
┌ panel ───────────────────────┐          ┌ panel ─────────────────────────────────────────────┐
│ picker, Ved du ikke ▸        │          │ picker, Ved du ▸   │ plot (spans two columns)      │
│ zone · Sammenlign   season   │          │ zone, season       │ dashed 02–03 level → 18–19    │
│ FINDING (gap)                │          │ FINDING            │                               │
│ 4,01 | 1,90   caption        │          │ 4,01 | 1,90        │                               │
│ plot (02–03 level dashed)    │          │ caption            │                               │
│ readout (= legend), table ▸  │          │────────────────────│───────────────│───────────────│
│ ─ Flyt forbruget             │          │ readout            │ Flyt forbruget│ Om tallene    │
│   presets → saving → inputs  │          │ table ▸            │ presets →     │ Spot, Tarif,  │
│ ─ Om tallene (notes)         │          │                    │ saving → …    │ Krydstjek, …  │
│ Kilde (one line)             │          │ Kilde (spans all three)                            │
└──────────────────────────────┘          └────────────────────────────────────────────────────┘
```

- The chart is the one bold element: full column on phones, two of three columns on wide screens, 320 px tall there.
- The readout stays directly under the plot (it is the legend). The calculator follows the readout; notes and Kilde
  close the panel (the audit path never sits between the answer and the decision).
- Wide screens use the width for the decision beside its evidence, not for a second argument: the three row-2
  hairlines (readout, calculator, notes) sit level, in DOM order left to right, so focus order equals reading order. A
  chart component that has to join a page grid dissolves (`lg:contents`) instead of being rendered twice.
- The chart shows the finding's geometry: the 18–19 bar is outlined (selected hour) and the 02–03 price is a dashed ink
  level carried across to 19, so the gap in the heading reads as a height.
- **Company page:** H1, rank sentence, the spread strip (every ranked company's 18–19 nettarif as a tick on one 0–max
  scale, this company as the orange bar, a 14 px caption with min and max), zone line, then two 44 px links (its row in
  the ranking, and on phones the published table), then the chart panel headed by the same finding; from 1024 px the
  published-tariff panel ("Nettarif C som offentliggjort") is the right column beside it (26 rem).
- **Leaderboard:** headed by the finding (the 18–19 range, min to max), one-line lead, labelled notes, then the table;
  every row carries a bar on one shared scale (18–19) with a tick at 02–03, and an `id` so a company page can link to
  its own marked row.
- Secondary pages (leaderboard, metode, 404) keep the 46 rem column; only pages with a two-part result go wide (76 rem,
  header and footer follow).

**Task limits (measured, `TASKS.md`):** T1 figures end above 1.0 viewport at every width; T3 caption above 1.0; T2
per-run saving ends within 2.0 on a 375 × 812 phone (v2-r2: 1.94, so a notice above the figures no longer pushes it past
two screens by much) and within 1.25 at 1440; T5 published table above 1.0 at 1440.

## 3. Headings and captions

- The result is headed by a **finding** the reader can repeat ("Kl. 18–19 koster en kWh 2,11 kr. mere end kl. 02–03"),
  built from the two shown figures, so its arithmetic checks out on screen (`priceGap`, `docs/MODEL.md` case E). With no
  positive gap, or a missing price, the title falls back to the label "Pris pr. kWh, time for time".
- One caption under the two figures names what the gap is made of, nettarif first ("Med moms står nettariffen for 50 % af
  forskellen, resten er spotgennemsnittet."). "Med moms" names the basis, because the readout lists nettarif ekskl.
  moms and a sceptic would otherwise divide 0,849 by 2,11 and get 40 %. Shares are basis-free (moms is 25 % of every part); flat, lower or
  dominant nettarif each get their own plain sentence (`gapCaption`), never a negative or > 100 % figure.
- The figure labels stay binding: "Hele prisen kl. 18–19, inkl. moms"; nettarif-only figures say "ekskl. moms".
- Tool headings name the action ("Flyt forbruget væk fra kl. 18"); its big figure is the finding ("Du sparer 37,16 kr.
  pr. gang").
- The y-axis caption carries the unit and the words of the old label ("kr./kWh inkl. moms, time for time"); no second
  title above the chart.

## 4. Data honesty (hard rules)

1. Every figure on screen comes from `data/` or `src/lib/constants.ts` and sits in a block that ends with a semibold
   "Kilde:" line (`SourceLine`). One result panel, one Kilde line: a block inside the panel inherits it, and the Kilde
   note then carries every caveat of every figure in the panel.
2. Published tariff values keep every published decimal; computed totals 2 decimals, computed components 3; shares whole
   per cent. A gap is computed from the two figures as shown.
3. Missing stays missing ("Mangler", "Ikke offentliggjort"), never 0 and never interpolated. A published 0 is shown as 0
   and keeps its thin orange baseline.
4. Time words follow the data: "om året" only when 364 days are covered; "de næste N uger/dage" only when unbroken from
   today; the next published tariff is named with its date wherever a figure depends on the current one.
5. "Gælder nu" follows the visitor's Danish date (`src/lib/today.ts`); static pages say "pr. <asOf>".
6. Colour never carries meaning alone: the 17–21 band is named in text, each series is named in the readout, the selected
   hour has an outline as well as a readout.
7. Nothing leaves the browser: no third-party requests, no cookies, no analytics.

## 5. Reject generated-design reflexes

The critic fails a page that shows any of these. Named so they can be recognised:

- **Masthead-then-setup:** a big H1 and an intro paragraph that push the answer below the first phone screen. The lead is
  one line (data source and date).
- **Label headline:** a result headed "Pris pr. kWh" when the data supports a finding.
- **Metric-card grid:** three or four boxed KPIs instead of the two-figure answer and its caption. Never a third figure
  tier above the chart.
- **Cards in cards:** a bordered box inside the result panel; inner groups are separated by a hairline and 32 px.
- **Audit wall between answer and decision:** notes, tables and source lines placed between the chart and the saving.
- **Duplicate source:** two Kilde lines for one panel; repeated caveats.
- **Legend box:** a separate legend when the readout already names every series.
- **Colour without meaning:** a green "cheap" or red "dear" number; text in a series colour; a warm fill for anything but
  the 17–21 band.
- **Pill metadata:** zone, season or status as badges. Zone is a muted suffix; status is words.
- **Decorative chrome:** gradients, glows, glass, drop shadows, icons next to headings, caps eyebrows, "→" on links,
  middle-dot meta strings, numbered section markers.
- **Tiny muted prose for what matters:** the finding and its caption are 20/16 px ink; 14 px muted is for notes only.
- **Layout shift under the finger:** content above an input that changes height while typing (the saving keeps two
  fixed lines; errors appear below the inputs).
- **Post-mount notice (funnel 2026-11-24):** a static page that inserts a visitor-date notice after the bundle runs, above
  the figures or the list, so the page jumps once it loads. Print one hidden notice per date range and pick the visitor's
  before the first paint (`DatedScript`). The same holds for anything decided from the address on a static page (the 404
  guess, `GUESS_SCRIPT`): print every possible element hidden and pick before the first paint.
- **Narrow table in a wide panel / wide table crushed:** readout and period tables max 32 rem; the 24-hour table 12 px
  so it fits 320 px.
- **Share without its basis:** a percentage a reader cannot rebuild from the figures on screen (v2-r1: "50 %" next to an
  ekskl.-moms readout read as 40 %). Name the basis ("med moms") or show the parts.
- **Verbless fragment as an intro:** an intro sentence with no verb ("Det samme forbrug startet kl. 18 …"). Ask the
  question the block answers instead.
- **Two compositions merged by duplication:** rendering a block twice (one hidden per breakpoint) to get a different wide
  layout. Dissolve the wrapper into the grid (`lg:contents`) or reorder with grid placement.
- **Name twice (v2-r2):** the company in a picker and again as a heading 90 px lower. The picker is the identity row.
- **Two seasons in one block (v2-r2):** a per-run figure from one tariff row next to a period figure or note counted on
  another. Every figure in a block is computed from the row the block names; a non-current row counts only its own days.
- **Stale assumption (v2-r2):** preset text ("18 kWh rækker til ca. 100 km", "2 timer") left standing after the visitor
  typed other numbers, or a computation that keeps the preset's hours for a larger load. Say what the text describes
  ("Forvalget: …") and compute with what was typed.
- **Rank without spread (v2-r2):** "Nr. 32 af 34" or a ranked table with no picture of how far apart the companies are.
  Show the spread on one shared scale.
- **Finding without geometry (v2-r2):** a heading comparing two hours over a chart that marks only one of them.
- **Fixed-pixel type (v2-r2):** text sizes in px ignore the browser's font setting. Sizes are rem (12/14/16/20/28/36 px
  at the default), and two-figure rows stack when the text no longer fits.
- **Silent fallback (v2-r2):** an unknown company in a link, or a slow bundle, quietly showing another company's prices.
  Name the unknown link; while a shared link loads, offer the company's own page instead.
- **Generic dark mode, Inter, purple, identical cards, centred hero + card grid.** Plex Sans, grid-grey paper, petrol.

## 6. Tokens (summary; full tables in the root `DESIGN.md`)

| Role | Value |
|---|---|
| Paper / surface / ink / muted / hairline | `#eef1f3` / `#ffffff` / `#10181e` / `#4f5d66` / `#d4dbe0` (dark mode in `globals.css`) |
| Accent (links, focus, selected controls) | petrol `#005f73` |
| 17–21 band | `#f3e7dc` (the only warm fill) |
| Notice | 3 px warn rule `#8a4b00`, ink text (`NOTICE`, `src/lib/ui.ts`) |
| Series | nettarif `#eb6834` (bottom, the subject), spot `#2a78d6`, Energinet `#1baf7a`, elafgift `#eda100`, moms grey `#aab4bb` |
| Type | IBM Plex Sans, tabular figures; sizes 12 / 14 / 16 / 20 / 28 / 36 only, written in rem; labels semibold 600 |
| Spacing | 4 px base: 4, 8, 12, 16, 24, 32, 48, 64; panels pad 16 / 24 (`PANEL` in `src/lib/ui.ts`); inner groups a hairline and 32 |
| Shared classes | `PANEL`, `NOTICE`, `OUTLINE_BUTTON` in `src/lib/ui.ts`: one panel, one notice, one outlined button everywhere |
| Shape | radius 10 panels, 999 chips, 3 bar ends; 1 px borders; no shadows except focus rings |
| Tap targets | 44 px minimum (prev/next, chips, toggle, links in lists) |
| Measure | running text 62ch, `text-wrap: pretty`; headings balance |

## 7. Verification (every UI change)

- `node scripts/measure-tasks.mjs <url>` (against `npm start` or the e2e server): T1 figures end above 1.0 viewport at
  375, 768 and 1440; T3 caption above 1.0; T2 per-run saving within the limits in section 2.
- No horizontal overflow at 320 and 375; no control under 44 px; typing in "kWh pr. gang" moves nothing above it.
- Lighthouse on `/` ≥ 0.9 in every category; axe clean light and dark; lint, typecheck, unit and e2e green.
- `INVENTORY.md` re-checked: nothing dropped.

Postal-address normalization: a `DK-` prefix before the four-digit postcode must use the existing town-to-kommune path, with no automatic company selection. Keep the boundary before the prefix; a foreign prefix or a longer number must not gain a Danish postal match.
