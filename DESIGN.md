# Tarifspænd: design tokens

> Since redesign v2 (2026-11-21) the rulebook is `docs/redesign/DESIGN.md` (reader job, composition, data honesty,
> rejected reflexes). This file keeps the token tables and per-round component detail. Where the two differ on layout,
> `docs/redesign/DESIGN.md` is current; the "Layout" section below is the round 1 decision, superseded by its section 2.

## Layout (one choice, justified)
One centred column (max 46rem), task order top to bottom: pick company → chart → "flyt forbruget" → sources.
Why: the chart needs the full width on a 375 px phone, the reading order equals the task order, and a desktop
two-column split would separate the chart from the numbers it explains. On 1440 px the column stays readable
(< 80 characters) and the chart grows to the column width.

```
[Tarifspænd]                 Netselskaber  Metode
H1  Hvad koster en kWh hos dit netselskab?
    [ Søg netselskab ......... ]   Ved du ikke hvilket? (kommune) | Find via adresse
──────────────────────────────────────────────
Radius Elnet A/S  ·DK2·  Vinter | Sommer
Kl. 18: 3,52 kr.    Kl. 02: 1,92 kr.   (incl. moms)
[ 24 stacked bars, 17–21 band shaded ]
[ ‹ ] Kl. 18–19 spidslast [ › ]   breakdown = legend
Se alle 24 timer som tabel ▸
Kilde: …
──────────────────────────────────────────────
Flyt forbruget  [Elbil][Opvask][Vask][Varmepumpe]
```

## Colour
| Token | Light | Dark | Use |
|---|---|---|---|
| background | `#eef1f3` | `#0e1418` | page (cool "grid grey" paper, not cream) |
| surface | `#ffffff` | `#162026` | panels, chart surface |
| foreground | `#10181e` | `#e8edf0` | text |
| muted | `#4f5d66` | `#a3b1ba` | secondary text (≥ 4.5:1) |
| border | `#d4dbe0` | `#2a363e` | hairlines |
| accent | `#005f73` | `#5cc4d6` | links, focus, selected controls (petrol) |
| peak | `#f3e7dc` | `#2c2219` | shaded 17–21 band behind the chart |
| warn | `#8a4b00` on `#fff3df` | `#ffc46b` on `#2e2210` | "not cross-checked", sample banner |

Chart series (one colour per cost component, same on every page; validated with the dataviz validator, light and
dark pass for the four hues; aqua/yellow are < 3:1 on white so the readout legend + table carry identity; moms changed to a neutral grey after critic round 1):

| Component | Light | Dark |
|---|---|---|
| Nettarif (bottom, the subject) | `#eb6834` | `#d95926` |
| Spotpris (30-day average) | `#2a78d6` | `#3987e5` |
| Energinet (transmission + system) | `#1baf7a` | `#199e70` |
| Elafgift | `#eda100` | `#c98500` |
| Moms (neutral: a tax on everything, not a cost driver) | `#aab4bb` | `#5d6a73` |

## Type
IBM Plex Sans (self-hosted by next/font, latin), tabular figures for all numbers. Utility/engineering heritage fits
grid infrastructure; distinct from Lønspænd's Schibsted Grotesk.

Six sizes only: 12 (fine print, axis), 14 (secondary), 16 (body), 20 (section titles), 28 (company/result figures),
36 (H1 on ≥ 640 px; 28 on phones).

## Spacing
4 px base: 4, 8, 12, 16, 24, 32, 48, 64. Panels pad 16 (phone) / 24 (desktop). Tap targets ≥ 44 px.

## Shape
Radius 10 for panels, 999 for chips, 3 for bar ends. No shadows except focus rings. Borders 1 px.

## Logo
Approved mark (Recraft direction B "four-bar peak", Dima 2026-11-18): four rounded bars (lavlast, højlast, spidslast,
højlast), petrol `#005f73` with the peak in nettarif `#eb6834`. Source files in `docs/brand/`
(`mark.svg`, `mark-512.png`, `wordmark-reference.svg` is reference only).
- Header: the mark (`src/components/Mark.tsx`, viewBox cropped to the bars, 18 px tall, bars standing on the text
  baseline) next to live "Tarifspænd" in Plex Sans semibold 20. The outlined wordmark SVG is not used live: it cannot
  follow dark mode or the site font.
- Dark mode: bars take a mid petrol `#2f8fa3` (4.4:1 on the dark surface; the approved `#005f73` is about 2.2:1) and
  the peak keeps the approved `#eb6834`, so the peak stays the lightest bar. Critic round 1: the light-cyan accent
  made the three plain bars outshine the peak.
- Favicon: `public/icon.svg` (same dark-scheme swap via an embedded media query), `icon-32.png`, `icon-64.png`,
  `apple-touch-icon.png` (180, opaque paper ground). Social card `public/og.png` from `scripts/make-og.mjs`.

## Figures and measure (redesign round 1)
- Number columns (readout, 24-hour table, period tables, leaderboard) align on the decimal comma: integer part
  right-aligned, fraction in a fixed `ch` width sized to the widest value in the column (`src/components/Dec.tsx`).
- Paragraphs: max 62ch (about 78 characters of Plex), `text-wrap: pretty`; headings `text-wrap: balance`.
- Readout and period tables max 32rem on wide screens, so labels and figures stay close.
- Source label: semibold "Kilde:", rest regular muted 12 px.

## Result panel and notes (redesign round 2)
- Order inside the panel: company name (zone as a muted suffix) → season toggle → one notice → title "Pris pr. kWh,
  time for time" (16 semibold; unit as the 12 px y-axis caption) → two figures (28) → chart → readout + table toggle | notes → Kilde.
- From 640 px the readout and the note list are two equal columns (gap 32); the notes start level with the legend
  header. Below 640 px: readout, table toggle, notes.
- Notes: 14 px muted, 8 px apart, each led by a semibold label ("Spot:", "Tarif:", "Krydstjek:", "Elafgift:").
- Kilde: 24 px above its hairline.
- Notice (`src/lib/ui.ts`): 3 px warn rule, 12 px inset, 14 px ink text.
- Company head: one 16 px paragraph (rank semibold, then the nettarif sentence), zone/date line 14 muted.

## Secondary pages and accessibility (redesign round 3)
- Panels: every data table and figure block sits on one surface panel, full column width (46rem), full-bleed below 640
  px (leaderboard, company periods, metode formula, constants, data sources). Prose stays on the paper at its measure.
  Inside a panel, rows are separated by hairlines, never by nested cards.
- Source line: its hairline spans the block; the text inside keeps the 62ch measure.
- Leaderboard: the zone is a muted suffix tied to the name (no-break space); from 640 px one 44 px line per company
  (labels after the name, 14 px muted, every cell 10 px from the top so figures sit on the name's line); on phones the
  labels sit under the name at 12 px with a 4 px gap. The name link covers its cell (`::after`), so the row is the tap target.
  Ranks right-aligned. The labelled note has one line per term.
- Header nav: the current page is semibold with a 2 px petrol underline (`aria-current="page"`).
- Header width: one line at 360 px on Linux Chromium too, which lays Plex out in whole pixels (14 px wider than macOS
  across the wordmark and the nav). No column gap between the wordmark and the nav: the first link's 8 px padding parts
  them. Check any header change in the Playwright Linux image, not only on a Mac.
- Dates: a no-break space after the day ("18. november 2026" never ends a line at "18."); numbers and units are bound
  with no-break spaces in running text.
- Short pages: the page is a min-100dvh column, so the footer sits at the bottom (404).
- Forced colours: chart bars, the 17–21 band and legend swatches use `forced-color-adjust: none` (they keep the series
  colours); the selected season, preset chip and active picker option take `Highlight`/`HighlightText`; the selected
  hour's outline is `Highlight`.
- Reduced motion: no transitions or animations.
- Keyboard: the season toggle is one tab stop with arrow keys (ARIA radio group); the open company list is not a tab
  stop (the input drives it via `aria-activedescendant`).
