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

// Safari on iPhone shares the canonical URL without the hash (WebKit bug 250317), so a shared home page lost the
// company. The panel's own button hands over the link with the company (and a chosen season).
test("Del linket hands over the link with the company", async ({ page, context }) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  const other = companies.find((c) => c.number !== defaultCompany.number)!;
  await page.goto(`/#selskab=${other.slug}`);
  // Desktop Chromium has no navigator.share in some builds and the phone emulation may: force the copy path.
  await page.evaluate(() => {
    delete (Navigator.prototype as { share?: unknown }).share;
  });
  const row = page.getByTestId("share");
  await expect(row).toContainText(`Send prisen for ${other.name} til en anden.`);
  const button = row.getByRole("button", { name: "Del linket" });
  await button.scrollIntoViewIfNeeded();
  const before = await button.boundingBox();
  await button.click();
  await expect(row.getByRole("button", { name: "Linket er kopieret" })).toBeVisible();
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(new URL(`/#selskab=${other.slug}`, page.url()).href);
  // The label change does not move or resize the button (fixed width).
  expect(await row.getByRole("button").boundingBox()).toEqual(before);
  await expect(row.getByRole("status")).toHaveText(`Linket til ${other.name} er kopieret.`);

  // Another company: the old "kopieret" goes with the old link.
  await page.goto(`/#selskab=${defaultCompany.slug}`);
  await expect(row.getByRole("button", { name: "Del linket" })).toBeVisible();
  await expect(row).toContainText(`Send prisen for ${defaultCompany.name} til en anden.`);
});

test("the ranking opened on a company's row leads back to that company's whole price", async ({ page }) => {
  const other = companies.find((c) => c.number !== defaultCompany.number)!;
  await page.goto(`/#selskab=${other.slug}`);
  await page.getByRole("link", { name: "Sammenlign med de andre" }).click();
  await expect(page).toHaveURL(new RegExp(`/netselskaber#${other.slug}$`));
  // Only the marked row offers the way back, and it is in view with the row.
  const back = page.getByTestId("row-back");
  await expect(back.filter({ visible: true })).toHaveCount(1);
  const rowBack = page.locator(`tr#${other.slug}`).getByTestId("row-back");
  await expect(rowBack).toBeInViewport();
  await expect(rowBack).toHaveAccessibleName(`Hele prisen time for time hos ${other.name}`);
  // The closing link names the company and carries it too, instead of "dit netselskab" and the preset.
  const closing = page.getByTestId("back-to-price");
  await expect(closing).toHaveText(`Se hele prisen time for time hos ${other.name}`);
  await expect(closing).toHaveAttribute("href", `/#selskab=${other.slug}`);

  await rowBack.click();
  await expect(page.getByRole("combobox", { name: "Dit netselskab" })).toHaveValue(other.name);
  await expect(page.getByTestId("preset-note")).toHaveCount(0);
});

test("the ranking without a company in the address keeps the plain way home", async ({ page }) => {
  await page.goto("/netselskaber");
  await expect(page.getByTestId("row-back").filter({ visible: true })).toHaveCount(0);
  const closing = page.getByTestId("back-to-price");
  await expect(closing).toHaveText("Se hele prisen time for time hos dit netselskab");
  await expect(closing).toHaveAttribute("href", "/");
});

test("the site's own links keep the chosen company: method page, header and back home", async ({ page }) => {
  const other = companies.find((c) => c.number !== defaultCompany.number)!;
  await page.goto(`/#selskab=${other.slug}&saeson=sommer`);
  const header = page.getByRole("banner");
  await expect(header.getByRole("link", { name: "Netselskaber" })).toHaveAttribute("href", `/netselskaber#${other.slug}`);
  await expect(page.getByRole("contentinfo").getByRole("link", { name: "Sådan regner vi" })).toHaveAttribute("href", `/metode?selskab=${other.slug}`);

  await page.getByTestId("move").locator("..").getByRole("link", { name: "Sådan regner vi" }).click();
  await expect(page).toHaveURL(new RegExp(`/metode\\?selskab=${other.slug}$`));
  const closing = page.getByTestId("back-to-price");
  await expect(closing).toHaveText(`Se hele prisen time for time hos ${other.name}`);
  // An in-page contents link replaces the hash, never the company.
  await page.getByRole("navigation", { name: "På siden" }).getByRole("link", { name: "Krydstjek" }).click();
  await expect(closing).toHaveAttribute("href", `/#selskab=${other.slug}`);
  // The logo goes home on the same company and season.
  await expect(header.getByRole("link", { name: "Tarifspænd, forside" })).toHaveAttribute("href", `/#selskab=${other.slug}&saeson=sommer`);

  await closing.click();
  await expect(page.getByRole("combobox", { name: "Dit netselskab" })).toHaveValue(other.name);
  await expect(page.getByTestId("preset-note")).toHaveCount(0);

  // The header's ranking link opens on the company's row, with its way back.
  await header.getByRole("link", { name: "Netselskaber" }).click();
  await expect(page).toHaveURL(new RegExp(`/netselskaber#${other.slug}$`));
  await expect(page.locator(`tr#${other.slug}`).getByTestId("row-back")).toBeInViewport();
});

test("a method page link from outside names the company; the preset is never carried", async ({ page }) => {
  const other = companies.find((c) => c.number !== defaultCompany.number)!;
  await page.goto(`/metode?selskab=${other.slug}`);
  await expect(page.getByTestId("back-to-price")).toHaveText(`Se hele prisen time for time hos ${other.name}`);
  await expect(page.getByRole("banner").getByRole("link", { name: "Netselskaber" })).toHaveAttribute("href", `/netselskaber#${other.slug}`);

  await page.goto("/");
  await expect(page.getByTestId("preset-note")).toBeVisible();
  await expect(page.getByRole("banner").getByRole("link", { name: "Netselskaber" })).toHaveAttribute("href", "/netselskaber");
  await page.getByRole("banner").getByRole("link", { name: "Metode" }).click();
  await expect(page).toHaveURL(/\/metode$/);
  await expect(page.getByTestId("back-to-price")).toHaveText("Se hele prisen time for time hos dit netselskab");
  await expect(page.getByTestId("back-to-price")).toHaveAttribute("href", "/");
});

test("a company page landed on from a search keeps its company on the site's own links", async ({ page }) => {
  const other = companies.find((c) => c.number !== defaultCompany.number)!;
  await page.goto(`/netselskab/${other.slug}`);
  const header = page.getByRole("banner");
  await expect(header.getByRole("link", { name: "Tarifspænd, forside" })).toHaveAttribute("href", `/#selskab=${other.slug}`);
  await expect(header.getByRole("link", { name: "Netselskaber" })).toHaveAttribute("href", `/netselskaber#${other.slug}`);
  await expect(page.getByRole("contentinfo").getByRole("link", { name: "Sådan regner vi" })).toHaveAttribute("href", `/metode?selskab=${other.slug}`);

  await header.getByRole("link", { name: "Tarifspænd, forside" }).click();
  await expect(page.getByRole("combobox", { name: "Dit netselskab" })).toHaveValue(other.name);
  await expect(page.getByTestId("preset-note")).toHaveCount(0);
});

test("a company page never replaces a company chosen on the home page, nor turns the preset into a choice", async ({ page }) => {
  const [a, b] = companies.filter((c) => c.number !== defaultCompany.number);
  // Chosen on home, then another company's page reached through the ranking: the links keep the choice.
  await page.goto(`/#selskab=${a.slug}`);
  await page.getByRole("banner").getByRole("link", { name: "Netselskaber" }).click();
  await expect(page).toHaveURL(new RegExp(`/netselskaber#${a.slug}$`));
  await page.locator(`tr#${b.slug}`).getByRole("link", { name: b.name, exact: true }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(b.name);
  await expect(page.getByRole("banner").getByRole("link", { name: "Tarifspænd, forside" })).toHaveAttribute("href", `/#selskab=${a.slug}`);

  // The preset's own page, opened from the preset panel, leaves the links plain.
  await page.goto("/");
  await expect(page.getByTestId("preset-note")).toBeVisible();
  await page.getByRole("link", { name: `Alle perioder for ${defaultCompany.name}` }).filter({ visible: true }).first().click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(defaultCompany.name);
  await expect(page.getByRole("banner").getByRole("link", { name: "Tarifspænd, forside" })).toHaveAttribute("href", "/");
  await expect(page.getByRole("banner").getByRole("link", { name: "Metode" })).toHaveAttribute("href", "/metode");
});
