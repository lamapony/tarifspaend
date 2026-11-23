import { expect, test } from "./fixtures";
import { isFlat } from "../../src/lib/tariff-core.mjs";
import { periodDa } from "../../src/lib/format";
import { asOf, checked, companies, current, dateDa, defaultCompany, isZero, pick, rowsOf, verifiedNow } from "./live-data";

// Radius while it has a row in force (the usual case), otherwise any company that has one: a publication gap right after
// a refresh must not fail CI.
const withRow = pick(defaultCompany.number, (c) => !!current(c.number));
test("company page: tariff periods, cross-check state, source lines", async ({ page }) => {
  test.skip(!withRow, "no company has a row in force in this snapshot");
  const c = withRow!;
  const cur = current(c.number)!;
  await page.goto(`/netselskab/${c.slug}`);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(c.name);
  // The header label follows the row in force: verified only while the check still covers exactly that period.
  await expect(page.getByTestId(verifiedNow(c.number) ? "verified" : "unverified")).toBeVisible();
  // Static page: the row is named as in force on the snapshot date, not "nu" (review 20.11).
  await expect(page.getByText(`Gælder pr. ${dateDa(asOf)}: ${periodDa(cur.validFrom, cur.validTo)}`)).toBeVisible();
  await expect(page.locator('[data-figure="peak-now"]')).toHaveCount(isZero(c.number) ? 0 : 1);
  // The tariff sections cite the price list; the meters-by-kommune block in the head cites the metering-point data.
  for (const s of await page.locator('section [data-testid="source"]').all()) await expect(s).toContainText("DatahubPricelist");
  await expect(page.getByTestId("company-kommuner").getByTestId("source")).toContainText("DatahubMeasuringPointStatistics");
});

test("cross-check labels are per period: only the checked period carries it", async ({ page }) => {
  for (const c of companies.filter((x) => checked(x.number))) {
    await page.goto(`/netselskab/${c.slug}`);
    const ok = checked(c.number)!;
    for (const r of rowsOf(c.number)) {
      const el = page.locator(`[data-period="${r.validFrom}"]`);
      if ((await el.count()) === 0) continue; // period outside the displayed window
      const isOk = r.validFrom === ok.validFrom && r.validTo === ok.validTo;
      await expect(el.first(), `${c.name} ${r.validFrom}`).toContainText(isOk ? "Krydstjekket mod selskabets prisblad" : "Ikke krydstjekket mod selskabets prisblad");
    }
  }
});

const noRow = companies.filter((c) => !current(c.number));
test("a company with no row in force says so and is not marked as checked", async ({ page }) => {
  test.skip(noRow.length === 0, "every company has a row in force in this snapshot");
  for (const c of noRow) {
    await page.goto(`/netselskab/${c.slug}`);
    await expect(page.getByText(`Ingen C-tarif gælder pr. ${dateDa(asOf)} i prislisten.`), c.name).toBeVisible();
    await expect(page.getByTestId("unverified"), c.name).toBeVisible();
  }
});

// Dinel while its row in force is unchecked; a newly recorded check moves the test to another unchecked company.
const unverified = pick("233", (c) => !verifiedNow(c.number));
test("unverified company carries the label", async ({ page }) => {
  test.skip(!unverified, "every company's row in force is cross-checked");
  await page.goto(`/netselskab/${unverified!.slug}`);
  await expect(page.getByTestId("unverified")).toHaveText("Ikke krydstjekket mod selskabets prisblad");
});

const zero = companies.filter((c) => isZero(c.number));
test("zero row is shown as published, flagged and not ranked", async ({ page }) => {
  // Live data: whichever companies publish 0.00 in every hour today (Kimbrer on 18 November 2026). The fixed case is a
  // unit test; this one must not fail a refresh once Kimbrer's 2027 row takes effect.
  test.skip(zero.length === 0, "no company publishes an all-zero current row in this snapshot");
  for (const c of zero) {
    await page.goto(`/netselskab/${c.slug}`);
    await expect(page.getByTestId("zero")).toContainText("0 kr. i alle timer");
  }
  await page.goto("/netselskaber");
  for (const c of zero) {
    const row = page.locator(`tr[data-company="${c.number}"]`);
    await expect(row.locator("td").first()).toHaveText("–");
    await expect(row).toContainText("Ikke rangeret");
  }
});

test("leaderboard ranks by the 18:00 tariff and explains flat tariffs", async ({ page }) => {
  await page.goto("/netselskaber");
  const peaks = (await page.locator('[data-testid="leaderboard"] tbody tr').evaluateAll((rows) =>
    rows.filter((r) => r.querySelector("td")?.textContent !== "–").map((r) => Number(r.querySelector('[data-figure="peak"]')!.textContent!.replace(",", "."))),
  )) as number[];
  // Ranked = a row in force that is not 0 in every hour (in a publication gap there are fewer).
  const ranked = companies.filter((c) => current(c.number) && !isZero(c.number));
  expect(peaks.length).toBe(ranked.length);
  for (let i = 1; i < peaks.length; i++) expect(peaks[i]).toBeGreaterThanOrEqual(peaks[i - 1]);
  if (ranked.some((c) => isFlat(current(c.number)!.prices))) await expect(page.getByText(/Flad tarif/).first()).toBeVisible();
  await expect(page.getByTestId("source")).toContainText("ElectricitySupplierChangePerGridArea");
});

test("method page prints formula, constants with sources and the manifest", async ({ page }) => {
  await page.goto("/metode");
  await expect(page.getByTestId("formula")).toContainText("× 1,25");
  await expect(page.getByTestId("constants")).toContainText("Moms");
  await expect(page.getByTestId("constants")).toContainText("Elafgift 2026");
  const rows = page.locator('[data-testid="manifest"] tbody tr');
  await expect(rows).toHaveCount(5);
  await expect(page.getByText(/Contains data used pursuant to 'Conditions for use of Danish public-sector data'/).first()).toBeVisible();
});
