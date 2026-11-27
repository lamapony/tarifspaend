// Funnel 2026-11-27 (a): a searcher who knows their kommune but not their grid company lands on /kommune/<navn>, which
// answers from the E17 meter counts and leads on to the company page or the home helper on that kommune.
import { expect, test } from "./fixtures";
import { companies, kommuner } from "./live-data";
import { kommuneSlug, kommuneTowns, mainCompany, soleCompany } from "../../src/lib/meters";
import byerJson from "../../data/byer.json";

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

// Funnel 2026-11-27 (b): a searcher who knows the town, not the kommune ("netselskab Hinnerup"), lands on the kommune page.
const byer = (byerJson as { byer: Record<string, string[]> }).byer;
const split = Object.entries(byer).find(([, codes]) => codes.length > 1 && codes.every((c) => kommuner.some((k) => k.code === c)))!;
const townHome = kommuner.find((k) => k.code === split[1][0])!;
const noTowns = kommuner.find((k) => kommuneTowns(k.code, byer).length === 0);

test("a kommune page lists its towns, without JavaScript, and links the other kommuner of a shared town name", async ({ browser }) => {
  const ctx = await browser.newContext({ javaScriptEnabled: false, viewport: { width: 375, height: 812 } });
  const page = await ctx.newPage();
  await page.goto(`/kommune/${kommuneSlug(townHome.name)}`);
  const towns = page.getByTestId("kommune-page-towns");
  const expected = kommuneTowns(townHome.code, byer).map((t) => t.town);
  await expect(towns.locator("[data-town]")).toHaveCount(expected.length);
  for (const [i, t] of expected.entries()) await expect(towns.locator("[data-town]").nth(i)).toHaveAttribute("data-town", t);
  const others = split[1].slice(1).map((c) => kommuner.find((k) => k.code === c)!);
  const links = towns.locator(`[data-town="${split[0]}"] a`);
  await expect(links).toHaveCount(others.length);
  for (const o of others) await expect(towns.locator(`[data-town="${split[0]}"] a[href="/kommune/${kommuneSlug(o.name)}"]`)).toHaveText(o.name);
  // The answer still opens the panel: the towns come after the company list.
  const answer = (await page.getByTestId("kommune-page-answer").boundingBox())!;
  expect(answer.y).toBeLessThan((await towns.boundingBox())!.y);
  await expect(page.getByTestId("source")).toContainText("BY1");
  await ctx.close();
});

test("a kommune with no BY1 town of its own shows no town list", async ({ page }) => {
  test.skip(!noTowns, "every kommune lists a town");
  await page.goto(`/kommune/${kommuneSlug(noTowns!.name)}`);
  await expect(page.getByTestId("kommune-page-answer")).toBeVisible();
  await expect(page.getByTestId("kommune-page-towns")).toHaveCount(0);
  await expect(page.getByTestId("source")).not.toContainText("BY1");
});

test("an unknown kommune page is the 404", async ({ page }) => {
  const res = await page.goto("/kommune/findes-ikke");
  expect(res?.status()).toBe(404);
});

// Funnel 2026-11-27 (c): a kommune address as people write it (ø as o, the Danish letters, capitals, "-kommune") landed on
// the 404 with no guess or a wrong company ("Mente du NOE Net" for /kommune/hoje-taastrup). Under the kommune folder the 404
// now offers the kommune page, in the static HTML (shown by the inline script before the first paint) and after mount alike.
test("a mistyped kommune address offers its kommune page and no company, with or without the bundle", async ({ page }) => {
  const kbh = kommuner.find((k) => k.name === "København");
  const hoeje = kommuner.find((k) => k.name === "Høje-Taastrup");
  test.skip(!kbh || !hoeje, "København or Høje-Taastrup missing in this snapshot");
  const cases: [string, string, string][] = [
    ["/kommune/kobenhavn", "København", "/kommune/koebenhavn"],
    ["/kommune/K%C3%B8benhavns-Kommune", "København", "/kommune/koebenhavn"],
    ["/kommune/hoje-taastrup", "Høje-Taastrup", "/kommune/hoeje-taastrup"],
    ["/kommune/Aarhus-kommune/", "Aarhus", "/kommune/aarhus"],
  ];
  for (const blocked of [true, false]) {
    if (blocked) await page.route("**/_next/static/chunks/**", (route) => route.abort());
    else await page.unroute("**/_next/static/chunks/**");
    for (const [path, name, href] of cases) {
      const resp = await page.goto(path);
      expect(resp?.status(), path).toBe(404);
      if (!blocked) await page.waitForLoadState("networkidle");
      const guess = page.getByTestId("guess");
      await expect(guess, path).toBeVisible();
      await expect(guess.getByRole("link"), path).toHaveCount(1);
      const link = guess.getByRole("link", { name: `Netselskab i ${name}`, exact: true });
      await expect(link, path).toHaveAttribute("href", href);
      await expect(link).toBeInViewport();
      expect((await link.boundingBox())!.height).toBeGreaterThanOrEqual(44);
    }
  }
  await page.goto("/kommune/kobenhavn");
  await page.waitForLoadState("networkidle");
  await page.getByTestId("guess").getByRole("link", { name: "Netselskab i København" }).click();
  await expect(page).toHaveURL(/\/kommune\/koebenhavn$/);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Netselskab i København");
});

test("a far miss under /kommune/ shows no guess row, and a company address keeps its company guess", async ({ page }) => {
  await page.goto("/kommune/xyzxyzxyz");
  await page.waitForLoadState("networkidle");
  await expect(page.getByTestId("guess")).toBeHidden();
  const c = companies[0];
  await page.goto(`/netselskab/${c.slug.slice(0, -1)}`);
  await page.waitForLoadState("networkidle");
  await expect(page.getByTestId("guess").getByRole("link", { name: /^Netselskab i / })).toHaveCount(0);
});
