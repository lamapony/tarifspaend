# Cost model

Code: `src/lib/cost.ts` (pure functions), `src/lib/tariff-core.mjs` (price-list rules), `src/lib/spot-core.mjs`
(spot snapshot). Tests: `tests/unit/*.test.ts`. Constants: `src/lib/constants.ts` (each with source URL and verified date).

## Formula

Price of one kWh in Danish clock hour *h*, kr./kWh incl. moms:

```
total_h = (spot_h + nettarif_h + transmission + system + elafgift) × (1 + moms)
moms_h  = (spot_h + nettarif_h + transmission + system + elafgift) × moms
```

| Term | Source | Value on 2026-11-18 |
|---|---|---|
| `nettarif_h` | DatahubPricelist, ChargeType D03, the company's whitelisted household C code (`data/manual/c-tariff-codes.json`), `Price{h+1}`. A null `PriceN` takes `Price1` (dataset comment). | per company |
| `spot_h` | DayAheadPrices, zone of the company (DK1/DK2 from DatahubMeasuringPointStatistics), average for clock hour *h* over the last 30 complete days, DKK/MWh ÷ 1000 | per zone, period 2026-10-19 to 2026-11-17 |
| `transmission` | DatahubPricelist, Energinet GLN 5790000432752, code `40000` "Transmissions nettarif" | 0.043 (2026), 0.056 (2027) |
| `system` | same, code `41000` "Systemtarif" | 0.072 (2026), 0.049 (2027) |
| `elafgift` | same, code `EA-001` "Elafgift" | 0.008 (2026-01-01 to 2028-01-01) |
| `moms` | constant `MOMS_C` | 0.25 |

Energinet's charges and elafgift are taken on the tariff row's start date (or the screen date if the row is current), so the
upcoming 2027 rows use Energinet's 2027 tariffs.

**Screen date.** The explorer computes everything (the row in force, "gælder nu", the 52-week saving and its "de næste N
dage") for the visitor's Danish calendar date, but never for a date before the snapshot asOf (`effectiveDate` in
`src/lib/today.ts`). Rows up to the fetch window are in the snapshot, so a published 1 January row takes over on 1 January
without a rebuild. If no published row covers the date, nothing is called current. Static pages use asOf and say "pr.
<asOf>".

**Not included:** the supplier's own markup per kWh, all subscriptions (grid company, Energinet's systemabonnement, supplier),
fees, rebates (e.g. KONSTANT's paid-out rebate), producer tariffs, reduced elafgift for electric heating above 4,000 kWh,
B and A customers. The screen says so.

### Current-row rule
A row covers date *d* when `ValidFrom ≤ d < ValidTo` (ValidTo exclusive; empty = open). When several rows cover *d*, the
newest `ValidFrom` wins. Rows may start in an earlier year (Læsø 2025-01-01). Several whitelisted codes for the same
period must carry identical prices (`conflictingDates`), otherwise the company is flagged.

### Seasons
A row's season follows the month of `ValidFrom`: October–March winter, April–September summer (Forsyningstilsynet). The
toggle shows the current row for its season, otherwise the next upcoming row of the other season, otherwise the latest
past one labelled "udløbet".

### Spot snapshot and DST
Quarter-hours are averaged per (date, clock hour), then across days (each day weighs the same). On the autumn DST day
(2026-10-25) `TimeDK` repeats 02:00–02:45, so that day's 02:00 value averages 8 quarter-hours; on the spring DST day
02:00 is absent and that hour has one day fewer (`days` field). Nulls are skipped, negative prices are kept. Min and max
are over the daily hour values.

### Loads ("flyt forbruget")
A run uses *kWh* spread evenly over *n* whole clock hours from start *s*: `cost(s) = Σ_{i<n} total_{(s+i) mod 24} × kWh / n`.
Hours past midnight wrap to 00:00 of the same representative day. The cheapest start minimises `cost(s)`; saving =
`cost(18) − cost(best)` for the tariff row on screen. A load of 24 hours or more has no saving (`MAX_MOVE_HOURS` = 23):
it covers every clock hour, and past 24 the wrap-around counts some hours twice. On the 11 kW charger that caps a typed
EV charge at 23 × 11 = 253 kWh; above it the calculator asks for one charge instead of showing a figure.

A cheapest-start comparison requires prices for every candidate start. If any candidate includes a missing hour,
`cheapestStart` and `moveSaving` return null: the unknown start could be cheaper than every known one. A known original
load can still have a `loadCost`, but it cannot establish a saving against an unknown daily minimum. The period saving
also leaves those days out. Published zero and negative prices remain valid inputs.

Longer-term figure (`yearlySaving`): counted day by day over the next 364 days (52 weeks). Runs per week are spread
evenly over the 7 days, so each day earns per-run saving × runs per week ÷ 7 at the row in force on that day. Runs per
week are at most 7 (`MAX_PER_WEEK`): each counted run moves one start away from 18:00, and a day has one 18:00, so
above 7 the calculator asks for at most 7 instead of showing a period figure. Days with no
published tariff are left out, never estimated, so a row that covers 3 days earns 3/7 of a week (Aal's few-day slices).
The screen says "om året" only when all 364 days are covered, otherwise "over de næste N uger" (or "N dage" when the
count is not whole weeks) and the last covered day, which is the tariff's real last day. "De næste" is used only when the
covered days run unbroken from today; with a publication gap (say only 18 and 25 November) the screen names the count and
the range instead: "på 2 dage med offentliggjort tarif mellem 18. november 2026 og 25. november 2026" (`savingLabel`). The spot snapshot is the same for
every day (stated on screen).

## Hand-computed cases (unit tests)

**Case A, one hour** (`tests/unit/cost.test.ts`). Radius Elnet winter 18:00 nettarif 0.955573, spot 1,000 DKK/MWh,
transmission 0.043, system 0.072, elafgift 0.008:
net = 1 + 0.955573 + 0.115 + 0.008 = 2.078573; moms = 0.51964325; total = 2.59821625 kr./kWh.

**Case B, a load.** Profile 1 kr. at 00–06, 2 kr. at 06–17 and 21–24, 4 kr. at 17–21. A 10 kWh run over 2 hours:
start 18 → 5 × 4 + 5 × 4 = 40 kr.; start 23 → 5 × 2 + 5 × 1 = 15 kr.; cheapest start 00 → 10 kr.; saving 30 kr.

**Case D, 52-week saving** (`yearlySaving` test). Rows 2026-10-01..2027-01-01 (peak 1.0, night 0.2) and
2027-01-01..2027-04-01 (peak 1.8, night 0.2), zero spot and zero charges, 1 kWh over 1 hour, 7 times a week (1 a day),
asOf 2026-11-18: per-run savings 0.8 × 1.25 = 1.0 and 1.6 × 1.25 = 2.0; days 2026-11-18 to 2026-12-31 (44) on the first
row and 2027-01-01 to 2027-03-31 (90) on the second; total 44 × 1.0 + 90 × 2.0 = 224.0 kr. over 134 days; publication
stops after 31 March 2027. A row covering only 18-20 November earns 3 runs, not 7.

**Case C, committed data, Radius Elnet on 2026-11-18** (asserted against the formula in `cost.test.ts`; the audit e2e
checks the rendered nettarif equals the price list):

| Hour | spot (avg DK2) | nettarif | Energinet | elafgift | net | total × 1.25 |
|---|---|---|---|---|---|---|
| 18:00 | 2.126533 | 0.955573 | 0.115 | 0.008 | 3.205106 | **4.006383** (shown 4,01) |
| 02:00 | 1.293836 | 0.106175 | 0.115 | 0.008 | 1.523011 | **1.903764** (shown 1,90) |

**Case E, the evening–night gap** (`priceGap`). The gap is taken between the two figures as shown (rounded to 2
decimals), so the screen's arithmetic checks out: Radius on 2026-11-18, 4,01 − 1,90 = **2,11 kr.** The nettarif share
is computed unrounded and is the same with or without moms (moms is 25 % of every part): (0.955573 − 0.106175) ÷
(3.205106 − 1.523011) = 0.849398 ÷ 1.682095 = 0.505 → shown **50 %**. The spot share is 0.832697 ÷ 1.682095 = 0.495;
Energinet and elafgift are flat by hour, so the two shares add to 1 and the screen says "resten er spotprisen". Unit test:
a made-up profile with nettarif +0.8 and spot +1.6 between the hours gives 1/3 and 2/3. A missing price gives no gap;
no positive gap gives no shares.

## Constants and assumptions

| Constant | Value | Source | Verified |
|---|---|---|---|
| Moms | 25 % | [Den juridiske vejledning D.A.9, momsloven § 33](https://info.skat.dk/data.aspx?oid=1921136): "Afgiften udgør 25 pct. af afgiftsgrundlaget." | 2026-11-18 |
| Elafgift 2026 (cross-check of EA-001) | 0.8 øre = 0.008 kr./kWh | [Skattestyrelsen, 1.1.2026](https://skat.dk/erhverv/afgifter-paa-varer-og-ydelser-punktafgifter/nyhedsbrev-afgifter/midlertidig-nedsaettelse-af-elafgiften-i-2026-og-2027): "Satsen er 0,8 øre pr. kWh svarende til 0,008 kr. pr. kWh fra 1. januar 2026 til 31. december 2027." Also [E.A.4.3.6.1](https://info.skat.dk/data.aspx?oid=2061620). | 2026-11-18 |
| Energinet tariffs | 4.3 + 7.2 øre (2026), 5.6 + 4.9 øre (2027) | taken from DataHub; cross-checked with [tarifkatalog 2026](https://www.energinet.dk/media/ikylsqle/energinets-tarifkatalog-2026.pdf) and [2027](https://www.energinet.dk/media/y4sp1f0e/energinets-tarifkatalog-2027.pdf) | 2026-11-18 |
| Time bands (names only) | lavlast 00–06, højlast 06–17 and 21–24, spidslast 17–21 | [Forsyningstilsynet, bilag til Tarifmodel 3.0](https://forsyningstilsynet.dk/Media/638224234224920640/bilag-til-principnotat-til-tarifmodel-30.pdf). Prices always come from the company's own 24 values. | 2026-11-18 |
| Seasons | winter Oct–Mar, summer Apr–Sep | [Forsyningstilsynet, husholdningstariffer (2024)](https://forsyningstilsynet.dk/Media/638536031032121805/Elnetvirksomhedernes%20tariffer%20for%20husholdninger.pdf) | 2026-11-18 |
| Weeks per season | 26 | calendar assumption, labelled | – |
| Preset EV | 18 kWh, 2 h, 3/week | 18 kWh = 100 km at [FDM's 18 kWh/100 km](https://fdm.dk/vaerd-at-vide/ladeloesninger/hvad-koster-det-at-lade-en-elbil-op-hjemme); 11 kW charger and 3/week are assumptions; kWh editable | 2026-11-18 |
| Preset dishwasher | 0.9 kWh, 2 h, 5/week | [Bolius](https://www.bolius.dk/hvad-koster-det-at-bruge-en-opvaskemaskine-42601): 0.9 kWh per wash, A++, 10 place settings; duration and frequency assumptions | 2026-11-18 |
| Preset wash + dryer | 2.16 kWh, 3 h, 3/week | 0.46 kWh washing machine class A ([Bolius](https://www.bolius.dk/hvad-koster-det-at-bruge-en-vaskemaskine-3797)) + 1.7 kWh heat-pump dryer, upper end ([Forbrugerrådet Tænk](https://taenk.dk/test/toerretumblere/hvilken-type-toerretumbler-skal-jeg-vaelge)); duration and frequency assumptions | 2026-11-18 |
| Preset heat pump hour | 1 kWh, 1 h, 7/week | **assumption**, labelled; context: [Bolius](https://www.bolius.dk/det-koster-de-forskellige-opvarmningsformer-887) 5,485 kWh/year for air-to-water in a 130 m² house (0.63 kWh/h annual average). No official per-hour figure found. | 2026-11-18 |
