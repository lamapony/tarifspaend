# Reference: Our World in Data, chart page

**One main reference: an [Our World in Data grapher page](https://ourworldindata.org/grapher/share-electricity-renewables)**
(an energy chart: title, one-line "what is measured", the chart, notes, source).

Why this one: Tarifspænd is one bold chart with a readout, plus a table, built on official data. OWID's chart page is the
best-known example of exactly that unit, done calmly, with the source as part of the figure rather than a footer. It is
also the reference the sister product Lønspænd chose in its round 1 (`docs/redesign/REFERENCE.md` there), so taking it
keeps the studio family look without copying Lønspænd's tokens. We take its *rules*, not its look: no Lato, no navy, no
tabs, timeline or download menu. The approved mark, grid-grey paper, petrol accent and IBM Plex Sans stay.

Values were read from the live page's computed styles with Playwright on 2026-11-20 (1440 px viewport).

## What the CSS says

| Element | OWID computed style | Tarifspænd before round 1 |
|---|---|---|
| Chart title | 25 / 30 px, weight 600, near-black `rgb(45 46 45)` | section H2 20 px semibold, foreground |
| What is measured | 15 / 19.3 px, 400, grey `rgb(91 91 91)`, about 6 px under the title, one sentence | 14 px muted, but up to four lines on the company page (code, period, spot window, parts) |
| Controls (Table / Map) | 13 px, 500, grey; active tab in ink | season toggle 14 px; fine |
| Axis and "No data" labels | 12 / 16 px, 400, the same grey as the subtitle | 12 px muted; fine |
| Source line | 13 px, **"Data source:"** label bold, rest regular, same grey, directly under the chart | 12 px "Kilde: …" all regular, after other notes |
| Note | 12 px, **"Note:"** label bold | unlabelled 12 px sentences between the readout and the table |
| No JavaScript | a plain sentence in the figure: "Interactive visualization requires JavaScript." | nothing; the default company silently shows and controls do nothing |

## Rules we take from it

1. **Title, what is measured, figure, notes, source: always in that order, and the "what is measured" line is one
   sentence.** The answer must sit right under its title (`CLAUDE.md` taste: the two figures come right after the company
   name). For us: the company-page chart subtitle shrinks to one line; the period and spot window already live in the
   source line and the validity text below the chart.
2. **The frame of a figure is labelled and grey; the label is the only bold word.** OWID starts the source with a bold
   "Data source:" and notes with a bold "Note:". For us: every source line starts with a semibold "Kilde:", and repeated
   per-row caveats become one labelled note instead of a sentence repeated in every row (leaderboard).
3. **Say what happens without JavaScript, inside the figure.** For us: a `<noscript>` line in the explorer saying the
   page shows one company without JavaScript and pointing to the static company pages and the list, which work fully.

## What we do not take
- Lato, the navy ink, the serif headings on OWID articles: Plex Sans and the grid-grey/petrol tokens are decided.
- Tabs, timeline, share and download chrome: the visitor wants two figures and one chart in ten seconds.
- Map/country colouring: our five series colours are fixed and identical on every page.
