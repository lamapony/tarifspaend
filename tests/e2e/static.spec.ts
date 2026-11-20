import { expect, test } from "@playwright/test";
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";

const out = path.resolve(__dirname, "../../out");
const companies = JSON.parse(readFileSync(path.resolve(__dirname, "../../data/companies.json"), "utf8")).companies as { slug: string; name: string }[];

test("static export contains every page, sitemap and robots", async () => {
  for (const f of ["index.html", "netselskaber.html", "metode.html", "404.html", "sitemap.xml", "robots.txt", "og.png", "icon.svg", "icon-32.png", "icon-64.png", "apple-touch-icon.png"]) expect(existsSync(path.join(out, f)), f).toBe(true);
  for (const c of companies) expect(existsSync(path.join(out, "netselskab", `${c.slug}.html`)), c.slug).toBe(true);
  const sitemap = readFileSync(path.join(out, "sitemap.xml"), "utf8");
  expect(sitemap.match(/<loc>/g)?.length).toBe(3 + companies.length);
  // No real domain configured in CI: robots must keep crawlers out.
  expect(readFileSync(path.join(out, "robots.txt"), "utf8")).toContain("Disallow: /");
});

test("every page has a unique Danish title, description and canonical", async ({ page }) => {
  const seen = new Set<string>();
  for (const p of ["/", "/netselskaber", "/metode", "/netselskab/radius-elnet", "/netselskab/cerius"]) {
    await page.goto(p);
    await expect(page.locator("html")).toHaveAttribute("lang", "da");
    const title = await page.title();
    expect(seen.has(title), title).toBe(false);
    seen.add(title);
    await expect(page.locator('meta[name="description"]')).toHaveAttribute("content", /.{60,}/);
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute("href", new RegExp(`${p === "/" ? "/?$" : p}$`));
    await expect(page.locator('meta[property="og:image"]')).toHaveAttribute("content", /og\.png$/);
    await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", /noindex/);
  }
  await page.goto("/netselskab/radius-elnet");
  expect(await page.title()).toContain("Radius Elnet A/S: nettarif og vintertarif");
});

test("header shows the approved mark and pages link the favicons", async ({ page }) => {
  await page.goto("/");
  const home = page.getByRole("link", { name: "Tarifspænd, forside" });
  await expect(home).toContainText("Tarifspænd");
  const mark = home.getByTestId("brand-mark");
  await expect(mark).toBeVisible();
  await expect(mark).toHaveAttribute("aria-hidden", "true");
  await expect(mark.locator("path")).toHaveCount(4);
  await expect(page.locator('link[rel="icon"][type="image/svg+xml"]')).toHaveAttribute("href", "/icon.svg");
  await expect(page.locator('link[rel="icon"][sizes="32x32"]')).toHaveAttribute("href", "/icon-32.png");
  await expect(page.locator('link[rel="apple-touch-icon"]')).toHaveAttribute("href", "/apple-touch-icon.png");
  for (const f of ["/icon.svg", "/icon-32.png", "/icon-64.png", "/apple-touch-icon.png", "/og.png"]) {
    const res = await page.request.get(f);
    expect(res.status(), f).toBe(200);
  }
});

test("unknown path shows the Danish 404 page", async ({ page }) => {
  const res = await page.goto("/findes-ikke");
  expect(res?.status()).toBe(404);
  await expect(page.getByRole("heading", { name: "Siden findes ikke" })).toBeVisible();
});

test("footer carries the independence line on every page type", async ({ page }) => {
  for (const p of ["/", "/netselskaber", "/metode", "/netselskab/n1-131"]) {
    await page.goto(p);
    await expect(page.locator("footer")).toContainText("Uafhængigt værktøj. Ikke tilknyttet Energinet eller netselskaberne.");
  }
});
