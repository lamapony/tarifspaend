# Status

Last update: 2026-11-18. Data asOf 2026-11-18 (`data/manifest.json`).

## Live verification log (2026-11-18)

Every endpoint, field and code below was called live before use. HTTP status as observed.

| What | Call | Result |
|---|---|---|
| Metadata | `GET /meta/dataset/{DatahubPricelist, DayAheadPrices, ElectricitySupplierChangePerGridArea, DatahubMeasuringPointStatistics}` | 200, columns as used in `scripts/fetch-eds.mjs` |
| Grid companies | `ElectricitySupplierChangePerGridArea`, months 2026-09 and 2026-10 | 200. 2026-10 has 35 companies. Sanity (920) only in 2026-09, excluded by rule anyway |
| Price list | `DatahubPricelist`, `ChargeType D03`, ValidFrom 2014-01-01 to asOf + 400 days, `limit=0` | 200, 115,599 rows (about 90 MB) in one call |
| Rate limit | second DatahubPricelist call within a minute; DatahubMeasuringPointStatistics in the full run | 429 with `retry-after: 22` / `25`; the fetcher waited and got 200. No unhandled 429 |
| Day-ahead | `DayAheadPrices` DK1+DK2, 2026-10-19 to 2026-11-18 (end exclusive) | 200, 5,768 quarter-hours (2,884 per zone = 30 days × 96 + 4 for the doubled DST hour) |
| DST | `DayAheadPrices` 2026-10-24..26 | `TimeDK` repeats 02:00–02:45 on 2026-10-25 (confirmed) |
| Kommune × company | `DatahubMeasuringPointStatistics`, `MP_Type E17`, latest month 2026-11 | 200, 98 kommuner mapped; 52 of them have more than one company with meters |
| Kommune names | Danmarks Statistik `api.statbank.dk/v1/tableinfo/FOLK1A` | 200 (DAWA `api.dataforsyningen.dk/kommuner` answered **410 Gone**, so not used) |
| Town names | Danmarks Statistik `api.statbank.dk/v1/tableinfo/BY1`, variable BYER (2026-11-26) | 200, 1,912 values, 1,437 towns kept (`scripts/towns-core.mjs`). DAWA `api.dataforsyningen.dk/postnumre` answered **410 Gone**, so postcodes still name no kommune |
| Energinet codes | rows for GLN 5790000432752 | `40000` 0.043, `41000` 0.072, `EA-001` 0.008 for 2026; `40000` 0.056 and `41000` 0.049 from 2027-01-01 |
| Elafgift | skat.dk news 1.1.2026 and Den juridiske vejledning E.A.4.3.6.1 | fetched OK: 0.8 øre/kWh in 2026–2027 (= EA-001) |
| Moms | info.skat.dk D.A.9 (ML § 33) | fetched OK: 25 pct. (retsinformation renders with JavaScript, not readable by the client) |
| Licence | Energi Data Service PDF | attribution line used verbatim on the footer and /metode; no endorsement implied |

## Where live data differed from the prep notes

- **Company list:** the prep used the 2026-09 extract (36 incl. Sanity). Live latest month is 2026-10 with 35 companies; Sanity
  is not in it.
- **Pre-2026 open rows matter more than noted:** besides Læsø (`43100` from 2025-01-01), several companies have old
  open rows with C-like notes (N1-016 `K_21100`/`K_22100` flat 0.40 from 2023, NOE `Net C`, Elnet Midt `T3002`, L-Net `4010`,
  Hammel/Hjerting "skabelon" rows) and Elektrus has 2018 rows whose code has leading spaces (`"   6000091"`). The fetcher
  downloads from 2014 and the whitelist uses exact codes; the newest-ValidFrom rule picks the 2026 row.
- **2027 is already published:** DataHub has 2027 C rows for most companies and Energinet's 2027 tariffs (10.5 øre in total).
  The prep only covered rows up to 2026-11-19. Radius, Cerius and N1 do not show the 2027 prices on their own sites yet.
- **TREFOR El-net changes its clock in 2027** (00–03 becomes højlast). The site always uses each company's 24 published
  values, so this is handled; the band names in the chart follow Tarifmodel 3.0 and are labelled as such.
- **Zones:** taken from DatahubMeasuringPointStatistics `PriceArea` (30 companies DK1, 5 DK2), not assumed.
- **Elafgift 0.8 øre:** confirmed (EA-001 = 0.008 and Skattestyrelsen).

## Coverage

- 35 grid companies (non-test) found live. **35 have a current household C tariff with 24 hourly prices.** No company is
  missing.
- Flagged, shown honestly and handled specially:
  - **Kimbrer Elnet (084):** the current C row is 0.00 in every hour (2026-09-01 to 2027-01-01). Shown with a warning, not
    ranked. Its 2027 rows are non-zero.
  - **Aal El-Net (370):** publishes alternating weekday and weekend slices (current slice 2026-11-16 to 2026-11-21, weekday), months ahead, and long rows from 2027. Labelled
    "gælder kun til og med …"; weekends differ.
  - **Flat tariffs:** Elinord, Ikast, Forsyning Elnet, Læsø, Grindsted. Labelled "flad tarif" in the leaderboard.
  - **Extra charges not added** (shown on the company page): Forsyning Elnet `STR-NT-02` "Regional nettarif C" 0.0375;
    Aal `AAL-NT-12` "Transport - Overordnet net (time)"; Hurup `HEV-NT-11T` "Nettarif 60KV net og TME net time" 0.063;
    KONSTANT `C_FBTNTR_R` rebate rows (negative); several zero-valued rabat rows (Cerius, Sunds, Tarm, Elværk, Grindsted).
- The drift detector (`review` in the manifest) found no unlisted current "Nettarif C"-like code on 2026-11-18.

## Cross-check against the companies' own price sheets (2026-11-18)

| Company | No. | URL | Outcome |
|---|---|---|---|
| Radius Elnet | 791 | [Prisliste 1. april 2026 (PDF)](https://app.cerius-radius.dk/assets/files/Radius%20-%201.%20april%202026%20-%20Fuld%20prisliste.pdf) | Match: winter C 10,62 / 31,85 / 95,56 øre ekskl. moms = 0.106175 / 0.318524 / 0.955573. 2027 DataHub prices not yet on the site |
| Cerius | 740 | [Prisliste 1. april 2026 (PDF)](https://app.cerius-radius.dk/assets/files/Cerius%20-%201.%20april%202026%20-%20Fuld%20prisliste.pdf) | Match: 11,53 / 34,60 / 103,80 = 0.115336 / 0.346008 / 1.038025 |
| N1 (areas 016, 131, 344) | 016, 131, 344 | [n1.dk gældende priser](https://n1.dk/priser-og-vilkaar/gaeldende-priser) | Match: 8,785 / 26,356 / 79,069 øre ekskl. moms (page shows incl. moms 10,98 / 32,95 / 98,84) |
| KONSTANT Net (151, 245) | 151, 245 | [konstant.dk tariffer](https://konstant.dk/tariffer-priser-og-vilkaar/) | Match: 6,05 / 18,16 / 54,49. KONSTANT pays out a separate rebate (18,28 % H2 2026, 16,33 % from 2027) that is not deducted. The site's TLS chain failed verification at check time |
| TREFOR El-net | 244 | [trefor.dk/priser](https://www.trefor.dk/priser/) | Match: 4,29 / 12,88 / 38,63 (sheet 1 July 2026). From 2027 the hours change |

Each check is bound to one period: `data/manual/crosscheck.json` records the period (code, ValidFrom, ValidTo) and the 24
hourly DataHub prices that were compared (all eight: the winter row 2026-10-01 to 2027-01-01, KONSTANT to 2027-02-01).
If DataHub re-prices that row, or a later row takes effect (1 January 2027 for most), the site shows "Ikke krydstjekket"
for the row on screen until a new check is recorded; `npm run data:check` lists such lapsed checks.

All other companies are shown with the label "Ikke krydstjekket mod selskabets prisblad". DataHub values for Dinel, Nord
Energi, Vores Elnet, Zeanet, FLOW, Forsyning, Hurup and Aal were read but not compared with their own sites.

## Known limits

- The spot part is a 30-day average snapshot (2026-10-19 to 2026-11-17), not a live price; the summer view uses the same
  November snapshot (labelled).
- Subscriptions, supplier markup and rebates are excluded; actual bills are higher.
- The kommune helper shows companies with meters in the kommune; it does not determine the user's company. The official
  address finder (elnet.dk) is linked, never called.
- Aal's weekday/weekend slices: the explorer shows the slice valid on the visitor's date if it is in the snapshot; the
  static company page and the leaderboard show the slice valid on asOf and say so once it has ended. The company page's
  notice then names the slice in force on the visitor's date and links to it; its period labels say "Gælder nu" and
  "Tidligere" on that date (the "Flere perioder" count stays the asOf one).
- "Gælder nu" (review 20.11): the explorer picks the row in force on the visitor's Danish date (never before asOf), so a
  published 1 January row takes over on 1 January even before the refresh PR is merged. The static company page and
  the leaderboard say "pr. <asOf>" and show a notice once the row they present has ended. If no published row covers
  the visitor's date, the explorer says so instead of calling an expired row current.
- The spot snapshot and the company list are not part of the tariff diff. The refresh still replaces the spot
  snapshot when the committed one is more than 28 days older than a fresh fetch (`spotAgeGap` in
  `scripts/data-changes.mjs`). The kommune snapshot now independently triggers a refresh for a new source month,
  revised meter counts, company membership, or added/removed/renamed kommuner (`--old-kommuner`); serialization order
  alone does not. This keeps the helper's meter shares and single-company conclusions tied to the latest fetched
  E17 snapshot even when tariffs are unchanged. Company metadata changes alone still do not trigger a refresh.
- Seasons for rows are by start month; a row starting 1 January is "winter".

## Next (not in this track)

- English version; share-card image generator; LinkedIn/Reddit posts.
- Cross-check the remaining 27 companies against their price sheets.
- Daily data refresh (add a daily cron line), live/daily spot, CO2 forecast.
- Optional: show 2027 tariffs as a separate toggle; weekend slices for Aal.
- Domain, Cloudflare Pages project, analytics decision (all Dima).
