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

test("a search that matches nothing offers the helper as its one option, and chooses nothing", async ({ page }) => {
  await page.goto("/");
  const box = page.getByRole("combobox", { name: "Dit netselskab" });
  await box.click();
  // A postcode: said plainly that it does not decide the company (no company number has four digits here).
  await box.fill("0000");
  const status = page.getByRole("status").filter({ hasText: "Intet netselskab" });
  await expect(status).toContainText("«0000». Postnummeret afgør ikke netselskabet.");
  await expect(page.getByTestId("no-match")).toBeVisible();
  // The company on the bill: the supplier is not the grid company.
  await box.fill("Norlys");
  await expect(status).toContainText("Netselskabet er ikke det selskab, du køber strøm af.");
  const help = page.getByRole("listbox").getByRole("option", { name: "Find dit netselskab ud fra kommune eller adresse" });
  await expect(help).toBeVisible();
  // The option is active, so Enter opens the helper (as a tap does); the helper line is no longer under the list.
  await expect(box).toHaveAttribute("aria-activedescendant", (await help.getAttribute("id"))!);
  await box.press("Enter");
  await expect(page.getByLabel("Kommune")).toBeFocused();
  await expect(page.getByRole("link", { name: "Find netselskab ud fra adresse" })).toBeVisible();
  await expect(page.getByRole("listbox")).toHaveCount(0);
  // Still the preset: nothing was chosen for the visitor.
  await expect(box).toHaveValue(defaultCompany.name);
  await expect(page.getByTestId("preset-note")).toBeVisible();
  expect(page.url()).not.toContain("#");
});

test("a tap on the helper option opens the helper", async ({ page }) => {
  await page.goto("/");
  const box = page.getByRole("combobox", { name: "Dit netselskab" });
  await box.click();
  await box.fill("8000");
  await page.getByRole("option", { name: "Find dit netselskab ud fra kommune eller adresse" }).click();
  await expect(page.getByLabel("Kommune")).toBeFocused();
  await expect(page.getByLabel("Kommune")).toBeInViewport();
});

test("a near-miss link offers the companies it most likely meant, and a tap chooses one", async ({ page }) => {
  // Two companies share the first word of their link name (TREFOR, KONSTANT, N1): both are offered, neither is chosen.
  const byFirst = new Map<string, typeof companies>();
  for (const c of companies) byFirst.set(c.slug.split("-")[0], [...(byFirst.get(c.slug.split("-")[0]) ?? []), c]);
  const pair = [...byFirst.entries()].find(([w, cs]) => w.length >= 3 && cs.length === 2);
  test.skip(!pair, "no two companies share a first word in this snapshot");
  const [word, cs] = pair!;
  await page.goto(`/#selskab=${word}`);
  const notice = page.getByTestId("bad-slug");
  await expect(notice).toContainText(`«${word}»`);
  const guess = page.getByTestId("bad-slug-guess");
  for (const c of cs) await expect(guess.getByRole("button", { name: c.name, exact: true })).toBeVisible();
  await expect(page).not.toHaveURL(new RegExp(`selskab=${word}`));

  await guess.getByRole("button", { name: cs[1].name, exact: true }).click();
  const box = page.getByRole("combobox", { name: "Dit netselskab" });
  await expect(box).toHaveValue(cs[1].name);
  await expect(box).toBeFocused();
  await expect(page).toHaveURL(new RegExp(`#selskab=${cs[1].slug}$`));
  await expect(notice).toHaveCount(0);
  await expect(page.getByTestId("preset-note")).toHaveCount(0);
});

test("an unknown link with no near miss offers no guess", async ({ page }) => {
  await page.goto("/#selskab=findesikke");
  await expect(page.getByTestId("bad-slug")).toContainText("vælg dit netselskab ovenfor");
  await expect(page.getByTestId("bad-slug-guess")).toHaveCount(0);
});

test("companies whose names differ only by a number are told apart by their kommuner", async ({ page }) => {
  await page.goto("/");
  const box = page.getByRole("combobox", { name: "Dit netselskab" });
  // Names that are equal once the trailing " - NNN" is dropped (N1 A/S - 016, - 131, - 344 in November 2026).
  const stem = (n: string) => n.replace(/\s*-\s*\d+$/, "");
  const family = companies.filter((c) => companies.some((o) => o.number !== c.number && stem(o.name) === stem(c.name)));
  test.skip(family.length === 0, "no two company names differ only by a number");
  const first = family[0];
  const siblings = family.filter((c) => stem(c.name) === stem(first.name));
  await box.click();
  await box.fill(stem(first.name));
  const lines: string[] = [];
  for (const c of siblings) {
    const opt = page.getByRole("listbox").locator(`[id$="-opt-${c.number}"]`);
    await expect(opt).toContainText(/Kommuner?: /);
    lines.push((await opt.innerText()).trim());
  }
  // Each sibling reads differently (its kommuner), not just by its number.
  expect(new Set(lines.map((l) => l.replace(/^.*\n/, ""))).size).toBe(siblings.length);
  // The Kilde of the panel names the metering-point data the line is read from, also after a choice.
  await page.getByRole("listbox").locator(`[id$="-opt-${first.number}"]`).click();
  await expect(page.locator("[data-explorer]").getByTestId("source").last()).toContainText("DatahubMeasuringPointStatistics");
});
