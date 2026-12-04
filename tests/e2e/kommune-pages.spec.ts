// Funnel 2026-11-27 (a): a searcher who knows their kommune but not their grid company lands on /kommune/<navn>, which
// answers from the E17 meter counts and leads on to the company page or the home helper on that kommune.
import { expect, test } from "./fixtures";
import { companies, kommuner } from "./live-data";
import { kommuneSlug, mainCompany, soleCompany } from "../../src/lib/meters";

test.use({ viewport: { width: 375, height: 812 } });

const nameOf = (n: string) => companies.find((c) => c.number === n)!;
const withMeters = (k: (typeof kommuner)[number]) => k.companies.filter((c) => c.mps > 0);
const sole = kommuner.find((k) => soleCompany(k) !== null)!;
const main = kommuner.find((k) => mainCompany(k) !== null)!;
const shared = kommuner.find((k) => soleCompany(k) === null && mainCompany(k) === null && withMeters(k).length >= 3)!;

test("a kommune with one company names it in the first screen and links its page, without JavaScript", async ({ browser }) => {
  const ctx = await browser.newContext({ javaScriptEnabled: false, viewport: { width: 375, height: 812 } });
  const page = await ctx.newPage();
  const c = nameOf(soleCompany(sole)!);
  await page.goto(`/kommune/${kommuneSlug(sole.name)}`);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(`Netselskab i ${sole.name}`);
  const answer = page.getByTestId("kommune-page-answer");
  await expect(answer).toContainText(`Kun ${c.name} har forbrugsmålere i ${sole.name}`);
  const next = page.getByTestId("kommune-page-next");
  await expect(next).toHaveAttribute("href", `/netselskab/${c.slug}`);
  expect((await next.boundingBox())!.y + 44).toBeLessThanOrEqual(812);
  await expect(page.getByTestId("kommune-page-compare")).toHaveCount(0);
  await expect(page.getByTestId("kommune-page-company")).toHaveCount(1);
  await expect(page.getByTestId("source")).toContainText("DatahubMeasuringPointStatistics");
  await ctx.close();
});

test("a kommune with one company over 99 % names it and offers the price comparison on the home helper", async ({ page }) => {
  const c = nameOf(mainCompany(main)!.number);
  await page.goto(`/kommune/${kommuneSlug(main.name)}`);
  await expect(page.getByTestId("kommune-page-answer")).toContainText(`${c.name} har`);
  await expect(page.getByTestId("kommune-page-answer")).toContainText("næsten sikkert dit netselskab");
  await expect(page.getByTestId("kommune-page-next")).toHaveAttribute("href", `/netselskab/${c.slug}`);
  await page.getByTestId("kommune-page-compare").click();
  await expect(page).toHaveURL(new RegExp(`/#vis=kommune&kommune=${kommuneSlug(main.name)}$`));
  await expect(page.locator("#kommune")).toHaveValue(main.code);
  await expect(page.locator("#kommune")).toBeFocused();
  await expect(page.getByTestId("kommune-main")).toContainText(c.name);
  // Still the preset: opening the helper chooses no company.
  await expect(page.getByTestId("preset-note")).toBeVisible();
});

test("a shared kommune lists every company with meters, most first, each linked to its page", async ({ page }) => {
  await page.goto(`/kommune/${kommuneSlug(shared.name)}`);
  await expect(page.getByTestId("kommune-page-next")).toHaveCount(0);
  const order = [...withMeters(shared)].sort((a, b) => b.mps - a.mps || a.number.localeCompare(b.number)).map((x) => nameOf(x.number));
  const rows = page.getByTestId("kommune-page-company");
  await expect(rows).toHaveCount(order.length);
  for (const [i, c] of order.entries()) await expect(rows.nth(i).getByRole("link")).toHaveAttribute("href", `/netselskab/${c.slug}`);
  await expect(page.getByRole("link", { name: "Find netselskab ud fra adresse" })).toHaveAttribute("href", /elnet\.dk/);
  await expect(page.getByTestId("kommune-page-compare")).toContainText(`hos de ${order.length} selskaber`);
});

test("a company page's kommune list links each kommune's page", async ({ page }) => {
  const c = nameOf(soleCompany(sole)!);
  await page.goto(`/netselskab/${c.slug}`);
  await page.getByTestId("company-kommuner").locator("summary").click();
  const link = page.locator(`[data-kommune="${sole.code}"] a`).first();
  await expect(link).toHaveAttribute("href", `/kommune/${kommuneSlug(sole.name)}`);
});

test("an unknown kommune page is the 404", async ({ page }) => {
  const res = await page.goto("/kommune/findes-ikke");
  expect(res?.status()).toBe(404);
});
