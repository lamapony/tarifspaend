// Data honesty audit: for 15 pseudo-random grid companies, every rendered tariff figure must equal the raw value in
// the committed price list (data/tariffs.json, not the built client file), and every source line must name the
// dataset and the date. Radius Elnet is always included (acceptance check for 18:00 and 02:00).
import { expect, test, type Page } from "@playwright/test";
import { readFileSync } from "node:fs";
import path from "node:path";
import { currentRow, hourlyPrices } from "../../src/lib/tariff-core.mjs";

type Row = { code: string; validFrom: string; validTo: string | null; prices: (number | null)[] };
const dir = path.resolve(__dirname, "../../data");
const { companies, asOf } = JSON.parse(readFileSync(path.join(dir, "companies.json"), "utf8")) as { asOf: string; companies: { number: string; slug: string; name: string; zone: string }[] };
const { tariffs } = JSON.parse(readFileSync(path.join(dir, "tariffs.json"), "utf8")) as { tariffs: Record<string, { rows: Row[] }> };

let seed = 20261118;
const rnd = () => (seed = (seed * 1664525 + 1013904223) % 2 ** 32) / 2 ** 32;
const pool = companies.filter((c) => c.number !== "791");
const picked = [companies.find((c) => c.number === "791")!];
while (picked.length < 15) {
  const c = pool.splice(Math.floor(rnd() * pool.length), 1)[0];
  picked.push(c);
}
const num = (s: string) => Number(s.trim().replace(",", "."));
const DATE = "18. november 2026";

async function sourcesOk(page: Page) {
  const lines = page.getByTestId("source");
  expect(await lines.count()).toBeGreaterThan(0);
  for (const l of await lines.all()) {
    await expect(l).toContainText(/Energi Data Service/);
    await expect(l).toContainText(/DatahubPricelist|DayAheadPrices|ElectricitySupplierChangePerGridArea|DatahubMeasuringPointStatistics/);
    await expect(l).toContainText(/\d{1,2}\. \w+ 20\d\d/);
  }
}

test("15 companies: every rendered tariff figure equals the committed price list", async ({ page }) => {
  test.setTimeout(120_000);
  let checked = 0;
  for (const c of picked) {
    const raw = currentRow(tariffs[c.number].rows, asOf);
    expect(raw, c.name).not.toBeNull();
    const hours = hourlyPrices(raw!.prices) as number[];
    await page.goto(`/netselskab/${c.slug}`);

    // Hour-grouped tariff table of the current period.
    const period = page.locator(`[data-period="${raw!.validFrom}"]`).first();
    for (const cell of await period.locator('[data-figure="tariff"]').all()) {
      const from = Number(await cell.getAttribute("data-from"));
      const to = Number(await cell.getAttribute("data-to"));
      const v = num(await cell.innerText());
      for (let h = from; h < to; h++) expect(v, `${c.name} ${h}:00`).toBe(hours[h]);
      checked++;
    }
    // Chart table: the grid component of all 24 hours.
    const grid = page.locator('#company-table [data-figure="grid-table"]');
    await expect(grid).toHaveCount(24);
    const vals = (await grid.allTextContents()).map(num); // inside a closed <details>: textContent, not innerText
    expect(vals, c.name).toEqual(hours);
    checked += 24;
    // Readout (18:00 by default).
    expect(num(await page.locator('[data-figure="grid"]').first().innerText()), `${c.name} readout`).toBe(hours[18]);
    await sourcesOk(page);
    await expect(page.getByTestId("source").first()).toContainText(DATE);
  }
  console.log(`Audit: ${picked.length} companies, ${checked} tariff figures equal the committed DatahubPricelist rows, 0 mismatches.`);
});

test("Radius Elnet on the home chart: grid component at 18:00 and 02:00 equals the committed price list", async ({ page }) => {
  const raw = currentRow(tariffs["791"].rows, asOf)!;
  await page.goto("/#selskab=radius-elnet&saeson=vinter");
  await expect(page.getByRole("heading", { level: 2, name: "Radius Elnet A/S" })).toBeVisible();
  await page.getByText("Se alle 24 timer som tabel").click();
  const cell = (h: number) => page.locator(`#home-table [data-figure="grid-table"][data-hour="${h}"]`);
  expect(num((await cell(18).textContent()) ?? "")).toBe(raw.prices[18]); // Price19 = 18:00–19:00
  expect(num((await cell(2).textContent()) ?? "")).toBe(raw.prices[2]); // Price3 = 02:00–03:00
  await expect(page.getByTestId("source").first()).toContainText("DatahubPricelist");
  await expect(page.getByTestId("source").first()).toContainText("gennemsnit");
});

test("leaderboard figures equal the committed price list", async ({ page }) => {
  await page.goto("/netselskaber");
  for (const c of companies) {
    const raw = currentRow(tariffs[c.number].rows, asOf)!;
    const h = hourlyPrices(raw.prices);
    const row = page.locator(`tr[data-company="${c.number}"]`);
    expect(num(await row.locator('[data-figure="peak"]').innerText()), c.name).toBe(h[18]);
    expect(num(await row.locator('[data-figure="night"]').innerText()), c.name).toBe(h[2]);
  }
  await sourcesOk(page);
});
