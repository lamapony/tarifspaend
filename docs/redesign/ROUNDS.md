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
