import { expect, test } from "@playwright/test";

test("company page: tariff periods, cross-check state, source lines", async ({ page }) => {
  await page.goto("/netselskab/radius-elnet");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Radius Elnet A/S: nettarif time for time");
  await expect(page.getByTestId("verified")).toBeVisible();
  await expect(page.getByText(/Gælder nu: 1\. oktober 2026/)).toBeVisible();
  for (const s of await page.getByTestId("source").all()) await expect(s).toContainText("DatahubPricelist");
});

test("unverified company carries the label", async ({ page }) => {
  await page.goto("/netselskab/dinel");
  await expect(page.getByTestId("unverified")).toHaveText("Ikke krydstjekket mod selskabets prisblad");
});

test("zero row is shown as published, flagged and not ranked", async ({ page }) => {
  await page.goto("/netselskab/kimbrer-elnet");
  await expect(page.getByTestId("zero")).toContainText("0,00 kr. i alle timer");
  await page.goto("/netselskaber");
  const row = page.locator('tr[data-company="084"]');
  await expect(row.locator("td").first()).toHaveText("–");
  await expect(row).toContainText("Ikke rangeret");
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
