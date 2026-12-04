import { readFileSync } from "node:fs";
import path from "node:path";
import { expect, test } from "./fixtures";
import type { AppData } from "../../src/lib/types";

// Funnel 2026-11-25: T5 lands a searcher on a company page. On the primary 360 × 740 phone the answer figures ended below
// the first screen on 34 of 35 company pages (median 760 px): the rank, the middle of the ranking, the spread strip, the
// zone line and three links to the ranking stood above them, and the older check compared with 812 px, not the viewport.
// A page whose head carries a caveat about the price (a published 0, a short slice, an extra charge, a company issue)
// may push the figures down: the caveat belongs above them. So may the sentence naming the companies a rank is shared with
// (KONSTANT Net 151 and 245, whose two-line name and shared rank end the figures at 810 px on 25 November 2026).
const app = JSON.parse(readFileSync(path.resolve(__dirname, "../../public/data/app.json"), "utf8")) as AppData;

test("a company page without a caveat or a shared rank in its head ends its answer figures in the first screen at 360 × 740", async ({ page }) => {
  const height = page.viewportSize()!.height;
  let checked = 0;
  for (const c of app.companies) {
    await page.goto(`/netselskab/${c.slug}`);
    await page.evaluate(() => document.fonts.ready);
    const figures = page.getByTestId("answer-figures");
    if ((await figures.count()) === 0) continue;
    if ((await page.getByTestId("company-flags").count()) > 0 || (await page.getByTestId("rank-shared").count()) > 0) continue;
    const box = await figures.boundingBox();
    expect(box!.y + box!.height, c.slug).toBeLessThanOrEqual(height);
    checked++;
  }
  // Most pages carry no caveat; a check that skipped them all would prove nothing.
  expect(checked).toBeGreaterThan(app.companies.length / 2);
});

test("below 640 px the head keeps one way to the ranking in the page and the header's; the zone line names the area", async ({ page }) => {
  const c = app.companies[0];
  await page.goto(`/netselskab/${c.slug}`);
  await expect(page.getByRole("link", { name: "Alle netselskaber" })).toBeHidden();
  await expect(page.getByRole("link", { name: "Se ranglisten" })).toHaveAttribute("href", `/netselskaber#${c.slug}`);
  await expect(page.getByRole("banner").getByRole("link", { name: "Netselskaber" })).toHaveAttribute("aria-current", "page");
  // Screen readers still hear "Elspotområde"; the eye reads the home page's "DK2, Østdanmark."
  await expect(page.getByText(`Elspotområde ${c.zone},`)).toBeAttached();

  await page.setViewportSize({ width: 768, height: 1024 });
  await expect(page.getByRole("link", { name: "Alle netselskaber" })).toBeVisible();
});
