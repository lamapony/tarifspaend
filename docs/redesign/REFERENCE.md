# References (redesign v2)

Five live references of the **same reader job**: "what does electricity cost me hour by hour, and when should I use
it", plus one official-statistics chart page. Captured with Playwright on 2026-11-21 (Chromium, da-DK, 1440 × 900 and
375 × 812; consent walls were never clicked, only removed from the DOM for a clean shot). Raw notes and shots live in
`.orchestra/refs/` (not committed). We take rules, never a look: the approved mark, grid-grey paper, petrol accent and IBM
Plex Sans stay.

| # | Reference | Same job? | What we take | What we refuse |
|---|---|---|---|---|
| 1 | **Strømligning, "Elpriser time for time"** (stromligning.dk/elpriser) | Closest: full price incl. local grid tariff, per hour, stacked | A status that is also a finding at the top ("Brug strøm nu, lav frem til kl. 15:00"), one answer figure first at both widths; stacked components with the local grid tariff as its own band, so the 17–21 step is visible; **the selected-hour breakdown under the chart is the legend** (‹ › buttons, values per part, total incl. moms). Confirms our readout model. | The upsell bar between the answer and the chart; 9–10 px figures on phones; the update date 2,000 px down. |
| 2 | **Elprisen lige nu** (elprisenligenu.dk) | Same job, spot only | One-line low/high/average summary beside the figure; saying *when* the next data arrives, next to the figure | Ad slot above the answer (answer at y442–561), consent dark pattern, source at y5866 next to the footer, a spot-only price presented as "elprisen" |
| 3 | **elpris.dk** (Forsyningstilsynet) | Official comparator for the same households | One input, the authority named | Stock hero photo, caps buttons, nothing answered before the form |
| 4 | **Our World in Data, chart page / explorer** | Official-data chart unit | The block order title → unit line → chart → bold "Data source:" → "Note:" → licence, inside one panel; the source in the first desktop viewport; a side rail only when it serves the chart | Caps eyebrow, explorer controls above the chart on phones, Playfair/Lato, navy |
| 5 | **Octopus Agile portal** (agile.octopushome.net) | Hourly household tariff | A labelled reference line instead of a legend; the caveat directly under the chart | Dark neon theme; the chart below the fold on phones; marketing copy before data |

## Rules extracted (they are in `DESIGN.md`)

1. **The answer comes before the controls that refine it.** Strømligning answers at y107–139 at both widths; every
   reference that puts a form, ad or explorer band first (elpris.dk, Elprisen lige nu, OWID on phones) loses the first
   viewport. For us: company → finding → the two figures, before any season or preset detail grows.
2. **A finding, not a label, heads the result.** Strømligning's status line is the only headline among the five a reader
   can repeat. For us: "Kl. 18–19 koster en kWh 2,11 kr. mere end kl. 02–03", with the nettarif share as its caption.
3. **Stacked parts with the grid tariff as its own band; the readout is the legend.** Two references stack, only
   Strømligning stacks with the local tariff visible, and both it and we name the parts in the selected-hour readout
   instead of a legend box. Keep.
4. **The chart gets the widest cell.** Every reference gives the hourly chart the full column; the only side rail
   (OWID) is for choosing entities. We keep the full column on phones and tablets. From 1024 px v2-r1 tested a rail
   (variant B) and kept a softer form of it: the plot spans two of three columns, and the column beside it holds our own
   contribution (the answer and the calculator, rule 6), not a second chart or a KPI stack. See `ROUNDS.md`.
5. **Source and caveat sit with the figure, not in the footer.** OWID (source in the chart panel) and Agile (caveat
   under the chart) do it; Elprisen lige nu and Strømligning bury it. For us: one Kilde line per result panel.
6. **No reference pairs the chart with a saving calculation.** That is Tarifspænd's own contribution and must not be
   pushed out of reach: the per-run saving is part of the executive path.

## Appendix: the round 1 OWID reference (kept)

**One main reference: an [Our World in Data grapher page](https://ourworldindata.org/grapher/share-electricity-renewables)**
(an energy chart: title, one-line "what is measured", the chart, notes, source).

Why this one: Tarifspænd is one bold chart with a readout, plus a table, built on official data. OWID's chart page is the
best-known example of exactly that unit, done calmly, with the source as part of the figure rather than a footer. It is
also the reference the sister product Lønspænd chose in its round 1 (`docs/redesign/REFERENCE.md` there), so taking it
keeps the studio family look without copying Lønspænd's tokens. We take its *rules*, not its look: no Lato, no navy, no
tabs, timeline or download menu. The approved mark, grid-grey paper, petrol accent and IBM Plex Sans stay.

Values were read from the live page's computed styles with Playwright on 2026-11-20 (1440 px viewport).

### What the CSS says

| Element | OWID computed style | Tarifspænd before round 1 |
|---|---|---|
| Chart title | 25 / 30 px, weight 600, near-black `rgb(45 46 45)` | section H2 20 px semibold, foreground |
| What is measured | 15 / 19.3 px, 400, grey `rgb(91 91 91)`, about 6 px under the title, one sentence | 14 px muted, but up to four lines on the company page (code, period, spot window, parts) |
| Controls (Table / Map) | 13 px, 500, grey; active tab in ink | season toggle 14 px; fine |
| Axis and "No data" labels | 12 / 16 px, 400, the same grey as the subtitle | 12 px muted; fine |
| Source line | 13 px, **"Data source:"** label bold, rest regular, same grey, directly under the chart | 12 px "Kilde: …" all regular, after other notes |
| Note | 12 px, **"Note:"** label bold | unlabelled 12 px sentences between the readout and the table |
| No JavaScript | a plain sentence in the figure: "Interactive visualization requires JavaScript." | nothing; the default company silently shows and controls do nothing |

### Rules we take from it

1. **Title, what is measured, figure, notes, source: always in that order, and the "what is measured" line is one
   sentence.** The answer must sit right under its title (`CLAUDE.md` taste: the two figures come right after the company
   name). For us: the company-page chart subtitle shrinks to one line; the period and spot window already live in the
   source line and the validity text below the chart.
2. **The frame of a figure is labelled and grey; the label is the only bold word.** OWID starts the source with a bold
   "Data source:" and notes with a bold "Note:". For us: every source line starts with a semibold "Kilde:", and repeated
   per-row caveats become one labelled note instead of a sentence repeated in every row (leaderboard).
3. **Say what happens without JavaScript, inside the figure.** For us: a `<noscript>` line in the explorer saying the
   page shows one company without JavaScript and pointing to the static company pages and the list, which work fully.

### What we do not take
- Lato, the navy ink, the serif headings on OWID articles: Plex Sans and the grid-grey/petrol tokens are decided.
- Tabs, timeline, share and download chrome: the visitor wants two figures and one chart in ten seconds.
- Map/country colouring: our five series colours are fixed and identical on every page.
