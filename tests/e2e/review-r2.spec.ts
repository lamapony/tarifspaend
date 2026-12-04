// Redesign v2-r2 review fixes: one season per calculator, the charger's hours, honest links and keyboard paths.
import { expect, test } from "./fixtures";
import { companies, defaultCompany, hasBothSeasons, pick } from "./live-data";

test.use({ viewport: { width: 375, height: 812 } });

const twoSeasons = pick(defaultCompany.number, (c) => hasBothSeasons(c.number));

test("the other season's calculator counts only that tariff's days", async ({ page }) => {
  test.skip(!twoSeasons, "no company with both seasons in this snapshot");
  await page.goto(`/#selskab=${twoSeasons!.slug}`);
  await expect(page.getByTestId("year")).toBeVisible();
  await page.locator('[role="radiogroup"] [role="radio"][aria-checked="false"]').click();
  await expect(page.getByTestId("season-note")).toBeVisible();
  // Either the shown row's own days ("på N dage med …tariffen, … til og med …"), or, for an ended row, no period at all.
  const year = page.getByTestId("year");
  if (await year.count()) {
    await expect(year).toContainText(/på \d+ dage? med /);
    await expect(year).not.toContainText(/de næste|om året/);
    await expect(page.getByTestId("year-note")).not.toContainText("gælder en anden tarif");
  } else {
    await expect(page.getByTestId("year-none")).toBeVisible();
  }
});

test("a bigger EV charge takes more hours on the stated charger, and the text says what it assumes", async ({ page }) => {
  await page.goto("/");
  const costs = page.getByTestId("move-costs");
  await expect(costs).toContainText("Kl. 18–20");
  await page.getByLabel("kWh pr. gang").fill("40");
  await expect(costs).toContainText("Kl. 18–22"); // ceil(40 / 11) = 4 hours
  await expect(page.getByTestId("move-assumptions")).toContainText("Du regner med 40 kWh 3 gange om ugen, ladet over 4 timer");
  await expect(page.getByTestId("move-assumptions")).toContainText("Forvalget:");
  // A fixed preset keeps the kWh field focusable and says why it is fixed.
  await page.getByText("Opvask", { exact: true }).click();
  await expect(page.getByLabel("kWh pr. gang")).toHaveAttribute("readonly", "");
  await expect(page.getByLabel("kWh pr. gang")).toHaveAccessibleDescription(/Fast tal for opvask/);
});

test("an unknown company in a shared link is named, not silently replaced", async ({ page }) => {
  await page.goto("/#selskab=findesikke");
  await expect(page.getByTestId("bad-slug")).toContainText("«findesikke»");
  await expect(page).not.toHaveURL(/findesikke/);
});

test("Back steps through companies; the skip link keeps the shared state", async ({ page }) => {
  const other = companies.find((c) => c.number !== defaultCompany.number)!;
  await page.goto(`/#selskab=${defaultCompany.slug}`);
  const box = page.getByRole("combobox", { name: "Dit netselskab" });
  await box.click();
  await box.fill(other.name.slice(0, 5));
  await page.getByRole("option", { name: other.name, exact: false }).first().click();
  await expect(page).toHaveURL(new RegExp(`#selskab=${other.slug}$`));
  await page.goBack();
  await expect(box).toHaveValue(defaultCompany.name);
  // Skip link: focus moves to the content, the company stays.
  await page.keyboard.press("Tab");
  await page.keyboard.press("Enter");
  await expect(box).toHaveValue(defaultCompany.name);
  await expect(page).toHaveURL(new RegExp(`#selskab=${defaultCompany.slug}$`));
});

test("keyboard: Enter without typing keeps the company; the highlighted option stays in view", async ({ page }) => {
  await page.goto("/");
  const box = page.getByRole("combobox", { name: "Dit netselskab" });
  await box.focus();
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("Enter");
  await expect(box).toHaveValue(defaultCompany.name);
  await page.keyboard.press("ArrowDown");
  for (let i = 0; i < 20; i++) await page.keyboard.press("ArrowDown");
  const active = page.locator('[role="option"][data-active]');
  const list = page.getByRole("listbox");
  const [a, l] = await Promise.all([active.boundingBox(), list.boundingBox()]);
  expect(a!.y).toBeGreaterThanOrEqual(l!.y - 1);
  expect(a!.y + a!.height).toBeLessThanOrEqual(l!.y + l!.height + 1);
});

test("search matches words in any order and ø written as oe", async ({ page }) => {
  const oest = companies.find((c) => /øst/i.test(c.name));
  test.skip(!oest, "no company with 'øst' in its name");
  await page.goto("/");
  const box = page.getByRole("combobox", { name: "Dit netselskab" });
  await box.click();
  const first = oest!.name.split(/\s+/)[0];
  await box.fill(`oest ${first.toLowerCase()}`);
  await expect(page.getByRole("option", { name: oest!.name, exact: false })).toBeVisible();
});

test("404 guesses the company page from a mistyped address", async ({ page }) => {
  const resp = await page.goto(`/netselskab/${defaultCompany.slug.slice(0, -2)}`);
  expect(resp?.status()).toBe(404);
  await expect(page.getByTestId("guess")).toContainText(defaultCompany.name);
});

test("404 offers every equally close company page, not one of them", async ({ page }) => {
  const first = (c: { slug: string }) => c.slug.split("-")[0];
  const shared = companies.filter((c) => first(c).length >= 3 && companies.filter((x) => first(x) === first(c)).length === 2);
  test.skip(shared.length === 0, "no two companies share a first word in this snapshot");
  const resp = await page.goto(`/netselskab/${first(shared[0])}`);
  expect(resp?.status()).toBe(404);
  const guess = page.getByTestId("guess");
  for (const c of shared.filter((x) => first(x) === first(shared[0])))
    await expect(guess.getByRole("link", { name: c.name, exact: true })).toHaveAttribute("href", `/netselskab/${c.slug}`);
});

// The guess used to be added after mount above the two ways back and the company list, so on a phone they jumped down
// (CLS 0.10 on "/netselskab/trefor" at 375 px). The static 404 now holds the row hidden and an inline script shows it
// before the first paint.
test("404: the guess is there with the bundle blocked, and only the guessed company is offered", async ({ page }) => {
  await page.route("**/_next/static/chunks/**", (route) => route.abort());
  const resp = await page.goto(`/netselskab/${defaultCompany.slug.slice(0, -2)}`);
  expect(resp?.status()).toBe(404);
  const guess = page.getByTestId("guess");
  await expect(guess).toBeVisible();
  await expect(guess.getByRole("link")).toHaveCount(1);
  await expect(guess.getByRole("link", { name: defaultCompany.name, exact: true })).toHaveAttribute("href", `/netselskab/${defaultCompany.slug}`);
});

test("404: a far miss shows no guess row, with or without the bundle", async ({ page }) => {
  await page.goto("/netselskab/xyzxyzxyz");
  await expect(page.getByRole("heading", { name: "Siden findes ikke" })).toBeVisible();
  await page.waitForLoadState("networkidle");
  await expect(page.getByTestId("guess")).toBeHidden();
  await expect(page.getByText("Mente du")).toBeHidden();
});

// A visitor who cuts a company address short ("/netselskab/radius-elnet" to "/netselskab") wants the list of companies;
// the plain guess named Netselskabet Elværk, whose slug starts with the folder's name, as the page they meant.
test("404: the company folder with no company offers the ranking, with or without the bundle", async ({ page }) => {
  for (const blocked of [true, false]) {
    if (blocked) await page.route("**/_next/static/chunks/**", (route) => route.abort());
    else await page.unroute("**/_next/static/chunks/**");
    for (const path of ["/netselskab", "/netselskab/"]) {
      const resp = await page.goto(path);
      expect(resp?.status(), path).toBe(404);
      if (!blocked) await page.waitForLoadState("networkidle");
      const guess = page.getByTestId("guess");
      await expect(guess, path).toBeVisible();
      await expect(guess.getByRole("link"), path).toHaveCount(1);
      await expect(guess.getByRole("link", { name: "Alle netselskaber", exact: true })).toHaveAttribute("href", "/netselskaber");
    }
  }
  // A company under the folder still gets its own guess and not the ranking.
  await page.goto(`/netselskab/${defaultCompany.slug.slice(0, -2)}`);
  await page.waitForLoadState("networkidle");
  await expect(page.getByTestId("guess").getByRole("link")).toHaveCount(1);
  await expect(page.getByTestId("guess").getByRole("link", { name: defaultCompany.name, exact: true })).toBeVisible();
});

// Chromium reports no layout-shift entries under mobile emulation (isMobile), so this one test runs without it.
test.describe("404 layout shift", () => {
  test.use({ isMobile: false });
  test("the guess pushes nothing down once the bundle runs", async ({ page }) => {
    await page.addInitScript(() => {
      (window as unknown as { __cls: number }).__cls = 0;
      new PerformanceObserver((list) => {
        for (const e of list.getEntries() as (PerformanceEntry & { value: number; hadRecentInput: boolean })[]) {
          if (!e.hadRecentInput) (window as unknown as { __cls: number }).__cls += e.value;
        }
      }).observe({ type: "layout-shift", buffered: true });
    });
    // Hold the bundle back, so the static HTML is painted before React mounts (as on a phone on a slow line).
    await page.route("**/_next/static/chunks/**", async (route) => {
      await new Promise((r) => setTimeout(r, 400));
      await route.continue();
    });
    const first = (c: { slug: string }) => c.slug.split("-")[0];
    const shared = companies.find((c) => first(c).length >= 3 && companies.filter((x) => first(x) === first(c)).length === 2);
    for (const path of [`/netselskab/${defaultCompany.slug.slice(0, -2)}`, ...(shared ? [`/netselskab/${first(shared)}`] : []), "/netselskab", "/kommune/kobenhavn"]) {
      await page.goto(path);
      await expect(page.getByTestId("guess")).toBeVisible();
      await page.waitForLoadState("networkidle");
      expect(await page.evaluate(() => (window as unknown as { __cls: number }).__cls), path).toBe(0);
    }
  });
});

test("the company page links to its own row in the ranking, which is marked", async ({ page }) => {
  await page.goto(`/netselskab/${defaultCompany.slug}`);
  await page.getByRole("link", { name: "Se ranglisten", exact: true }).click();
  await expect(page).toHaveURL(new RegExp(`/netselskaber#${defaultCompany.slug}$`));
  const row = page.locator(`tr#${defaultCompany.slug}`);
  await expect(row).toBeInViewport();
  expect(await row.evaluate((e) => getComputedStyle(e).backgroundColor)).not.toBe("rgba(0, 0, 0, 0)");
});
