// First visit: the preset company is named as a preset until the visitor (or their link) picks one.
import { expect, test } from "./fixtures";
import { companies, defaultCompany, kommuner } from "./live-data";

test.use({ viewport: { width: 375, height: 812 } });

test("a first visit says the company is preset; a choice or a link removes the note", async ({ page }) => {
  await page.goto("/");
  const box = page.getByRole("combobox", { name: "Dit netselskab" });
  await expect(box).toHaveValue(defaultCompany.name);
  const note = page.getByTestId("preset-note");
  await expect(note).toContainText(/^Forvalgt.*vælg det i feltet\.$/);
  await expect(box).toHaveAccessibleDescription(/Forvalgt/);

  const other = companies.find((c) => c.number !== defaultCompany.number)!;
  await box.click();
  await box.fill(other.name.slice(0, 5));
  await page.getByRole("option", { name: other.name, exact: false }).first().click();
  await expect(box).toHaveValue(other.name);
  await expect(note).toHaveCount(0);
  await expect(box).not.toHaveAccessibleDescription(/Forvalgt/);
});

test("a link that names the preset company is a choice, so no preset note", async ({ page }) => {
  await page.goto(`/#selskab=${defaultCompany.slug}`);
  await expect(page.getByRole("combobox", { name: "Dit netselskab" })).toHaveValue(defaultCompany.name);
  await expect(page.getByTestId("preset-note")).toHaveCount(0);
});

test("an unknown link keeps its own notice and no second note", async ({ page }) => {
  await page.goto("/#selskab=findesikke");
  await expect(page.getByTestId("bad-slug")).toBeVisible();
  await expect(page.getByTestId("preset-note")).toHaveCount(0);
});

test("a typed town opens the kommune helper on that kommune and chooses nothing", async ({ page }) => {
  await page.goto("/");
  const box = page.getByRole("combobox", { name: "Dit netselskab" });
  const k = kommuner[0]; // the kommune with the most companies
  await box.click();
  await box.fill(k.name);
  await page.getByRole("listbox").getByRole("option", { name: `Netselskaber i ${k.name}` }).click();
  await expect(page.getByLabel("Kommune")).toBeFocused();
  await expect(page.getByLabel("Kommune").locator("option:checked")).toHaveText(k.name);
  const res = page.getByTestId("kommune-result");
  await expect(res).toBeVisible();
  for (const x of k.companies) {
    const c = companies.find((y) => y.number === x.number);
    if (c) await expect(res).toContainText(c.name);
  }
  // Still the preset: the kommune does not decide the company, the visitor picks with "Vælg".
  await expect(box).toHaveValue(defaultCompany.name);
  await expect(page.getByTestId("preset-note")).toBeVisible();
  expect(page.url()).not.toContain("#");
});

test("a search that matches neither a company nor a kommune points to the helper", async ({ page }) => {
  await page.goto("/");
  const box = page.getByRole("combobox", { name: "Dit netselskab" });
  await box.click();
  await box.fill("0000");
  await expect(page.getByRole("status").filter({ hasText: "Intet netselskab" })).toContainText("Se hjælpen under feltet.");
  await box.press("Enter");
  await expect(box).toHaveValue("0000");
});
