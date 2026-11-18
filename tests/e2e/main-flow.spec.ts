import { expect, test } from "@playwright/test";

test.use({ viewport: { width: 375, height: 800 } });

test("pick a company, read the chart, switch season, move a load", async ({ page }) => {
  await page.goto("/");
  const box = page.getByRole("combobox", { name: "Dit netselskab" });
  await expect(box).toHaveValue("Radius Elnet A/S");
  await box.click();
  await box.fill("ceri");
  await page.getByRole("option", { name: /Cerius A\/S/ }).click();
  await expect(page.getByRole("heading", { level: 2, name: "Cerius A/S" })).toBeVisible();
  await expect(page).toHaveURL(/#selskab=cerius&saeson=vinter$/);

  // Selected hour readout = legend; prev/next move it.
  const readout = page.locator('[aria-live="polite"]');
  await expect(readout.getByText("Kl. 18–19")).toBeVisible();
  await page.getByRole("button", { name: "Næste time" }).click();
  await expect(readout.getByText("Kl. 19–20")).toBeVisible();

  // Table alternative.
  await page.getByText("Se alle 24 timer som tabel").click();
  await expect(page.locator("#home-table tbody tr")).toHaveCount(24);

  // Spot labelled as a dated average.
  await expect(page.getByTestId("source").first()).toContainText("DayAheadPrices (gennemsnit");

  // Season toggle.
  await page.getByRole("radio", { name: "sommer" }).click();
  await expect(page.getByTestId("validity")).toContainText(/Sommer|sommer|april/i);

  // Move block.
  await page.getByText("Opvask", { exact: true }).click();
  await expect(page.getByTestId("move-result")).toContainText("Du sparer");
  await page.getByText("Elbil", { exact: true }).click();
  await page.getByLabel("kWh pr. gang").fill("0");
  await expect(page.getByRole("status")).toContainText("Skriv et antal kWh");
  await page.getByLabel("kWh pr. gang").fill("30");
  await expect(page.getByTestId("move-result")).toContainText(/om året|over de næste \d+ uger/);

  // No horizontal scroll on a phone.
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(375);
});

test("kommune helper lists the companies with meters in the kommune and selects one", async ({ page }) => {
  await page.goto("/");
  await page.getByText("Ved du ikke, hvilket netselskab du har?").click();
  await page.getByLabel("Kommune").selectOption({ label: "Roskilde" });
  const res = page.getByTestId("kommune-result");
  await expect(res).toContainText("målere");
  await expect(res.getByTestId("source")).toContainText("DatahubMeasuringPointStatistics");
  await res.getByRole("button", { name: /^Vælg / }).first().click();
  await expect(page).toHaveURL(/#selskab=/);
});

test("hash restores the company on reload", async ({ page }) => {
  await page.goto("/#selskab=trefor-el-net&saeson=vinter");
  await expect(page.getByRole("heading", { level: 2, name: "TREFOR El-net A/S" })).toBeVisible();
});

test("tap targets are at least 44 px and nothing overflows at 375 px", async ({ page }) => {
  for (const p of ["/", "/netselskaber", "/netselskab/radius-elnet", "/metode"]) {
    await page.goto(p);
    expect(await page.evaluate(() => document.documentElement.scrollWidth), p).toBeLessThanOrEqual(375);
    const small = await page.evaluate(() =>
      [...document.querySelectorAll("main button, main summary, main select, main input:not(.sr-only), header a, [data-testid=leaderboard] td a")]
        .map((e) => ({ t: (e.textContent || e.getAttribute("aria-label") || e.tagName).trim().slice(0, 30), h: e.getBoundingClientRect().height }))
        .filter((x) => x.h > 0 && x.h < 44),
    );
    expect(small, `${p}: ${JSON.stringify(small)}`).toEqual([]);
  }
});
