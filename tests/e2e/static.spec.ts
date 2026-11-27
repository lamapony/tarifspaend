import { expect, test } from "./fixtures";
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";

const out = path.resolve(__dirname, "../../out");
import { companies, defaultCompany, kommuner } from "./live-data";
import { kommuneSlug } from "../../src/lib/meters";

const other = companies.find((c) => c.number !== defaultCompany.number)!;
const last = companies[companies.length - 1];

test("static export contains every page, sitemap and robots", async () => {
  for (const f of ["index.html", "netselskaber.html", "metode.html", "404.html", "sitemap.xml", "robots.txt", "og.png", "icon.svg", "icon-32.png", "icon-64.png", "apple-touch-icon.png"]) expect(existsSync(path.join(out, f)), f).toBe(true);
  for (const c of companies) expect(existsSync(path.join(out, "netselskab", `${c.slug}.html`)), c.slug).toBe(true);
  const sitemap = readFileSync(path.join(out, "sitemap.xml"), "utf8");
  for (const k of kommuner) expect(existsSync(path.join(out, "kommune", `${kommuneSlug(k.name)}.html`)), k.name).toBe(true);
  expect(sitemap.match(/<loc>/g)?.length).toBe(3 + companies.length + kommuner.length);
  expect(sitemap).toContain("/kommune/koebenhavn</loc>");
  // No real domain configured in CI: robots must keep crawlers out.
  expect(readFileSync(path.join(out, "robots.txt"), "utf8")).toContain("Disallow: /");
});

test("every page has a unique Danish title, description and canonical", async ({ page }) => {
  const seen = new Set<string>();
  for (const p of ["/", "/netselskaber", "/metode", `/netselskab/${defaultCompany.slug}`, `/netselskab/${other.slug}`]) {
    await page.goto(p);
    await expect(page.locator("html")).toHaveAttribute("lang", "da");
    const title = await page.title();
    expect(seen.has(title), title).toBe(false);
    seen.add(title);
    await expect(page.locator('meta[name="description"]')).toHaveAttribute("content", /.{60,}/);
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute("href", new RegExp(`${p === "/" ? "/?$" : p}$`));
    await expect(page.locator('meta[property="og:image"]')).toHaveAttribute("content", /og\.png$/);
    await expect(page.locator('meta[name="robots"]').first()).toHaveAttribute("content", /noindex/);
    // A shared link shows this page's own card, not the home page's (Next replaces the layout's openGraph per page).
    await expect(page.locator('meta[property="og:url"]')).toHaveAttribute("content", new RegExp(`${p === "/" ? "/?$" : p}$`));
    const og = await page.locator('meta[property="og:title"]').getAttribute("content");
    expect(seen.has(`og:${og}`), `og:title ${og}`).toBe(false);
    seen.add(`og:${og}`);
    await expect(page.locator('meta[property="og:description"]')).toHaveAttribute("content", (await page.locator('meta[name="description"]').getAttribute("content"))!);
  }
  await page.goto("/findes-ikke");
  expect(await page.title()).toBe("Siden findes ikke | Tarifspænd");
  // The title names no season: which season's row is in force depends on the company and the date (review 20.11).
  await page.goto(`/netselskab/${defaultCompany.slug}`);
  expect(await page.title()).toBe(`${defaultCompany.name}: nettarif time for time | Tarifspænd`);
});

test("a company page's search snippet states the rank its head states", async () => {
  // Funnel 2026-11-24: a search for "<company> nettarif" asks "is mine dear?" (T5); the description answers it with the
  // page's own rank, inside the first 100 characters so a truncated snippet keeps it.
  const text = (html: string) => html.replace(/<!-- -->/g, "").replace(/<[^>]+>/g, "").replace(/&amp;/g, "&").replace(/\u00a0|&nbsp;/g, " ");
  let rankedPages = 0;
  for (const c of companies) {
    const html = readFileSync(path.join(out, "netselskab", `${c.slug}.html`), "utf8");
    const description = text(html.match(/<meta name="description" content="([^"]*)"/)![1]);
    const head = text(html).match(/Nr\. (\d+) af (\d+) rangerede netselskaber kl\. 18–19, (den [^(]+?) \(nr\. 1 er billigst\)/);
    if (!head) {
      expect(description, c.slug).not.toContain("i ranglisten");
      continue;
    }
    rankedPages++;
    const claim = ` har ${head[3]} nettarif kl. 18–19 af de ${head[2]} i ranglisten: `;
    expect(description, c.slug).toContain(claim);
    expect(description.indexOf(claim) + claim.length, c.slug).toBeLessThanOrEqual(100);
  }
  expect(rankedPages).toBeGreaterThan(0);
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

// At 360 px the semibold current link ("Netselskaber") made the nav 3 px too wide, so the ranking and every company page
// opened with a two-line header (89 px instead of 45) and the company page's answer figures ended on the screen's edge.
test("the header is one line on every page type at 360 px, and the current link does not widen the nav", async ({ page }) => {
  expect(page.viewportSize()?.width).toBe(360);
  const widths = new Set<number>();
  for (const p of ["/", "/netselskaber", "/metode", `/netselskab/${defaultCompany.slug}`, `/netselskab/${last.slug}`, "/findes-ikke"]) {
    await page.goto(p);
    // Measured in the site's font. CI (Linux Chromium) failed here at 89 px on every PR from #44 to #56, with Plex
    // loaded: Linux lays Plex out in whole pixels, 14 px wider than macOS across the wordmark and the nav, and the header
    // needed 361 px. Without the 8 px column gap it needs 353 px there (339 px on macOS).
    await page.evaluate(() => document.fonts.ready);
    const header = page.getByRole("banner");
    const box = await header.boundingBox();
    expect(box!.height, p).toBeLessThanOrEqual(48);
    widths.add(Math.round((await header.getByRole("navigation").boundingBox())!.width));
    // The hidden semibold copy that reserves the width is not read: each link keeps its one-word name.
    await expect(header.getByRole("link", { name: "Netselskaber", exact: true })).toBeVisible();
    await expect(header.getByRole("link", { name: "Metode", exact: true })).toBeVisible();
  }
  expect([...widths]).toHaveLength(1);
});

test("unknown path shows the Danish 404 page", async ({ page }) => {
  const res = await page.goto("/findes-ikke");
  expect(res?.status()).toBe(404);
  await expect(page.getByRole("heading", { name: "Siden findes ikke" })).toBeVisible();
});

test("footer carries the independence line on every page type", async ({ page }) => {
  for (const p of ["/", "/netselskaber", "/metode", `/netselskab/${last.slug}`]) {
    await page.goto(p);
    await expect(page.locator("footer")).toContainText("Uafhængigt værktøj. Ikke tilknyttet Energinet eller netselskaberne.");
  }
});

test("the static server answers a malformed URL with 400 and keeps serving", async ({ request }) => {
  const bad = await request.get("/%E0%A4%A");
  expect(bad.status()).toBe(400);
  expect((await request.get("/")).status()).toBe(200);
});
