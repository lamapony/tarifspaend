// First visit: the preset company is named as a preset until the visitor (or their link) picks one.
import { expect, test } from "./fixtures";
import { companies, defaultCompany } from "./live-data";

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
