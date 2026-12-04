# Reader tasks (redesign v2)

Who opens Tarifspænd, what they must decide or understand, and how long it may take. The critic walks these on
Playwright shots (375, 768, 1440) and on the live build; `ROUNDS.md` records the scores. A round that makes a page
prettier but moves a task answer further down is a regression.

Time boxes assume a first visit on a phone, no prior knowledge of the words "nettarif" or "spidslast".

| # | Who lands, from where | What they must decide or understand | Answer on screen | Time box |
|---|---|---|---|---|
| T1 | EV owner, from a link a friend shared (`/#selskab=…`), phone, evening | "What does one kWh cost me at the evening peak, and at night?" | The two whole prices (kl. 18–19 and kl. 02–03, inkl. moms) for their company | **10 s, first viewport, no scroll** |
| T2 | Same EV owner | "Is it worth charging at night instead of at 18? How much per charge, and over the coming weeks?" | "Flyt forbruget": per-run saving (Elbil preset), the two costs, the period saving | **30 s**, at most one scroll on a phone |
| T3 | Household puzzled by the bill | "Why is 18:30 so dear, and how much of that is my grid company's nettarif rather than the spot price?" | The price gap between evening and night, and how much of it is nettarif; readout for 18–19 | **20 s** |
| T4 | New mover who does not know their grid company | "Which grid company do I have?" then T1 | "Ved du ikke, hvilket netselskab du har?" → kommune → "Vælg", or the address finder at elnet.dk | **45 s** |
| T5 | Someone who searched "<company> nettarif", lands on `/netselskab/<slug>` | "Is my company expensive compared with the others? What does it charge per hour, as published?" | Rank line (nr. N af M, den K. dyreste/billigste), the published nettarif table | **20 s** |
| T6 | Heat-pump household planning ahead | "Does it change in January, or in summer?" | Season toggle ("Vinter (nu)", "Sommer (fra apr. 2027)"), next-tariff note in Flyt forbruget, period tables on the company page | **45 s** |
| T7 | Journalist or sceptic (audit path) | "Where does 0,955573 come from, is it checked, what is left out?" | Kilde line, Tarif/Krydstjek notes, 24-hour table, `/metode` | **60 s**, without the audit material crowding T1–T3 |

## Executive path and audit path

- **Executive path** (T1–T3, T5): identity (company), the conclusion heading, the two whole prices, the chart, the
  per-run saving. Readable from headings, figures and captions alone.
- **Audit path** (T6, T7): exact published decimals, the 24-hour table, validity, cross-check, spot window, elafgift,
  sources, method. Always present on the page, never louder than the executive path.

## Objective proxies (measured, `ROUNDS.md`)

For each task the measurement script records the top and bottom of the answer element in viewport heights (1.0 = the
answer ends exactly at the bottom of the first screen). Viewports: 375 × 812, 768 × 1024, 1440 × 900.

- T1: bottom of the two answer figures, and bottom of the chart (the evidence for them).
- T2: bottom of the per-run saving figure.
- T3: the element that names the nettarif share of the evening–night gap (if any), else the readout's Nettarif row.
- T5: the rank line and the first published nettarif table on the company page.

Funnel 20261125g: T4 also covers a pasted postal address with `DK-` before the postcode. It must offer the same kommune as the unprefixed address, within the existing picker, and leave the company choice explicit.
