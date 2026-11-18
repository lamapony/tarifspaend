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
- Wordmark: "Tarifspænd" set in Plex Sans semibold with a small 4-bar glyph (low, high, peak, high) in the nettarif colour.
