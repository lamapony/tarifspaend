import { readFileSync } from "node:fs";
import path from "node:path";
import { expect, test } from "./fixtures";
import { fromMiddle, leaderboard, medianPeak } from "../../src/lib/cost";
import type { AppData } from "../../src/lib/types";

// Funnel 2026-11-24 (n): "nr. 32 af 34" does not say by how much. The ranking and every ranked company page name the
// middle of the ranking (the median), and the company page says how far its nettarif kl. 18–19 is from it. Expectations
// are read from the client data, so a refresh changes them instead of failing them.
const app = JSON.parse(readFileSync(path.resolve(__dirname, "../../public/data/app.json"), "utf8")) as AppData;
const lb = leaderboard(app.companies, app.asOf);
const ranked = lb.filter((x) => x.status === "ranked");
const median = medianPeak(ranked.map((x) => x.peak as number));

test("the ranking names the middle of the ranking under its heading", async ({ page }) => {
  test.skip(!median || ranked.length <= 2, "too few ranked companies for a middle");
  await page.goto("/netselskaber");
  const line = page.getByTestId("leaderboard-median");
  await expect(line).toContainText(`Midten (medianen) er ${median!.text} kr./kWh`);
  await expect(line).toBeInViewport();
});

test("every ranked company page says how far its nettarif kl. 18–19 is from the middle, in its first screen", async ({ page }) => {
  test.skip(!median || ranked.length <= 2, "too few ranked companies for a middle");
  for (const x of ranked) {
    await page.goto(`/netselskab/${x.company.slug}`);
    const line = page.getByTestId("rank-median");
    await expect(line, x.company.slug).toContainText(`Midten af de ${ranked.length} (medianen`);
    await expect(line.locator('[data-figure="median"]')).toHaveText(`${median!.text} kr./kWh`);
    const off = fromMiddle(x.peak as number, median!.value);
    if (off) await expect(line.locator('[data-figure="from-middle"]')).toHaveText(off);
    else await expect(line).toContainText("ligger på midten");
    await expect(line).toBeInViewport();
    await expect(page.locator("[data-median-tick]")).toHaveCount(1);
  }
});

test("an unranked company page names no middle", async ({ page }) => {
  const other = lb.find((x) => x.status !== "ranked");
  test.skip(!other, "every company is ranked in this snapshot");
  await page.goto(`/netselskab/${other!.company.slug}`);
  await expect(page.getByTestId("rank-median")).toHaveCount(0);
  await expect(page.locator("[data-median-tick]")).toHaveCount(0);
});
