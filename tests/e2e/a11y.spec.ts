import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "./fixtures";
import { companies, current, defaultCompany, isZero, kommuner } from "./live-data";

// A company with an all-zero or summer-start row in force (more warnings on screen) when there is one, else the last one.
const flagged =
  companies.find((c) => isZero(c.number)) ??
  companies.find((c) => { const m = Number(current(c.number)?.validFrom.slice(5, 7)); return m >= 4 && m <= 9; }) ??
  companies[companies.length - 1];
const longest = [...companies].sort((a, b) => b.name.length - a.name.length)[0]; // the hardest name to reflow
const other = companies.find((c) => c.number !== defaultCompany.number)!;

async function axe(page: Page) {
  const results = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "best-practice"]).analyze();
  const serious = results.violations.filter((v) => v.impact === "serious" || v.impact === "critical");
  const summary = results.violations.map((v) => `${v.id} (${v.impact}): ${v.nodes.length} × ${v.nodes[0]?.target.join(" ")}`);
  if (summary.length) console.log(summary.join("\n"));
  expect(serious.map((v) => v.id), summary.join("\n")).toEqual([]);
}

for (const path of ["/", "/netselskaber", "/metode", `/netselskab/${defaultCompany.slug}`, `/netselskab/${flagged.slug}`, "/kommune/vejle", "/kommune/koebenhavn", "/findes-ikke"]) {
  test(`axe: ${path}`, async ({ page }) => {
    await page.goto(path);
    await axe(page);
  });
}

test("axe: home with open picker, kommune helper and table", async ({ page }) => {
  await page.goto("/");
  await page.getByText("Ved du ikke, hvilket netselskab du har?").click();
  await page.getByLabel("Kommune").selectOption({ label: kommuner[0].name });
  await page.getByText("Se alle 24 timer som tabel").click();
  await page.getByRole("combobox", { name: "Dit netselskab" }).click();
  await expect(page.getByRole("listbox")).toBeVisible();
  await axe(page);
});

test("axe: picker list with a company and a kommune option", async ({ page }) => {
  await page.goto("/");
  const box = page.getByRole("combobox", { name: "Dit netselskab" });
  await box.click();
  await box.fill("nord"); // matches companies and kommuner in the current data; at least one kommune is checked below
  await expect(page.getByRole("listbox").locator("[data-place]").first()).toBeVisible();
  await axe(page);
});

test("axe: picker with no match and the helper option", async ({ page }) => {
  await page.goto("/");
  const box = page.getByRole("combobox", { name: "Dit netselskab" });
  await box.click();
  await box.fill("Norlys");
  await expect(page.getByTestId("no-match")).toBeVisible();
  await axe(page);
  // A misspelt company: the guesses sit above the helper option in the same listbox.
  await box.fill("Cerus");
  await expect(page.getByRole("listbox").locator("[data-guess]").first()).toBeVisible();
  await axe(page);
  // A misspelt town: the kommune guess sits above the helper option too.
  await box.fill("Fredriksberg");
  await expect(page.getByRole("listbox").locator("[data-place-guess]").first()).toBeVisible();
  await axe(page);
});

test("axe: an unknown link with guesses, and the 404 with guesses", async ({ page }) => {
  const first = defaultCompany.slug.split("-")[0];
  await page.goto(`/#selskab=${first}x`);
  await expect(page.getByTestId("bad-slug-guess")).toBeVisible();
  await axe(page);
  await page.goto(`/netselskab/${first}x`);
  await expect(page.getByTestId("guess")).toBeVisible();
  await axe(page);
});

test("axe: dark mode", async ({ page }) => {
  await page.emulateMedia({ colorScheme: "dark" });
  await page.goto(`/netselskab/${other.slug}`);
  await axe(page);
});

test("reflow at 320 px: no horizontal scroll", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  for (const p of ["/", "/netselskaber", `/netselskab/${longest.slug}`, "/metode", "/kommune/ringkoebing-skjern"]) {
    await page.goto(p);
    expect(await page.evaluate(() => document.documentElement.scrollWidth), p).toBeLessThanOrEqual(320);
  }
});

test("the chart has a text alternative: readout and a 24-row table", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("list", { name: "Fordeling af prisen" }).getByRole("listitem")).toHaveCount(6);
  await expect(page.locator("#home-table caption")).toHaveText(/time for time/);
});

test("forced colours: chart bars keep their colours, the selected season takes the system highlight", async ({ page }) => {
  await page.emulateMedia({ forcedColors: "active" });
  await page.goto("/");
  const bars = page.locator("[data-hour]").first().locator("..");
  expect(await bars.evaluate((e) => getComputedStyle(e).forcedColorAdjust)).toBe("none");
  const checked = page.locator('[role="radio"][aria-checked="true"]');
  if (await checked.count()) {
    expect(await checked.first().evaluate((e) => getComputedStyle(e).forcedColorAdjust)).toBe("none");
  }
  const chip = page.locator('label:has(> input[type="radio"]:checked)').first();
  expect(await chip.evaluate((e) => getComputedStyle(e).forcedColorAdjust)).toBe("none");
});

test("reduced motion: no transitions", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  const marker = page.locator("summary span[aria-hidden]").first();
  expect(await marker.evaluate((e) => getComputedStyle(e).transitionDuration)).toMatch(/^0s/);
});

test("keyboard: the season group is one tab stop with arrow keys; the open company list is not a tab stop", async ({ page }) => {
  await page.goto("/");
  const radios = page.getByRole("radiogroup", { name: "Sæson" }).getByRole("radio");
  if ((await radios.count()) === 2) {
    const checked = page.getByRole("radiogroup", { name: "Sæson" }).locator('[aria-checked="true"]');
    await checked.focus();
    const before = await checked.textContent();
    await page.keyboard.press("ArrowRight");
    await expect(page.locator('[role="radio"][aria-checked="true"]')).not.toHaveText(before!);
    await expect(page.locator('[role="radio"][aria-checked="true"]')).toBeFocused();
    expect(await radios.evaluateAll((els) => els.filter((e) => e.getAttribute("tabindex") === "0").length)).toBe(1);
  }
  await page.getByRole("combobox", { name: "Dit netselskab" }).click();
  await expect(page.getByRole("listbox")).toBeVisible();
  await page.keyboard.press("Tab");
  expect(await page.evaluate(() => document.activeElement?.getAttribute("role"))).not.toBe("listbox");
});
