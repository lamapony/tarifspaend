import { expect, test } from "@playwright/test";
import { checked, companies, current, dateDa, isZero, rowsOf } from "./live-data";

test("company page: tariff periods, cross-check state, source lines", async ({ page }) => {
  const cur = current("791")!;
  await page.goto("/netselskab/radius-elnet");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Radius Elnet A/S");
  // The header label follows the row in force: verified only while the check still covers exactly that period.
  await expect(page.getByTestId(checked("791") === cur ? "verified" : "unverified")).toBeVisible();
  await expect(page.getByText(`Gælder nu: ${dateDa(cur.validFrom)}`)).toBeVisible();
  for (const s of await page.getByTestId("source").all()) await expect(s).toContainText("DatahubPricelist");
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

test("unverified company carries the label", async ({ page }) => {
  await page.goto("/netselskab/dinel");
  await expect(page.getByTestId("unverified")).toHaveText("Ikke krydstjekket mod selskabets prisblad");
});

const zero = companies.filter((c) => isZero(c.number));
test("zero row is shown as published, flagged and not ranked", async ({ page }) => {
  // Live data: whichever companies publish 0.00 in every hour today (Kimbrer on 18 November 2026). The fixed case is a
  // unit test; this one must not fail a refresh once Kimbrer's 2027 row takes effect.
  test.skip(zero.length === 0, "no company publishes an all-zero current row in this snapshot");
  for (const c of zero) {
    await page.goto(`/netselskab/${c.slug}`);
    await expect(page.getByTestId("zero")).toContainText("0,00 kr. i alle timer");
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
  expect(peaks.length).toBeGreaterThan(30);
  for (let i = 1; i < peaks.length; i++) expect(peaks[i]).toBeGreaterThanOrEqual(peaks[i - 1]);
  await expect(page.getByText(/Flad tarif/).first()).toBeVisible();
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
