// Review 20.11, item 2: the site is built on a snapshot (asOf), but "gælder nu" must follow the visitor's own date.
// Each case moves the browser clock past asOf and checks the screen against the committed rows; every company and date
// is picked by condition from data/, so a refresh changes the examples, not the outcome.
import { expect, test } from "./fixtures";
import { addDays, currentRow, hourlyPrices } from "../../src/lib/tariff-core.mjs";
import { dateDa, lastDayDa, periodDa, published } from "../../src/lib/format";
import { asOf, clientRows, companies, current, danishNoon, defaultCompany, energinet } from "./live-data";

const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

// A company whose row in force on asOf ends and is followed by a published row (Aal's few-day slices, or 1 January).
const rollover = companies
  .map((c) => {
    const cur = current(c.number);
    const next = cur?.validTo ? currentRow(clientRows(c.number), cur.validTo) : null;
    return cur && next ? { c, cur, next, on: cur.validTo! } : null;
  })
  .filter((x) => x !== null)
  .sort((a, b) => (a!.on < b!.on ? -1 : 1))[0];

test("explorer: once the row in force has ended, the next published row is 'gælder nu'", async ({ page }) => {
  test.skip(!rollover, "no row in force ends inside the snapshot window");
  const { c, cur, next, on } = rollover!;
  await page.clock.setFixedTime(danishNoon(on));
  await page.goto(`/#selskab=${c.slug}`);
  await expect(page.getByRole("heading", { level: 2, name: c.name })).toBeVisible();
  const validity = page.getByTestId("validity");
  await expect(validity).toContainText("gælder nu");
  await expect(validity).toContainText(`gyldig ${periodDa(next.validFrom, next.validTo)}`);
  await expect(validity).not.toContainText(`gyldig ${periodDa(cur.validFrom, cur.validTo)}`);
  await expect(page.getByTestId("season-note")).toHaveCount(0);
  await page.getByText("Se alle 24 timer som tabel").click();
  const grid = await page.locator('#home-table [data-figure="grid-table"]').allTextContents();
  expect(grid.map((s) => Number(s.replace(",", ".")))).toEqual(hourlyPrices(next.prices));
});

test("company page (static): once the row it presents has ended, it says so", async ({ page }) => {
  test.skip(!rollover, "no row in force ends inside the snapshot window");
  const { c, cur, on } = rollover!;
  await page.clock.setFixedTime(danishNoon(on));
  await page.goto(`/netselskab/${c.slug}`);
  const notice = page.getByTestId("row-ended");
  await expect(notice).toContainText(`gjaldt til og med ${lastDayDa(cur.validTo)}`);
  await expect(notice).toContainText(`Fra ${dateDa(cur.validTo)} gælder en ny tarif`);
  await expect(notice).toContainText("«Kommende»");
});

// The leaderboard's rows (the row in force on asOf, per company) that end first, and every row ended by that day.
const lbRows = companies
  .map((c) => ({ c, row: currentRow(clientRows(c.number), asOf) }))
  .filter((x): x is { c: (typeof companies)[number]; row: NonNullable<typeof x.row> } => x.row !== null);
const firstEnd = lbRows.map((x) => x.row.validTo).filter((v): v is string => v !== null).sort()[0];

test("leaderboard (static): once listed rows have ended, the notice names those companies and their rows say so", async ({ page }) => {
  test.skip(!firstEnd, "no listed row ends");
  const endedRows = lbRows.filter((x) => x.row.validTo !== null && x.row.validTo <= firstEnd);
  await page.clock.setFixedTime(danishNoon(firstEnd));
  await page.goto("/netselskaber");
  const notice = page.getByTestId("rows-ended");
  for (const { c, row } of endedRows) {
    // The visitor can tell from the notice whether their company is one of them, and go to its page.
    await expect(notice.getByRole("link", { name: c.name, exact: true })).toHaveAttribute("href", `/netselskab/${c.slug}`);
    if (endedRows.length === 1) await expect(notice).toContainText(`gjaldt til og med ${lastDayDa(row.validTo)}`);
    await expect(page.locator(`tr#${c.slug}`)).toContainText(`Gjaldt til og med ${lastDayDa(row.validTo)}`);
  }
  await expect(page.getByTestId("row-ended-label")).toHaveCount(endedRows.length);
  // A row still in force keeps its static label (or none), never "Gjaldt".
  const live = lbRows.find((x) => x.row.validTo === null || x.row.validTo > firstEnd)!;
  await expect(page.locator(`tr#${live.c.slug}`)).not.toContainText("Gjaldt til og med");
});

test("leaderboard: on the snapshot date no row is marked as ended", async ({ page }) => {
  await page.goto("/netselskaber");
  await expect(page.getByTestId("rows-ended")).toHaveCount(0);
  await expect(page.getByTestId("row-ended-label")).toHaveCount(0);
});

// A company whose last published row ends inside the window: after that day nothing may be called current.
const ending = companies
  .map((c) => {
    const rows = clientRows(c.number);
    const last = rows[rows.length - 1];
    return last?.validTo && !rows.some((r) => r.validTo === null) ? { c, end: rows.map((r) => r.validTo!).sort().at(-1)! } : null;
  })
  .filter((x) => x !== null)[0];

test("explorer: with no published row for today, it says so instead of calling an old row current", async ({ page }) => {
  test.skip(!ending, "every company has an open-ended row or none ends in the window");
  const { c, end } = ending!;
  await page.clock.setFixedTime(danishNoon(end));
  await page.goto(`/#selskab=${c.slug}`);
  await expect(page.getByTestId("no-current")).toContainText(`der gælder ${dateDa(end)}`);
  await expect(page.getByTestId("validity")).not.toContainText("gælder nu");
});

test("an old snapshot is named on the explorer, the company page and the leaderboard", async ({ page }) => {
  const later = addDays(asOf, 30);
  await page.clock.setFixedTime(danishNoon(later));
  await page.goto("/");
  await expect(page.getByTestId("data-age").or(page.getByTestId("no-current"))).toContainText(dateDa(asOf));
  await page.goto(`/netselskab/${defaultCompany.slug}`);
  await expect(page.getByTestId("data-age").or(page.getByTestId("row-ended"))).toBeVisible();
  await page.goto("/netselskaber");
  // The intro names the snapshot date; the notice says how many listed tariffs no longer apply (or how old the list is).
  await expect(page.getByText(`gældende ${dateDa(asOf)}`).first()).toBeVisible();
  await expect(page.getByTestId("data-age").or(page.getByTestId("rows-ended"))).toBeVisible();
  await expect(page.getByText("Gælder kun til og med")).toHaveCount(0); // static rows use a tense that stays true
});

test("on the snapshot date itself no notice is shown", async ({ page }) => {
  await page.goto(`/netselskab/${defaultCompany.slug}`);
  for (const id of ["data-age", "row-ended", "rows-ended"]) await expect(page.getByTestId(id)).toHaveCount(0);
});

test("the elafgift note prints the EA-001 row from the price list, not a typed number", async ({ page }) => {
  const ea = currentRow(energinet["EA-001"], asOf)!;
  await page.goto(`/netselskab/${defaultCompany.slug}`);
  const note = page.getByTestId("elafgift-note");
  await expect(note.locator('[data-figure="elafgift"]')).toHaveText(published(hourlyPrices(ea.prices)[0]));
  await expect(note).toContainText(new RegExp(escape(periodDa(ea.validFrom, ea.validTo))));
});
