import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";

async function axe(page: Page) {
  const results = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "best-practice"]).analyze();
  const serious = results.violations.filter((v) => v.impact === "serious" || v.impact === "critical");
  const summary = results.violations.map((v) => `${v.id} (${v.impact}): ${v.nodes.length} × ${v.nodes[0]?.target.join(" ")}`);
  if (summary.length) console.log(summary.join("\n"));
  expect(serious.map((v) => v.id), summary.join("\n")).toEqual([]);
}

for (const path of ["/", "/netselskaber", "/metode", "/netselskab/radius-elnet", "/netselskab/kimbrer-elnet", "/findes-ikke"]) {
  test(`axe: ${path}`, async ({ page }) => {
    await page.goto(path);
    await axe(page);
  });
}

test("axe: home with open picker, kommune helper and table", async ({ page }) => {
  await page.goto("/");
  await page.getByText("Ved du ikke, hvilket netselskab du har?").click();
  await page.getByLabel("Kommune").selectOption({ label: "Aarhus" });
  await page.getByText("Se alle 24 timer som tabel").click();
  await page.getByRole("combobox", { name: "Dit netselskab" }).click();
  await expect(page.getByRole("listbox")).toBeVisible();
  await axe(page);
});

test("axe: dark mode", async ({ page }) => {
  await page.emulateMedia({ colorScheme: "dark" });
  await page.goto("/netselskab/cerius");
  await axe(page);
});

test("reflow at 320 px: no horizontal scroll", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  for (const p of ["/", "/netselskaber", "/netselskab/hjerting-transformatorforening", "/metode"]) {
    await page.goto(p);
    expect(await page.evaluate(() => document.documentElement.scrollWidth), p).toBeLessThanOrEqual(320);
  }
});

test("the chart has a text alternative: readout and a 24-row table", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("list", { name: "Fordeling af prisen" }).getByRole("listitem")).toHaveCount(6);
  await expect(page.locator("#home-table caption")).toHaveText(/time for time/);
});
