import { readFileSync } from "node:fs";
import path from "node:path";
import { expect, test } from "./fixtures";
import { leaderboard, rankWords } from "../../src/lib/cost";
import type { AppData } from "../../src/lib/types";

// Funnel 2026-11-24 (o): a visitor from a friend's link saw their company's prices on the home page but no rank; "is it
// dear?" took a tap on "Sammenlign med de andre" and a scroll to the row. The zone line now says the ranking's own rank,
// in the first screen. Expectations are read from the client data, so a refresh changes them instead of failing them.
const app = JSON.parse(readFileSync(path.resolve(__dirname, "../../public/data/app.json"), "utf8")) as AppData;
const lb = leaderboard(app.companies, app.asOf);
const ranked = lb.filter((x) => x.status === "ranked");
const unranked = lb.filter((x) => x.status !== "ranked");

test("every ranked company on the home page says its rank kl. 18–19 in the first screen, as the company page does", async ({ page }) => {
  for (const x of ranked) {
    await page.goto(`/#selskab=${x.company.slug}`);
    const line = page.getByTestId("home-rank");
    await expect(line, x.company.slug).toHaveText(`Nettariffen kl.\u00a018–19 er ${rankWords(x)} af ${ranked.length}.`);
    await expect(line).toBeInViewport();
  }
});

test("the preset states its rank too, beside the link to the ranking", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByTestId("home-rank")).toBeVisible();
  await expect(page.getByRole("link", { name: "Sammenlign med de andre" })).toBeInViewport();
});

test("an unranked company (0 in every hour) states no rank", async ({ page }) => {
  test.skip(unranked.length === 0, "every company is ranked in this snapshot");
  await page.goto(`/#selskab=${unranked[0].company.slug}`);
  await expect(page.getByRole("link", { name: "Sammenlign med de andre" })).toBeVisible();
  await expect(page.getByTestId("home-rank")).toHaveCount(0);
});

test("the other season's row was not ranked, so its figures carry no rank", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByTestId("home-rank")).toBeVisible();
  const other = page.getByRole("radiogroup", { name: "Sæson" }).getByRole("radio", { checked: false });
  test.skip((await other.count()) === 0, "the preset has one season");
  await other.click();
  await expect(page.getByTestId("home-rank")).toHaveCount(0);
});
