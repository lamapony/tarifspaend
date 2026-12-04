// First visit: the preset company is named as a preset until the visitor (or their link) picks one.
import { expect, linkApplied, test } from "./fixtures";
import { addDays, hourlyPrices } from "../../src/lib/tariff-core.mjs";
import { asOf, companies, current, dateDa, defaultCompany, hasBothSeasons, isZero, kommuner, rowsOf } from "./live-data";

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

// A hyphenated kommune name typed as written, and a town in its postal form, found nothing and offered only the
// generic helper with an empty kommune select (5 of 98 names, November 2026 data).
test("a hyphenated kommune name or a postal town opens the helper on its kommune", async ({ page }) => {
  const hyphen = kommuner.find((k) => k.name.includes("-"));
  const city = kommuner.find((k) => k.name === "Aarhus") ?? kommuner.find((k) => k.name === "København");
  test.skip(!hyphen || !city, "no hyphenated kommune or no Aarhus/København in this snapshot");
  await page.goto("/");
  const box = page.getByRole("combobox", { name: "Dit netselskab" });
  for (const [typed, k] of [
    [hyphen!.name, hyphen!],
    [`${city!.name} C`, city!],
  ] as const) {
    await box.click();
    await box.fill(typed);
    await expect(page.getByTestId("no-match")).toHaveCount(0);
    await page.getByRole("listbox").getByRole("option", { name: `Netselskaber i ${k.name}` }).click();
    await expect(page.getByLabel("Kommune").locator("option:checked")).toHaveText(k.name);
    await expect(page.getByTestId("kommune-result")).toBeVisible();
  }
  await expect(box).toHaveValue(defaultCompany.name);
});

// A new mover knows the address, not the company, and types it whole: "Vestergade 12, 8000 Aarhus C" found nothing and
// was told the grid company is not the supplier, though "Aarhus C" alone opened the helper on Aarhus (November 2026).
test("a typed address opens the helper on the kommune of its postal town, and an unknown postal town says so", async ({ page }) => {
  const city = kommuner.find((k) => k.name === "Aarhus");
  test.skip(!city, "no Aarhus in this snapshot");
  await page.goto("/");
  const box = page.getByRole("combobox", { name: "Dit netselskab" });
  await box.click();
  await box.fill("Vestergade 12, 8000 Aarhus C");
  await expect(page.getByTestId("no-match")).toHaveCount(0);
  await page.getByRole("listbox").getByRole("option", { name: "Netselskaber i Aarhus" }).click();
  await expect(page.getByLabel("Kommune").locator("option:checked")).toHaveText("Aarhus");
  await expect(page.getByTestId("kommune-result")).toBeVisible();
  await expect(box).toHaveValue(defaultCompany.name);
  // A postal town that is not a kommune name (Hellerup lies in Gentofte) is named as such, not as the supplier's name.
  await box.click();
  await box.fill("Strandvejen 100, 2900 Hellerup");
  const status = page.getByRole("status").filter({ hasText: "Intet netselskab" });
  await expect(status).toContainText("Postbyen «Hellerup» er ikke navnet på en kommune.");
  await expect(status).not.toContainText("du køber strøm af");
  await expect(page.getByRole("listbox").getByRole("option", { name: "Find dit netselskab ud fra kommune eller adresse" })).toBeVisible();
});

test("a DK-prefixed address offers its kommune and keeps the company choice explicit", async ({ page }) => {
  await page.goto("/");
  const box = page.getByRole("combobox", { name: "Dit netselskab" });
  await box.click();
  await box.fill("Vestergade 12, DK-8000 Aarhus C");
  await expect(page.getByTestId("no-match")).toHaveCount(0);
  await page.getByRole("listbox").getByRole("option", { name: "Netselskaber i Aarhus" }).click();
  await expect(page.getByLabel("Kommune").locator("option:checked")).toHaveText("Aarhus");
  await expect(page.getByTestId("kommune-result")).toBeVisible();
  await expect(box).toHaveValue(defaultCompany.name);

  await box.click();
  await box.fill("DK-8000");
  await expect(page.getByRole("option", { name: "Find dit netselskab ud fra kommune eller adresse" })).toBeVisible();
  await expect(page.getByRole("option", { name: "Netselskaber i Aarhus" })).toHaveCount(0);
});

// "Kbh" is how København is often written, in the town and in the postal line ("2200 Kbh N"). It found nothing and was told
// the grid company is not the supplier, though København has the most meters of any kommune (November 2026).
test('"Kbh" and an address with it open the helper on København and choose nothing', async ({ page }) => {
  test.skip(!kommuner.some((k) => k.name === "København"), "no København in this snapshot");
  await page.goto("/");
  const box = page.getByRole("combobox", { name: "Dit netselskab" });
  for (const typed of ["Kbh", "Nørrebrogade 1, 2200 Kbh N"]) {
    await box.click();
    await box.fill(typed);
    await expect(page.getByTestId("no-match")).toHaveCount(0);
    await expect(page.getByRole("listbox").getByRole("option")).toHaveText(["Netselskaber i KøbenhavnKommune"]);
    await box.press("Escape");
  }
  await box.click();
  await box.fill("Kbh. K");
  await box.press("Enter");
  await expect(page.getByLabel("Kommune").locator("option:checked")).toHaveText("København");
  await expect(page.getByTestId("kommune-result")).toBeVisible();
  await expect(box).toHaveValue(defaultCompany.name);
});

// Official Danish kommune names include the word "kommune" or "regionskommune" ("Københavns Kommune", "Aarhus kommune",
// "Bornholms Regionskommune"). All 98 matched nothing in the box and were told the grid company is not the supplier.
test('a kommune name written with "kommune" or "regionskommune" opens the helper on that kommune and chooses nothing', async ({ page }) => {
  const cph = kommuner.find((k) => k.name === "København");
  const bornholm = kommuner.find((k) => k.name === "Bornholm");
  const aarhus = kommuner.find((k) => k.name === "Aarhus");
  test.skip(!cph || !bornholm || !aarhus, "missing København, Bornholm or Aarhus in this snapshot");
  await page.goto("/");
  const box = page.getByRole("combobox", { name: "Dit netselskab" });
  for (const [typed, name] of [
    ["Aarhus kommune", aarhus!.name],
    ["Bornholms Regionskommune", bornholm!.name],
  ] as const) {
    await box.click();
    await box.fill(typed);
    await expect(page.getByTestId("no-match")).toHaveCount(0);
    await expect(page.getByRole("listbox").getByRole("option")).toHaveText([`Netselskaber i ${name}Kommune`]);
    await box.press("Escape");
  }
  await box.click();
  await box.fill("Københavns Kommune");
  await box.press("Enter");
  await expect(page.getByLabel("Kommune")).toBeFocused();
  await expect(page.getByLabel("Kommune").locator("option:checked")).toHaveText("København");
  await expect(page.getByTestId("kommune-result")).toBeVisible();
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

// The link preview cannot name the company (the hash never reaches a server, so every home link gets the home card), so
// a friend's chat showed a bare address. The share sheet now sends the two answer figures as the message, only with a
// named company; the preset is never described as the sender's.
test("Del linket sends the two answer figures with a named company, and no message on the preset", async ({ page }) => {
  const other = companies.find((c) => c.number !== defaultCompany.number && !isZero(c.number))!;
  const stub = () => {
    (window as unknown as { shared: ShareData[] }).shared = [];
    Object.defineProperty(Navigator.prototype, "share", {
      configurable: true,
      value: async (d: ShareData) => void (window as unknown as { shared: ShareData[] }).shared.push(d),
    });
  };
  const sent = () => page.evaluate(() => (window as unknown as { shared: ShareData[] }).shared);
  await page.goto(`/#selskab=${other.slug}`);
  await linkApplied(page);
  await page.evaluate(stub);
  const figures = (await page.getByTestId("answer-figures").locator("dd").allInnerTexts()).map((t) => t.replace(/\s*kr\.\/kWh$/u, ""));
  await page.getByTestId("share").getByRole("button", { name: "Del linket" }).click();
  expect(await sent()).toEqual([
    {
      title: `${other.name}: nettarif time for time`,
      text: `Hos ${other.name} koster en kWh ${figures[0]} kr. kl. 18–19 og ${figures[1]} kr. kl. 02–03, hele prisen inkl. moms.`,
      url: new URL(`/#selskab=${other.slug}`, page.url()).href,
    },
  ]);

  // The preset: the title asks the question, and no message names the preset's prices.
  await page.goto("/");
  await page.reload();
  await page.evaluate(stub);
  await page.getByTestId("share").getByRole("button", { name: "Del linket" }).click();
  expect(await sent()).toEqual([{ title: "Hvad koster en kWh hos dit netselskab?", url: new URL("/", page.url()).href }]);

  // A row published as 0 in every hour: its figures lack the nettarif, so they are not sent as "hele prisen".
  const zero = companies.find((c) => isZero(c.number));
  if (!zero) return;
  await page.goto(`/#selskab=${zero.slug}`);
  await page.reload();
  await page.evaluate(stub);
  await page.getByTestId("share").getByRole("button", { name: "Del linket" }).click();
  expect(await sent()).toEqual([{ title: `${zero.name}: nettarif time for time`, url: new URL(`/#selskab=${zero.slug}`, page.url()).href }]);
});

// A first visit that never chose a company shared "#selskab=<preset>": the friend's page took the preset for a choice,
// dropped the "Forvalgt" note, and showed another company's prices as the friend's own. The preset is never handed over.
test("Del linket from the preset names no company, and the friend still sees the preset note", async ({ page, context }) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.goto("/");
  await page.evaluate(() => {
    delete (Navigator.prototype as { share?: unknown }).share;
  });
  const row = page.getByTestId("share");
  await expect(row).toContainText("Send siden til en anden.");
  await expect(row).toContainText("Du har ikke valgt et netselskab, så linket åbner forsiden, og modtageren vælger selv sit netselskab.");
  await expect(row).not.toContainText(defaultCompany.name);
  await expect(row).not.toContainText("del-knap");
  await row.getByRole("button", { name: "Del linket" }).click();
  await expect(row.getByRole("status")).toHaveText("Linket er kopieret.");
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(new URL("/", page.url()).href);

  // A typed calculation goes along without a company; the friend sees it on the preset, called a preset, and opens on it.
  await page.locator("#kwh").fill("40");
  await page.locator("#perweek").fill("5");
  await expect(row).toContainText(
    "Du har ikke valgt et netselskab, så linket åbner siden med din beregning (Elbil, 40 kWh, 5 gange om ugen), og modtageren vælger selv sit netselskab.",
  );
  const saving = await page.getByTestId("move-saving").innerText();
  await row.getByRole("button", { name: "Del linket" }).click();
  const link = await page.evaluate(() => navigator.clipboard.readText());
  expect(link).toBe(new URL("/#flyt=elbil&kwh=40&gange=5", page.url()).href);
  const friend = await context.newPage();
  await friend.goto(link);
  await expect(friend.getByTestId("preset-note")).toContainText(/^Forvalgt/);
  await expect(friend.getByRole("combobox", { name: "Dit netselskab" })).toHaveValue(defaultCompany.name);
  await expect(friend.locator("#kwh")).toHaveValue("40");
  await expect(friend.getByTestId("move-saving")).toHaveText(saving);
  await expect(friend.locator("#flyt")).toBeFocused();
  await friend.close();

  // Once the visitor picks a company, the link names it, as before.
  const other = companies.find((c) => c.number !== defaultCompany.number)!;
  const box = page.getByRole("combobox", { name: "Dit netselskab" });
  await box.click();
  await box.fill(other.name);
  await page.getByRole("option", { name: other.name, exact: false }).first().click();
  await expect(row).toContainText(`Send prisen for ${other.name} til en anden.`);
  await row.getByRole("button", { name: "Del linket" }).click();
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(
    new URL(`/#selskab=${other.slug}&flyt=elbil&kwh=40&gange=5`, page.url()).href,
  );
});

test("Del linket under an unknown-link notice names no company either", async ({ page, context }) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.goto("/#selskab=findes-ikke");
  await page.evaluate(() => {
    delete (Navigator.prototype as { share?: unknown }).share;
  });
  const row = page.getByTestId("share");
  await expect(row).toContainText("Send siden til en anden.");
  await row.getByRole("button", { name: "Del linket" }).click();
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(new URL("/", page.url()).href);
});

// A visitor who typed their own car into "Flyt forbruget" and shared the link sent the preset's saving: the friend saw
// 18 kWh 3 times a week, not the numbers the sender saw. The link now carries the inputs once they are not the preset's.
test("Del linket hands over the calculation the visitor typed", async ({ page, context }) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  const other = companies.find((c) => c.number !== defaultCompany.number)!;
  await page.goto(`/#selskab=${other.slug}`);
  await page.evaluate(() => {
    delete (Navigator.prototype as { share?: unknown }).share;
  });
  const row = page.getByTestId("share");
  await page.locator("#kwh").fill("40");
  await page.locator("#perweek").fill("5");
  await expect(row).toContainText(`Linket åbner siden med ${other.name} og din beregning (Elbil, 40 kWh, 5 gange om ugen).`);
  const saving = await page.getByTestId("move-saving").innerText();
  const year = await page.getByTestId("year").innerText();
  await row.getByRole("button", { name: "Del linket" }).click();
  const link = await page.evaluate(() => navigator.clipboard.readText());
  expect(link).toBe(new URL(`/#selskab=${other.slug}&flyt=elbil&kwh=40&gange=5`, page.url()).href);

  // The friend sees the same calculation, figures included.
  const friend = await context.newPage();
  await friend.goto(link);
  await expect(friend.locator("#kwh")).toHaveValue("40");
  await expect(friend.locator("#perweek")).toHaveValue("5");
  await expect(friend.getByTestId("move-saving")).toHaveText(saving);
  await expect(friend.getByTestId("year")).toHaveText(year);
  await expect(friend.getByRole("radio", { name: "Elbil" })).toBeChecked();
  await friend.close();

  // A field the calculator rejects is never handed over: the link is the plain company link.
  await page.locator("#perweek").fill("8");
  await expect(row).toContainText(`Linket åbner siden med ${other.name}. `);
  await row.getByRole("button", { name: "Del linket" }).click();
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(new URL(`/#selskab=${other.slug}`, page.url()).href);

  // Another preset with its own numbers: only the preset goes in the link.
  await page.getByText("Varmepumpe", { exact: true }).click();
  await expect(row).toContainText("og din beregning (Varmepumpe, 7 gange om ugen).");
  await row.getByRole("button", { name: "Del linket" }).click();
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(new URL(`/#selskab=${other.slug}&flyt=varmepumpe`, page.url()).href);
});

test("a shared calculation with a number the calculator rejects shows the preset's number, not an error", async ({ page }) => {
  const other = companies.find((c) => c.number !== defaultCompany.number)!;
  await page.goto(`/#selskab=${other.slug}&flyt=elbil&kwh=9999&gange=14`);
  await expect(page.locator("#result")).toHaveText(other.name);
  await expect(page.locator("#kwh")).toHaveValue("18");
  await expect(page.locator("#perweek")).toHaveValue("3");
  await expect(page.locator("#kwh-error, #perweek-error")).toHaveCount(0);
  // A link (or Back) without a known preset keeps what the visitor typed.
  await page.locator("#perweek").fill("4");
  await page.goto(`/#selskab=${defaultCompany.slug}&flyt=sauna&gange=2`);
  await expect(page.locator("#result")).toHaveText(defaultCompany.name);
  await expect(page.locator("#perweek")).toHaveValue("4");
});

// A shared calculation was sent for its saving, but the friend landed at the top: on a phone the saving ended 1.94
// screens down (1.42 at 768, 1.05 at 1440). The link now opens on the calculator, which names the company.
test("a shared calculation opens on its saving, and a plain link still opens at the top", async ({ page, context }) => {
  const other = companies.find((c) => c.number !== defaultCompany.number)!;
  await page.goto(`/#selskab=${other.slug}&flyt=elbil&kwh=40&gange=5`);
  await expect(page.locator("#kwh")).toHaveValue("40");
  await expect(page.getByTestId("move-saving")).toBeInViewport({ ratio: 1 });
  await expect(page.locator("#flyt")).toBeFocused();
  await expect(page.getByTestId("move")).toContainText(`hos ${other.name} ovenfor`);
  // Back to that entry after another choice does not jump: the reveal is for the opened link only.
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.goto(`/#selskab=${defaultCompany.slug}`);
  await page.goBack();
  await expect(page.locator("#kwh")).toHaveValue("40");
  expect(await page.evaluate(() => window.scrollY)).toBe(0);

  // A plain company link opens at the top, on the answer.
  const plain = await context.newPage();
  await plain.goto(`/#selskab=${other.slug}`);
  await expect(plain.locator("#result")).toHaveText(other.name);
  await expect(plain.getByRole("combobox", { name: "Dit netselskab" })).toBeInViewport();
  expect(await plain.evaluate(() => window.scrollY)).toBe(0);
  await plain.close();

  // A calculation under an unknown company name stays at the top, where the "Mente du" notice is.
  const bad = await context.newPage();
  await bad.goto(`/#selskab=${other.slug}x&flyt=elbil&kwh=40`);
  await expect(bad.getByTestId("move-saving")).not.toBeInViewport();
  expect(await bad.evaluate(() => window.scrollY)).toBe(0);
  await bad.close();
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

test("the preset stays a preset after a trip to the ranking", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByTestId("preset-note")).toBeVisible();
  const compare = page.getByRole("link", { name: "Sammenlign med de andre" });
  await expect(compare).toHaveAttribute("href", "/netselskaber");
  await compare.click();
  await expect(page).toHaveURL(/\/netselskaber$/);
  // No row is marked as the visitor's, and nothing on the page carries the preset.
  await expect(page.getByTestId("row-back").filter({ visible: true })).toHaveCount(0);
  await expect(page.getByRole("banner").getByRole("link", { name: "Netselskaber" })).toHaveAttribute("href", "/netselskaber");
  const closing = page.getByTestId("back-to-price");
  await expect(closing).toHaveText("Se hele prisen time for time hos dit netselskab");
  await expect(closing).toHaveAttribute("href", "/");

  await closing.click();
  await expect(page).toHaveURL(/\/$/);
  await expect(page.getByRole("combobox", { name: "Dit netselskab" })).toHaveValue(defaultCompany.name);
  await expect(page.getByTestId("preset-note")).toBeVisible();

  // Once the visitor picks a company, the same link opens the ranking on its row.
  const other = companies.find((c) => c.number !== defaultCompany.number)!;
  const box = page.getByRole("combobox", { name: "Dit netselskab" });
  await box.click();
  await box.fill(other.name.slice(0, 5));
  await page.getByRole("option", { name: other.name, exact: false }).first().click();
  await expect(page.getByRole("link", { name: "Sammenlign med de andre" })).toHaveAttribute("href", `/netselskaber#${other.slug}`);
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

test("the method page's worked example is worked for the visitor's company, so its total is the figure they saw", async ({ page }) => {
  const other = companies.find((c) => c.number !== defaultCompany.number && current(c.number))!;
  const peak = () => page.getByTestId("answer-figures").locator("dd").first();
  // Under a loaded runner the figure can still be empty when read; wait for a printed price before reading it.
  const figureOf = async () => {
    await expect(peak()).toHaveText(/\d/);
    return (await peak().innerText()).replace(/\s+/g, " ");
  };

  // Without a company: the preset, the same figure the home page shows before a choice.
  await page.goto("/");
  const presetFigure = await figureOf();
  await page.goto("/metode");
  await expect(page.getByTestId("worked-example")).toContainText(`Eksempel: ${defaultCompany.name} kl.`);
  await expect(page.getByTestId("worked-total")).toHaveText(presetFigure);

  // With a company chosen on the home page: "Sådan regner vi" opens an example for that company.
  await page.goto(`/#selskab=${other.slug}`);
  // The hash is read after hydration: wait until the panel is the chosen company's, not the preset's.
  await expect(page.getByTestId("share")).toContainText(`Send prisen for ${other.name} til en anden.`);
  const figure = await figureOf();
  await page.getByTestId("move").locator("..").getByRole("link", { name: "Sådan regner vi" }).click();
  await expect(page).toHaveURL(new RegExp(`/metode\\?selskab=${other.slug}$`));
  const example = page.getByTestId("worked-example");
  await expect(example).toContainText(`Eksempel: ${other.name} kl.`);
  await expect(page.getByTestId("worked-total")).toHaveText(figure);
  await expect(example.getByRole("link", { name: "Se samme time på forsiden" })).toHaveAttribute("href", `/#selskab=${other.slug}`);
  // An in-page contents link keeps it.
  await page.getByRole("navigation", { name: "På siden" }).getByRole("link", { name: "Krydstjek" }).click();
  await expect(example).toContainText(`Eksempel: ${other.name} kl.`);

  // A link from outside names the company too; an unknown one falls back to the preset.
  await page.goto(`/metode?selskab=${other.slug}`);
  await expect(example).toContainText(`Eksempel: ${other.name} kl.`);
  await page.goto("/metode?selskab=findes-ikke");
  await expect(example).toContainText(`Eksempel: ${defaultCompany.name} kl.`);
});

test("a charge that fills the whole day asks for one charge instead of showing a saving", async ({ page }) => {
  await page.goto("/");
  await page.getByText("Elbil", { exact: true }).click();
  const kwh = page.getByLabel("kWh pr. gang");
  const before = await kwh.evaluate((e) => e.getBoundingClientRect().top + window.scrollY);
  // 253 kWh is 23 hours on the 11 kW charger: one hour is left out, so a start can still be chosen.
  await kwh.fill("253");
  await expect(kwh).toHaveAttribute("aria-invalid", "false");
  // (Skipping kl. 17 makes the kl. 18 start itself the cheapest one; the cost line then says so.)
  await expect(page.getByTestId("move-costs")).toContainText(/Billigste start|er allerede døgnets billigste start/);
  // A month's charging typed as one charge needs 28 hours: no start is cheaper, so no per-run or period figure.
  await kwh.fill("300");
  await expect(kwh).toHaveAttribute("aria-invalid", "true");
  await expect(kwh).toHaveAccessibleDescription(/fylder 300 kWh hele døgnet.*højst 253 kWh/);
  await expect(page.getByTestId("move-saving")).toHaveText("Du sparer – pr. gang");
  await expect(page.getByTestId("year")).toHaveCount(0);
  expect(await kwh.evaluate((e) => e.getBoundingClientRect().top + window.scrollY)).toBe(before);
  await kwh.fill("30");
  await expect(kwh).toHaveAttribute("aria-invalid", "false");
  await expect(page.getByTestId("year")).toBeVisible();
});

test("more than one run a day asks for at most 7 a week instead of multiplying the period saving", async ({ page }) => {
  await page.goto("/");
  await page.getByText("Elbil", { exact: true }).click();
  const week = page.getByLabel("Gange om ugen");
  const before = await week.evaluate((e) => e.getBoundingClientRect().top + window.scrollY);
  // 7 a week is one run a day moved away from kl. 18: still a period figure.
  await week.fill("7");
  await expect(week).toHaveAttribute("aria-invalid", "false");
  await expect(page.getByTestId("year")).toBeVisible();
  const perRun = await page.getByTestId("move-saving").innerText();
  // 999 a week used to read as ca. 874.796 kr.: a day has one 18:00, so it is an input error with the cap named.
  await week.fill("999");
  await expect(week).toHaveAttribute("aria-invalid", "true");
  await expect(week).toHaveAccessibleDescription(/én start kl\. 18 om dagen.*højst 7 gange om ugen.*som én med de samlede kWh/);
  await expect(page.getByTestId("year")).toHaveCount(0);
  // The per-run figure does not depend on how often: it stays.
  await expect(page.getByTestId("move-saving")).toHaveText(perRun);
  expect(await week.evaluate((e) => e.getBoundingClientRect().top + window.scrollY)).toBe(before);
  // A fixed preset has no kWh to add up, so the hint about two charges is left out.
  await page.getByText("Opvask", { exact: true }).click();
  await week.fill("14");
  await expect(week).toHaveAccessibleDescription(/højst 7 gange om ugen\.$/);
  // Above the parser's range the message names the same cap, not "under 1.000".
  await week.fill("1000");
  await expect(week).toHaveAccessibleDescription(/over 0 og højst 7/);
  await week.fill("3,5");
  await expect(week).toHaveAttribute("aria-invalid", "false");
  await expect(page.getByTestId("year")).toBeVisible();
});

test("a company page landed on from a search says where the company has meters, so the visitor can tell it is theirs", async ({ page }) => {
  const kommunerOf = (number: string) => kommuner.filter((k) => k.companies.some((c) => c.number === number)).map((k) => k.name);
  const byCount = companies.map((c) => ({ c, names: kommunerOf(c.number) })).sort((a, b) => b.names.length - a.names.length);
  const many = byCount[0];
  const one = byCount.find((x) => x.names.length === 1)!;
  expect(many.names.length).toBeGreaterThan(3);

  await page.goto(`/netselskab/${many.c.slug}`);
  const block = page.getByTestId("company-kommuner");
  const summary = block.locator("summary");
  await expect(summary).toHaveText(new RegExp(`Har målere i ${many.names.length} kommuner, flest i [^,]+, [^,]+ og [^,]+$`));
  // In the head, above the chart: visible without scrolling on a phone.
  await expect(summary).toBeInViewport();
  await summary.click();
  const items = block.getByRole("listitem");
  await expect(items).toHaveCount(many.names.length);
  for (const name of many.names) await expect(block.getByText(name, { exact: true })).toBeVisible();
  await expect(block.getByRole("link", { name: "Find netselskab ud fra adresse" })).toHaveAttribute("href", /elnet\.dk/);
  await expect(block.getByTestId("source")).toContainText("Kilde:");

  await page.goto(`/netselskab/${one.c.slug}`);
  await expect(page.getByTestId("company-kommuner").locator("summary")).toHaveText(new RegExp(`Har målere i ${one.names[0].replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}$`));
});

// "Is this my company?" on a company page: in a kommune the company shares, the other companies with meters there are
// named with their shares and linked, so a visitor who suspects the address is not this company's can go on to the
// others instead of back to the search (126 of 176 listed kommune rows on 32 of 35 pages, November 2026 data).
test("a shared kommune on a company page names and links the other companies with meters there", async ({ page }) => {
  const k = kommuner[0]; // the kommune with the most companies
  const [first, ...rest] = [...k.companies].sort((a, b) => b.mps - a.mps);
  expect(rest.length).toBeGreaterThan(1);
  const me = companies.find((c) => c.number === rest[0].number)!;
  const nameOf = (n: string) => companies.find((c) => c.number === n)!.name;

  await page.goto(`/netselskab/${me.slug}`);
  const block = page.getByTestId("company-kommuner");
  await block.locator("summary").click();
  const row = block.locator(`[data-kommune="${k.code}"]`);
  const others = row.getByTestId("kommune-others");
  await expect(others).toBeVisible();
  // Most meters first, every other company once, this company not among them.
  const links = others.getByRole("link");
  await expect(links).toHaveText(k.companies.filter((c) => c.number !== me.number).sort((a, b) => b.mps - a.mps).map((c) => nameOf(c.number)));
  await expect(others).toHaveText(/^Også .+ \((under 1|over 99|\d+) %\)$/);
  // A kommune where only this company has meters names no others.
  const sole = kommuner.find((x) => x.companies.length === 1);
  if (sole) {
    const only = companies.find((c) => c.number === sole.companies[0].number)!;
    await page.goto(`/netselskab/${only.slug}`);
    await page.getByTestId("company-kommuner").locator("summary").click();
    await expect(page.locator(`[data-kommune="${sole.code}"]`)).toBeVisible();
    await expect(page.locator(`[data-kommune="${sole.code}"]`).getByTestId("kommune-others")).toHaveCount(0);
    await page.goto(`/netselskab/${me.slug}`);
    await page.getByTestId("company-kommuner").locator("summary").click();
  }

  // The link goes to the other company's page, whose own list names this company back for the same kommune.
  await links.first().click();
  const firstCo = companies.find((c) => c.number === first.number)!;
  await expect(page).toHaveURL(new RegExp(`/netselskab/${firstCo.slug}/?$`));
  await page.getByTestId("company-kommuner").locator("summary").click();
  await expect(page.locator(`[data-kommune="${k.code}"]`).getByTestId("kommune-others").getByRole("link", { name: me.name, exact: true })).toBeVisible();
});

// A visitor from a search lands on a company page; the calculator's only way in was the button after the chart, 2.3
// screens down on a phone.
test("a company page offers the saving calculator in its first screen, and the link opens it for that company", async ({ page }) => {
  const c = companies.find((x) => x.number !== defaultCompany.number && current(x.number))!;
  await page.goto(`/netselskab/${c.slug}`);
  const head = page.getByTestId("head-flyt");
  await expect(head).toHaveText("Beregn, hvad du sparer");
  await expect(head).toBeInViewport();
  // The button after the chart stays, with the same destination.
  await expect(page.getByRole("link", { name: "Beregn besparelsen" })).toHaveAttribute("href", `/#selskab=${c.slug}&vis=flyt`);
  // The answer figures still end in the first screen.
  const box = await page.getByTestId("answer-figures").boundingBox();
  expect(box!.y + box!.height).toBeLessThanOrEqual(page.viewportSize()!.height);

  await head.click();
  await expect(page).toHaveURL(new RegExp(`/#selskab=${c.slug}&vis=flyt$`));
  await expect(page.getByRole("combobox", { name: "Dit netselskab" })).toHaveValue(c.name);
  const flyt = page.locator("#flyt");
  await expect(flyt).toBeFocused();
  await expect(flyt).toBeInViewport();
  await expect(page.getByTestId("move-saving")).toBeVisible();
});

test("a company page with no tariff in force offers no calculator link in its head", async ({ page }) => {
  const none = companies.find((x) => !current(x.number));
  test.skip(!none, "every company has a tariff in force in this snapshot");
  await page.goto(`/netselskab/${none!.slug}`);
  await expect(page.getByTestId("head-flyt")).toHaveCount(0);
});

// A misspelt company ("Radus" for Radius) matched nothing and was told "Netselskabet er ikke det selskab, du køber strøm af",
// while the 404 and a link's "Mente du" already guessed the same near miss.
test("a misspelt company in the box is offered as a guess above the helper, and chosen only by the visitor", async ({ page }) => {
  const c = companies.find((x) => x.slug.split("-")[0].length >= 5 && x.number !== defaultCompany.number)!;
  // One letter dropped from the first word of the name ("Cerus"), so no company matches it as typed.
  const first = c.name.split(" ")[0];
  const typo = first.slice(0, 2) + first.slice(3);
  await page.goto("/");
  const box = page.getByRole("combobox", { name: "Dit netselskab" });
  await box.click();
  await box.fill(typo);
  const status = page.getByRole("status").filter({ hasText: "Intet netselskab" });
  await expect(status).toContainText(`Mente du ${c.name}`);
  await expect(status).not.toContainText("du køber strøm af");
  const noMatch = page.getByTestId("no-match");
  await expect(noMatch).toContainText("Mente du:");
  const list = page.getByRole("listbox");
  const guess = list.getByRole("option", { name: c.name });
  await expect(guess).toBeVisible();
  await expect(list.getByRole("option", { name: "Find dit netselskab ud fra kommune eller adresse" })).toBeVisible();
  // Nothing is chosen until the visitor taps the guess.
  await expect(box).toHaveValue(typo);
  expect(page.url()).not.toContain("#");
  await guess.click();
  await expect(box).toHaveValue(c.name);
  expect(page.url()).toContain(`#selskab=${c.slug}`);
  // A supplier name still gets the supplier sentence and the helper only.
  await box.click();
  await box.fill("Norlys");
  await expect(status).toContainText("du køber strøm af");
  await expect(list.locator("[data-guess]")).toHaveCount(0);
});

// A misspelt town ("Fredriksberg") matched no company and no kommune and was told "Netselskabet er ikke det selskab, du
// køber strøm af", while the same town spelt right opened the kommune helper.
test("a misspelt town in the box offers its kommune above the helper, and opens the helper on it only when tapped", async ({ page }) => {
  const k = kommuner.find((x) => x.name === "Frederiksberg");
  test.skip(!k, "no Frederiksberg in this snapshot");
  await page.goto("/");
  const box = page.getByRole("combobox", { name: "Dit netselskab" });
  await box.click();
  await box.fill("Fredriksberg");
  const status = page.getByRole("status").filter({ hasText: "Intet netselskab" });
  await expect(status).toContainText("Mente du netselskaberne i Frederiksberg?");
  await expect(status).not.toContainText("du køber strøm af");
  await expect(page.getByTestId("no-match")).toContainText("Mente du:");
  const list = page.getByRole("listbox");
  const option = list.getByRole("option", { name: "Netselskaber i Frederiksberg" });
  await expect(option).toBeVisible();
  await expect(list.getByRole("option", { name: "Find dit netselskab ud fra kommune eller adresse" })).toBeVisible();
  // Nothing happens until the visitor taps the guess; Enter on the first option is the same tap.
  await expect(page.getByTestId("kommune-result")).toBeHidden();
  await box.press("Enter");
  await expect(page.getByLabel("Kommune").locator("option:checked")).toHaveText("Frederiksberg");
  await expect(page.getByTestId("kommune-result")).toBeVisible();
  await expect(box).toHaveValue(defaultCompany.name);
});

// A company typed the way people write it: "Elnet" for "El-net" found nothing and was told it was the supplier.
test('"trefor elnet" finds both TREFOR companies instead of the no-match helper', async ({ page }) => {
  const trefor = companies.filter((c) => c.name.startsWith("TREFOR El-net"));
  test.skip(trefor.length === 0, "no TREFOR El-net company in this snapshot");
  await page.goto("/");
  const box = page.getByRole("combobox", { name: "Dit netselskab" });
  await box.click();
  await box.fill("trefor elnet");
  const list = page.getByRole("listbox");
  for (const c of trefor) await expect(list.getByRole("option", { name: c.name })).toBeVisible();
  await expect(page.getByTestId("no-match")).toHaveCount(0);
  await expect(page.getByRole("status").filter({ hasText: "Intet netselskab" })).toHaveCount(0);
  await list.getByRole("option", { name: trefor[0].name }).click();
  await expect(box).toHaveValue(trefor[0].name);
  expect(page.url()).toContain(`#selskab=${trefor[0].slug}`);
});

// Companies whose DataHub name has no "Elnet" or "Netselskab" (N1, Cerius, Dinel, Konstant, Radius netselskab) missed in
// the box: "N1 Elnet" and "N1 Net" (22.8 % of Danish meters) got no guess either and were told N1 is the supplier.
test('"N1 Elnet", "Cerius Elnet" and "Radius netselskab" match directly in the box, while a supplier still gets the helper', async ({ page }) => {
  const n1 = companies.filter((c) => c.name.startsWith("N1 "));
  const cerius = companies.find((c) => c.slug === "cerius");
  test.skip(n1.length === 0 || !cerius, "missing N1 or Cerius in this snapshot");
  await page.goto("/");
  const box = page.getByRole("combobox", { name: "Dit netselskab" });
  const list = page.getByRole("listbox");

  for (const typed of ["N1 Elnet", "N1 Net", "N1 netselskab"]) {
    await box.click();
    await box.fill(typed);
    await expect(page.getByTestId("no-match")).toHaveCount(0);
    for (const c of n1) await expect(list.getByRole("option", { name: c.name })).toBeVisible();
    await box.press("Escape");
  }

  await box.click();
  await box.fill("Radius netselskab");
  await expect(page.getByTestId("no-match")).toHaveCount(0);
  await expect(list.getByRole("option", { name: defaultCompany.name })).toBeVisible();
  await box.press("Escape");

  // Nothing is chosen until the visitor taps an option.
  await box.click();
  await box.fill("Cerius Elnet");
  await expect(page.getByTestId("no-match")).toHaveCount(0);
  await expect(page.getByTestId("preset-note")).toBeVisible();
  expect(page.url()).not.toContain("#");
  await list.getByRole("option", { name: cerius!.name }).click();
  await expect(box).toHaveValue(cerius!.name);
  expect(page.url()).toContain(`#selskab=${cerius!.slug}`);

  // A supplier with "Elnet" still matches nothing and offers the helper with the supplier sentence.
  await box.click();
  await box.fill("Norlys Elnet");
  await expect(page.getByTestId("no-match")).toBeVisible();
  await expect(page.getByRole("status").filter({ hasText: "Intet netselskab" })).toContainText("du køber strøm af");
});

// A direct visitor (header, search) had to scroll up to four phone screens to find their row among the companies.
test("the ranking's company select jumps to the visitor's row, marks it, and names the rank for screen readers", async ({ page }) => {
  await page.goto("/netselskaber");
  const select = page.getByLabel("Find dit netselskab i listen");
  // Above the list, in the first phone screen.
  await expect(select).toBeInViewport();
  await expect(select).toHaveValue("");
  // Alphabetical, every company once (ranked or not).
  const labels = (await select.locator("option").allTextContents()).slice(1);
  expect(labels).toEqual(companies.map((c) => c.name).sort((a, b) => a.localeCompare(b, "da")));

  // The last ranked row: the deepest one a visitor would scroll to.
  const rows = page.getByTestId("leaderboard").locator("tbody tr");
  const deepId = (await rows.evaluateAll((trs) => trs.filter((t) => t.querySelector("[data-spread]")).map((t) => t.id))).at(-1)!;
  const deep = companies.find((c) => c.slug === deepId)!;
  const row = page.locator(`tr[id="${deep.slug}"]`);
  await expect(row).not.toBeInViewport();
  await select.selectOption(deep.slug);
  expect(page.url()).toContain(`/netselskaber#${deep.slug}`);
  await expect(row).toBeInViewport();
  await expect(row.getByTestId("row-back")).toBeVisible();
  await expect(row.getByTestId("row-back")).toHaveAttribute("href", `/#selskab=${deep.slug}`);
  const rank = (await row.locator("td").first().textContent())!.trim();
  await expect(page.getByRole("status").filter({ hasText: deep.name })).toHaveText(new RegExp(`er nr\\. ${rank} af \\d+, [\\d,]+ kr\\./kWh kl\\. 18–19`));
  // The closing link now names the company too.
  await expect(page.getByTestId("back-to-price")).toContainText(deep.name);

  // Opened on a row ("Sammenlign med de andre"), the select already shows that company.
  await page.goto(`/netselskaber#${defaultCompany.slug}`);
  await expect(page.getByLabel("Find dit netselskab i listen")).toHaveValue(defaultCompany.slug);
});

// The calculator always moved the load away from kl. 18. A visitor who plugs in at 21 saves about a third of that figure
// (median over the companies, Elbil preset), so the kl. 18 saving overstated what moving would earn them.
test("Flyt forbruget starts from the hour the visitor names, and Del linket hands it over", async ({ page, context }) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  const other = companies.find((c) => c.number !== defaultCompany.number)!;
  await page.goto(`/#selskab=${other.slug}`);
  await linkApplied(page);
  await page.evaluate(() => {
    delete (Navigator.prototype as { share?: unknown }).share;
  });
  const start = page.getByLabel("Du starter normalt");
  const saving = page.getByTestId("move-saving");
  const amount = async () => Number((await saving.innerText()).replace(/[^\d,]/g, "").replace(",", "."));
  await expect(start).toHaveValue("18");
  await expect(page.locator("#flyt")).toHaveText("Flyt forbruget væk fra kl. 18");
  const at18 = await amount();

  await start.selectOption("21");
  await expect(page.locator("#flyt")).toHaveText("Flyt forbruget væk fra kl. 21");
  await expect(page.getByTestId("move-costs")).toContainText("Kl. 21–23:");
  await expect(page.getByTestId("move-assumptions")).toContainText("Du regner med 18 kWh 3 gange om ugen med start kl. 21.");
  const at21 = await amount();
  expect(at21).toBeGreaterThan(0);
  expect(at21).toBeLessThan(at18);

  // The hour survives a change of preset, and goes in the shared link; the friend sees the same figure.
  await page.getByText("Opvask", { exact: true }).click();
  await expect(start).toHaveValue("21");
  const row = page.getByTestId("share");
  await expect(row).toContainText("og din beregning (Opvask, 5 gange om ugen, start kl. 21).");
  const dish = await saving.innerText();
  await row.getByRole("button", { name: "Del linket" }).click();
  const link = await page.evaluate(() => navigator.clipboard.readText());
  expect(link).toBe(new URL(`/#selskab=${other.slug}&flyt=opvask&fra=21`, page.url()).href);
  const friend = await context.newPage();
  await friend.goto(link);
  await expect(friend.getByLabel("Du starter normalt")).toHaveValue("21");
  await expect(friend.getByTestId("move-saving")).toHaveText(dish);
  await friend.close();

  // Starting at the cheapest hour already: no other "billigste start" at the same price, a zero saving said plainly.
  await page.getByText("Elbil", { exact: true }).click();
  await start.selectOption("18");
  const cheapest = (await page.getByTestId("move-costs").innerText()).match(/Billigste start, kl\. (\d\d)–/)![1];
  await start.selectOption(String(Number(cheapest)));
  await expect(page.getByTestId("move-already")).toContainText(`Kl. ${cheapest}–`);
  await expect(page.getByTestId("move-already")).toHaveText(/^Kl\. \d\d–\d\d er allerede døgnets billigste start:\s\d+,\d\d\skr\.$/);
  await expect(saving).toHaveText("Du sparer 0,00 kr. pr. gang");
});

// The season toggle went through the company choice, so one tap on the preset's other season dropped the "Forvalgt" note
// and wrote `#selskab=<preset>`: a reload, "Del linket" and the site's links then named the preset as the visitor's own.
test("the season toggle on the preset chooses a season, not the company", async ({ page, context }) => {
  test.skip(!hasBothSeasons(defaultCompany.number), "the preset has no second season in this snapshot");
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.goto("/");
  await page.evaluate(() => {
    delete (Navigator.prototype as { share?: unknown }).share;
  });
  const group = page.getByRole("radiogroup", { name: "Sæson" });
  const other = group.locator('[aria-checked="false"]');
  const label = (await other.textContent())!;
  await other.click();
  await expect(group.locator('[aria-checked="true"]')).toHaveText(label);
  await expect(page.getByTestId("season-note")).toBeVisible();
  await expect(page.getByTestId("preset-note")).toContainText(/^Forvalgt/);
  await expect(page).toHaveURL(/\/#saeson=(vinter|sommer)$/);
  const season = new URL(page.url()).hash.slice(1);
  // Nothing hands the preset over as a choice: not the share row, not the site's links.
  const row = page.getByTestId("share");
  await expect(row).toContainText("Send siden til en anden.");
  await expect(row).not.toContainText(defaultCompany.name);
  await row.getByRole("button", { name: "Del linket" }).click();
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(new URL(`/#${season}`, page.url()).href);
  await expect(page.getByRole("link", { name: "Sammenlign med de andre" })).toHaveAttribute("href", "/netselskaber");
  await expect(page.getByRole("banner").getByRole("link", { name: "Netselskaber" })).toHaveAttribute("href", "/netselskaber");

  // The arrow keys take the same path; a reload keeps the season and the note.
  await group.locator('[aria-checked="true"]').focus();
  await page.keyboard.press("ArrowRight");
  await expect(page.getByTestId("preset-note")).toBeVisible();
  await expect(page).toHaveURL(/\/#saeson=(vinter|sommer)$/);
  await expect(page).not.toHaveURL(new RegExp(`/#${season}$`));
  await expect(group.locator('[aria-checked="true"]')).toBeFocused();
  await page.keyboard.press("ArrowRight");
  await expect(page).toHaveURL(new RegExp(`/#${season}$`));
  await page.reload();
  await expect(group.locator('[aria-checked="true"]')).toHaveText(label);
  await expect(page.getByTestId("preset-note")).toBeVisible();

  // A real choice keeps the season; Back returns to the preset, still called a preset.
  const pickMe = companies.find((c) => c.number !== defaultCompany.number)!;
  const box = page.getByRole("combobox", { name: "Dit netselskab" });
  await box.click();
  await box.fill(pickMe.name);
  await page.getByRole("option", { name: pickMe.name, exact: false }).first().click();
  await expect(page).toHaveURL(new RegExp(`#selskab=${pickMe.slug}&${season}$`));
  await expect(page.getByTestId("preset-note")).toHaveCount(0);
  await page.goBack();
  await expect(page).toHaveURL(new RegExp(`/#${season}$`));
  await expect(box).toHaveValue(defaultCompany.name);
  await expect(page.getByTestId("preset-note")).toBeVisible();
});

test("the period saving across more than one tariff lists each tariff's days and saving, and the lines add up to it", async ({ page }) => {
  const whole = (t: string) => Number(t.replace(/[^\d]/g, ""));
  await page.goto("/");
  await page.getByText("Elbil", { exact: true }).click();
  const note = page.getByTestId("year-note");
  await expect(note).toBeVisible();
  const changes = /gælder en anden tarif/.test(await note.innerText());
  test.skip(!changes, "the preset's period saving has one tariff in this snapshot");
  const parts = page.getByTestId("year-parts");
  await expect(parts).toBeVisible();
  await expect(parts.getByRole("list", { name: "Beløbet, tarif for tarif" })).toBeVisible();
  const check = async () => {
    const lines = await parts.getByRole("listitem").allInnerTexts();
    expect(lines.length).toBeGreaterThan(1);
    // Each line names its days and its saving per run.
    for (const l of lines) expect(l).toMatch(/\(\d+\u00a0dage?\)|\d+\u00a0dage mellem/);
    for (const l of lines) expect(l).toMatch(/kr\. pr\. gang, [\d.]+ kr\.$/);
    const totals = await parts.locator('[data-figure="part-total"]').allInnerTexts();
    const year = await page.getByTestId("year").innerText();
    expect(totals.map(whole).reduce((a, b) => a + b, 0)).toBe(whole(year.split("kr.")[0]));
    // The first line is today's tariff: its per-run saving is the big figure above.
    const perRun = (await page.getByTestId("move-saving").innerText()).match(/[\d.]+,\d{2}/)![0];
    expect(lines[0]).toContain(`${perRun} kr. pr. gang`);
    // The note's saving under the next tariff is the second line's.
    const next = await note.locator('[data-figure="next-saving"]').innerText();
    expect(lines[1]).toContain(`${next} pr. gang`);
  };
  await check();
  // Typed numbers redo the lines, still adding up.
  await page.getByLabel("kWh pr. gang").fill("40");
  await page.getByLabel("Gange om ugen").fill("5");
  await check();
});

test("a flat tariff with one saving all period has no per-tariff list", async ({ page }) => {
  const flat = companies.find((c) => {
    // One row in force from asOf for a year or more, the same price every hour: one per-run saving all period.
    const rows = rowsOf(c.number).filter((r) => r.validTo === null || r.validTo > asOf);
    if (rows.length !== 1 || (rows[0].validTo !== null && rows[0].validTo <= `${Number(asOf.slice(0, 4)) + 1}${asOf.slice(4)}`)) return false;
    const h = hourlyPrices(rows[0].prices);
    return h.every((v) => v !== null && v === h[0]);
  });
  test.skip(!flat, "no company with one open flat tariff in this snapshot");
  await page.goto(`/#selskab=${flat!.slug}`);
  await page.getByText("Elbil", { exact: true }).click();
  await expect(page.getByTestId("year")).toBeVisible();
  await expect(page.getByTestId("year-parts")).toHaveCount(0);
});

// T2 ("is night charging worth it, how much per charge?") was answered 2.25 viewports down on a 360 × 740 phone, past
// the readout. A line under the answer states the calculator's opening figure (Elbil, 18 kWh, from kl. 18).
test("the per-run saving sits under the answer within one scroll, equals the calculator's opening figure, and typing never moves it", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 });
  const other = companies.find((c) => c.number !== defaultCompany.number && current(c.number))!;
  await page.goto(`/#selskab=${other.slug}`);
  const line = page.getByTestId("answer-saving");
  const big = page.getByTestId("move-saving");
  const kwh = page.getByLabel("kWh pr. gang");
  const amountOf = (t: string) => t.match(/(\d[\d.]*,\d\d)\skr\./)![1];
  await expect(line).toBeVisible();
  // Within one scroll on the primary phone, and above the calculator.
  expect(await line.evaluate((e) => (e.getBoundingClientRect().bottom + scrollY) / innerHeight)).toBeLessThanOrEqual(2);
  expect(await line.evaluate((e) => e.getBoundingClientRect().bottom + scrollY)).toBeLessThan(await big.evaluate((e) => e.getBoundingClientRect().top + scrollY));
  // The same figure, start and cheapest hour as the calculator opens with.
  const cheapest = (await page.getByTestId("move-costs").innerText()).match(/Billigste start, kl\. (\d\d)–/)![1];
  await expect(line).toContainText(`Elbil (18 kWh) startet kl. ${cheapest} i stedet for kl. 18: du sparer`);
  const opening = await line.innerText();
  expect(amountOf(opening)).toBe(amountOf(await big.innerText()));
  // Typing below (another charge, a rejected number, another hour or preset) leaves the line and the box where they are.
  const top = () => kwh.evaluate((e) => e.getBoundingClientRect().top + scrollY);
  const at = await top();
  for (const v of ["40", "0", "1000", "18"]) {
    await kwh.fill(v);
    expect(await top()).toBe(at);
    await expect(line).toHaveText(opening);
  }
  await page.getByLabel("Du starter normalt").selectOption("21");
  await page.getByText("Opvask", { exact: true }).click();
  await expect(line).toHaveText(opening);
  // "Regn med dine egne tal" brings the calculator into view with focus on its heading, and leaves the address alone.
  const before = page.url();
  await line.getByRole("link", { name: "Regn med dine egne tal" }).click();
  await expect(page.locator("#flyt")).toBeFocused();
  await expect(page.locator("#flyt")).toBeInViewport();
  expect(page.url()).toBe(before);
});

test("the kommune helper prices each company kl. 18–19 as the answer shows it once chosen, and says if the choice matters", async ({ page }) => {
  await page.goto("/");
  await page.getByText("Ved du ikke, hvilket netselskab du har?").click();
  // A multi-company kommune where every listed company has at least 1 % of the meters (e.g. Vejle, 5 companies), so
  // the plain all-companies spread applies. Kommuner with <1 % spillover are tested separately below.
  const k =
    kommuner.find((x) => {
      const m = x.companies.filter((c) => c.mps > 0);
      const tot = m.reduce((a, c) => a + c.mps, 0);
      return m.length > 1 && m.every((c) => c.mps / tot >= 0.01);
    }) ?? kommuner[0];
  await page.getByLabel("Kommune").selectOption({ label: k.name });
  const res = page.getByTestId("kommune-result");
  const rows = res.getByTestId("kommune-company");
  await expect(rows).toHaveCount(k.companies.length);
  await expect(res.getByTestId("source")).toContainText("DatahubPricelist");
  await expect(res.getByTestId("source")).toContainText("DayAheadPrices");

  const printed: number[] = [];
  for (let i = 0; i < k.companies.length; i++) {
    const price = rows.nth(i).locator('[data-figure="price"]');
    if ((await price.count()) === 0) continue; // a row published as 0 is not priced
    printed.push(Number((await price.innerText()).replace(/\s*kr\.\/kWh$/, "").replace(",", ".")));
  }
  expect(printed.length).toBeGreaterThan(1);

  // The verdict is the gap between the printed figures.
  const gap = Math.round((Math.max(...printed) - Math.min(...printed)) * 100) / 100;
  const spread = page.getByTestId("kommune-spread");
  if (gap === 0) await expect(spread).toContainText("den samme");
  else await expect(spread.locator('[data-figure="spread"]')).toHaveText(`${gap.toFixed(2).replace(".", ",")} kr./kWh`);

  // The last listed company's printed price is the answer figure kl. 18–19 after "Vælg".
  const last = rows.last();
  const lastPrice = last.locator('[data-figure="price"]');
  if ((await lastPrice.count()) > 0) {
    const shown = (await lastPrice.innerText()).replace(/\s*kr\.\/kWh$/, "");
    await last.getByRole("button", { name: /^Vælg / }).click();
    await expect(page.getByTestId("answer-figures").locator("dd").first()).toContainText(shown);
  }
});

test("a company published as 0 is not priced in the kommune helper, and the helper draws no conclusion over it", async ({ page }) => {
  const k = kommuner.find((x) => x.companies.some((c) => isZero(c.number)) && x.companies.filter((c) => !isZero(c.number)).length >= 2);
  test.skip(!k, "no kommune with a zero-priced company next to two priced ones in the current data");
  await page.goto("/");
  await page.getByText("Ved du ikke, hvilket netselskab du har?").click();
  await page.getByLabel("Kommune").selectOption({ label: k!.name });
  const res = page.getByTestId("kommune-result");
  const zero = companies.find((c) => k!.companies.some((x) => x.number === c.number) && isZero(c.number))!;
  const row = res.getByTestId("kommune-company").filter({ hasText: zero.name });
  await expect(row.locator('[data-figure="price"]')).toHaveCount(0);
  await expect(row).toContainText("står som 0");
  await expect(page.getByTestId("kommune-spread")).not.toContainText("ændrer ikke prisen");
});

// Funnel 2026-11-24 (r): in half the kommuner one company has every meter, and the helper left a list of one with "Vælg"
// under "Den sikre vej er adressesøgningen". It now says which company the visitor has, and still lets them choose it.
test("a kommune where one company has every meter names it as the visitor's company; a shared kommune does not", async ({ page }) => {
  const sole = kommuner.find((k) => k.companies.filter((c) => c.mps > 0).length === 1);
  const shared = kommuner.find((k) => k.companies.filter((c) => c.mps > 0).length > 1)!;
  test.skip(!sole, "no kommune with one company in the current data");
  const company = companies.find((c) => c.number === sole!.companies.find((x) => x.mps > 0)!.number)!;
  await page.goto("/");
  await page.getByText("Ved du ikke, hvilket netselskab du har?").click();
  await page.getByLabel("Kommune").selectOption({ label: sole!.name });
  const line = page.getByTestId("kommune-sole");
  await expect(line).toHaveText(`Kun ${company.name} har forbrugsmålere i ${sole!.name}, så bor du i kommunen, er det dit netselskab.`);
  await expect(page.getByTestId("kommune-result").getByTestId("source")).toContainText("DatahubMeasuringPointStatistics");

  await page.getByLabel("Kommune").selectOption({ label: shared.name });
  await expect(page.getByTestId("kommune-result").getByTestId("kommune-company")).toHaveCount(shared.companies.filter((c) => c.mps > 0).length);
  await expect(line).toHaveCount(0);

  // Still the visitor's tap: nothing is chosen until "Vælg".
  await page.getByLabel("Kommune").selectOption({ label: sole!.name });
  await expect(page.getByTestId("preset-note")).toBeVisible();
  await page.getByRole("button", { name: `Vælg ${company.name}` }).click();
  await expect(page.getByRole("combobox", { name: "Dit netselskab" })).toHaveValue(company.name);
});

// Funnel 2026-11-25 (e): in København Radius has every meter but one (Cerius), yet the helper opened on "ligger mellem ... en
// forskel på" the two prices, as if the visitor's company were a toss-up. A company with over 99 % is named all but surely.
test("a kommune where one company has over 99 % of the meters names it as almost surely the visitor's; a real split does not", async ({ page }) => {
  const share = (k: (typeof kommuner)[number]) => {
    const m = k.companies.filter((c) => c.mps > 0);
    const total = m.reduce((a, c) => a + c.mps, 0);
    const top = m.reduce((a, c) => (c.mps > a.mps ? c : a), m[0]);
    return { n: m.length, top, total, main: m.length > 1 && top.mps / total > 0.99 };
  };
  const main = kommuner.find((k) => share(k).main);
  const split = kommuner.find((k) => share(k).n > 1 && !share(k).main)!;
  test.skip(!main, "no kommune with a 99 % company in the current data");
  const { top, total } = share(main!);
  const company = companies.find((c) => c.number === top.number)!;
  // Typed as a town, the way a new mover gets there.
  await page.goto("/");
  const box = page.getByRole("combobox", { name: "Dit netselskab" });
  await box.fill(main!.name);
  await page.getByRole("option", { name: `Netselskaber i ${main!.name}` }).click();
  const line = page.getByTestId("kommune-main");
  await expect(line).toHaveText(
    `${company.name} har ${top.mps.toLocaleString("da-DK")} af de ${total.toLocaleString("da-DK")} forbrugsmålere i ${main!.name} (over 99 %), så bor du i kommunen, er det næsten sikkert dit netselskab.`,
  );
  await expect(page.getByTestId("kommune-sole")).toHaveCount(0);
  // The line comes before the price gap, which is no longer the bold figure.
  const spread = page.getByTestId("kommune-spread");
  if (await spread.count()) {
    const [a, b] = await Promise.all([line.boundingBox(), spread.boundingBox()]);
    expect(a!.y).toBeLessThan(b!.y);
    await expect(spread.locator('[data-figure="spread"]')).not.toHaveClass(/font-semibold/);
  }
  // Every company is still listed with its price and meters, and nothing is chosen until "Vælg".
  await expect(page.getByTestId("kommune-company")).toHaveCount(share(main!).n);
  await expect(page.getByTestId("preset-note")).toBeVisible();

  await page.getByLabel("Kommune").selectOption({ label: split.name });
  await expect(line).toHaveCount(0);
  await expect(page.getByTestId("kommune-spread").locator('[data-figure="spread"]')).toHaveClass(/font-semibold/);

  await page.getByLabel("Kommune").selectOption({ label: main!.name });
  await page.getByRole("button", { name: `Vælg ${company.name}` }).click();
  await expect(box).toHaveValue(company.name);
});

// Funnel 2026-11-25 (p): in Aarhus (202,632 meters) Konstant 151 (67 %) and Dinel (33 %) hold 202,630 meters and differ
// by 0,01 kr./kWh, yet N1 131's 2 meters drove a bold 0,30 kr./kWh gap (0,80 in summer); in Odense 1 meter turned 0,12
// into 0,36. When 2+ companies with >= 1 % each hold over 99 % and < 1 % rows widen the range, lead with the > 99 %
// group's range and bold gap and keep the full-list range and every row.
test("a kommune where 2+ companies hold over 99 % leads with their price gap instead of a few spillover meters", async ({ page }) => {
  const aarhus = kommuner.find((k) => k.name === "Aarhus");
  const odense = kommuner.find((k) => k.name === "Odense");
  const aalborg = kommuner.find((k) => k.name === "Aalborg");
  test.skip(!aarhus || !odense || !aalborg, "missing Aarhus, Odense or Aalborg in this snapshot");

  await page.goto("/");
  const box = page.getByRole("combobox", { name: "Dit netselskab" });
  await box.fill("Aarhus");
  await page.getByRole("option", { name: "Netselskaber i Aarhus" }).click();

  const res = page.getByTestId("kommune-result");
  const rows = res.getByTestId("kommune-company");
  const aarhusM = aarhus!.companies.filter((c) => c.mps > 0);
  await expect(rows).toHaveCount(aarhusM.length);
  const spread = page.getByTestId("kommune-spread");
  const prices = async (count: number) => {
    const out: { mps: number; price: number }[] = [];
    for (let i = 0; i < count; i++) {
      const row = rows.nth(i);
      const p = row.locator('[data-figure="price"]');
      if ((await p.count()) === 0) continue;
      out.push({
        mps: Number((await row.locator('[data-figure="mps"]').innerText()).replace(/\./g, "")),
        price: Number((await p.innerText()).replace(/\s*kr\.\/kWh$/, "").replace(",", ".")),
      });
    }
    return out;
  };
  const aarhusRows = await prices(aarhusM.length);
  const aarhusTot = aarhusRows.reduce((a, b) => a + b.mps, 0);
  const aarhusMajor = aarhusRows.filter((r) => r.mps / aarhusTot >= 0.01);
  const aarhusMinor = aarhusRows.filter((r) => r.mps / aarhusTot < 0.01);
  const majorGap = Math.round((Math.max(...aarhusMajor.map((r) => r.price)) - Math.min(...aarhusMajor.map((r) => r.price))) * 100) / 100;
  const allLow = Math.min(...aarhusRows.map((r) => r.price));
  const allHigh = Math.max(...aarhusRows.map((r) => r.price));
  const minorSum = aarhusMinor.reduce((a, b) => a + b.mps, 0);

  if (allLow !== Math.min(...aarhusMajor.map((r) => r.price)) || allHigh !== Math.max(...aarhusMajor.map((r) => r.price))) {
    await expect(spread).toContainText(`Hos de ${aarhusMajor.length} selskaber med over 99\u00a0% af målerne i Aarhus`);
    if (majorGap > 0) {
      await expect(spread.locator('[data-figure="spread"]')).toHaveText(`${majorGap.toFixed(2).replace(".", ",")}\u00a0kr./kWh`);
      await expect(spread.locator('[data-figure="spread"]')).toHaveClass(/font-semibold/);
    }
    await expect(spread).toContainText(
      minorSum === 1 ? "Med den sidste måler i listen" : `Med de sidste ${minorSum.toLocaleString("da-DK")} målere i listen`,
    );
    await expect(spread.locator('[data-figure="spread-all"]')).toHaveText(
      `${allLow.toFixed(2).replace(".", ",")}–${allHigh.toFixed(2).replace(".", ",")}\u00a0kr./kWh`,
    );
  }
  // Nothing chosen for the visitor; preset note stays until "Vælg".
  await expect(page.getByTestId("preset-note")).toBeVisible();

  // Odense: 1 minor meter uses singular Danish ("den sidste måler").
  await page.getByLabel("Kommune").selectOption({ label: odense!.name });
  const odenseM = odense!.companies.filter((c) => c.mps > 0);
  await expect(rows).toHaveCount(odenseM.length);
  const odenseRows = await prices(odenseM.length);
  const odenseTot = odenseRows.reduce((a, b) => a + b.mps, 0);
  const odenseMinor = odenseRows.filter((r) => r.mps / odenseTot < 0.01).reduce((a, b) => a + b.mps, 0);
  if (odenseMinor === 1) {
    await expect(spread).toContainText("Med den sidste måler i listen er spændet");
  }

  // Aalborg: minor N1 rows share the same price as N1 131 (inside the >99 % range), so the plain line stays.
  await page.getByLabel("Kommune").selectOption({ label: aalborg!.name });
  await expect(spread).not.toContainText("Med de sidste");
  await expect(spread.locator('[data-figure="spread-all"]')).toHaveCount(0);
  await expect(spread.locator('[data-figure="spread"]')).toHaveClass(/font-semibold/);
});

// Funnel 2026-11-24 (5): the ranking says "Nr. 1 er billigst" and invites "can I switch to nr. 1?". It cannot be done, so the
// page says so in its first screen, with its source, and offers the one thing the reader can change: the calculator.
test("the ranking says the grid company cannot be chosen and opens the preset's calculator as a preset", async ({ page }) => {
  await page.goto("/netselskaber");
  const block = page.getByTestId("grid-fixed");
  await expect(block).toContainText("Du kan ikke selv vælge netselskab: der er kun ét, som ejer kablerne ved din bolig (forbrug.dk).");
  await expect(block.getByRole("link", { name: "forbrug.dk" })).toHaveAttribute("href", "https://forbrug.dk/emner/bolig-og-byggeri/el");
  const calc = page.getByTestId("grid-fixed-flyt");
  await expect(calc).toBeInViewport();
  await expect(calc).toHaveAccessibleName("Beregn, hvad du sparer");
  await expect(calc).toHaveAttribute("href", "/#vis=flyt");
  // Above the list's own controls, which stay in the first screen.
  await expect(page.getByRole("combobox", { name: "Find dit netselskab i listen" })).toBeInViewport();

  await calc.click();
  await expect(page).toHaveURL(/\/#vis=flyt$/);
  await expect(page.getByRole("combobox", { name: "Dit netselskab" })).toHaveValue(defaultCompany.name);
  // The preset is still called a preset: the ranking named no company.
  await expect(page.getByTestId("preset-note")).toBeAttached();
  const flyt = page.locator("#flyt");
  await expect(flyt).toBeFocused();
  await expect(flyt).toBeInViewport();
  await expect(page.getByTestId("move-saving")).toBeVisible();
});

test("the ranking opened on a company's row opens the calculator for that company", async ({ page }) => {
  const other = companies.find((c) => c.number !== defaultCompany.number && current(c.number))!;
  await page.goto(`/netselskaber#${other.slug}`);
  const calc = page.getByTestId("grid-fixed-flyt");
  await expect(calc).toHaveAttribute("href", `/#selskab=${other.slug}&vis=flyt`);
  await expect(calc).toHaveAccessibleName(`Beregn, hvad du sparer hos ${other.name}`);
  await calc.click();
  await expect(page.getByRole("combobox", { name: "Dit netselskab" })).toHaveValue(other.name);
  await expect(page.getByTestId("preset-note")).toHaveCount(0);
  await expect(page.locator("#flyt")).toBeFocused();
});

test("a company page says the grid company cannot be chosen next to its calculator button, not in its head", async ({ page }) => {
  const c = companies.find((x) => current(x.number))!;
  await page.goto(`/netselskab/${c.slug}`);
  const text = page.getByTestId("grid-fixed-text");
  await expect(text).toContainText("Du kan ikke selv vælge netselskab");
  const t = (await text.boundingBox())!;
  const button = (await page.getByRole("link", { name: "Beregn besparelsen" }).boundingBox())!;
  const answer = (await page.getByTestId("answer-figures").boundingBox())!;
  expect(t.y).toBeGreaterThan(answer.y);
  expect(t.y).toBeLessThan(button.y);
});

test("the method page lists the grid-company statement with its source", async ({ page }) => {
  await page.goto("/metode");
  const row = page.getByTestId("constants").locator("li", { hasText: "Netselskabet" });
  await expect(row).toContainText("Du kan ikke selv vælge netselskab");
  await expect(row.getByRole("link", { name: "Kilde for Netselskabet" })).toHaveAttribute("href", "https://forbrug.dk/emner/bolig-og-byggeri/el");
});

// T6: the Tarif note said only when the next tariff starts; how kl. 18–19 moves was left to two tables on another page.
const peakChange = (number: string) => {
  const rows = rowsOf(number);
  const cur = current(number);
  const next = cur ? (rows.find((r) => r.validFrom > cur.validFrom) ?? null) : null;
  const a = cur ? hourlyPrices(cur.prices)[18] : null;
  const b = next ? hourlyPrices(next.prices)[18] : null;
  return { next, a, b };
};
const da = (v: number) => String(v).replace(".", ",");
const changing = companies.find((c) => {
  const { a, b } = peakChange(c.number);
  return a !== null && b !== null && a !== 0 && b !== 0 && a !== b;
});

test("the Tarif note says how the nettarif kl. 18–19 moves at the next tariff, on home and company page", async ({ page }) => {
  test.skip(!changing, "no company whose next tariff moves kl. 18–19 in the current data");
  const c = changing!;
  const { a, b } = peakChange(c.number);
  const said = new RegExp(`Da ${b! > a! ? "stiger" : "falder"} nettariffen kl\\.\\s18–19 fra ${da(a!)} til ${da(b!)}\\skr\\./kWh ekskl\\. moms\\.`);

  await page.goto(`/#selskab=${c.slug}`);
  await expect(page.getByTestId("validity")).toContainText(said);

  await page.goto(`/netselskab/${c.slug}`);
  await expect(page.getByTestId("validity")).toContainText(said);
});

test("the Tarif note draws no rise or fall over a nettarif published as 0", async ({ page }) => {
  const z = companies.find((c) => isZero(c.number) && peakChange(c.number).next);
  test.skip(!z, "no zero-priced company with a later row in the current data");
  await page.goto(`/netselskab/${z!.slug}`);
  await expect(page.getByTestId("validity")).toContainText("Næste offentliggjorte tarif gælder fra");
  await expect(page.getByTestId("validity")).not.toContainText(/stiger|falder|den samme/);
});

// T5 → T2: a searcher on a company page read the two prices but found no saving there; it took a tap to the home page
// and a scroll to "Flyt forbruget". The company page states the home page's line under its answer, with the same figure.
test("a company page states the per-run saving under its answer, the figure the home calculator opens with for that company", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 });
  const other = companies.find((c) => c.number !== defaultCompany.number && current(c.number) && !isZero(c.number))!;
  await page.goto(`/netselskab/${other.slug}`);
  const line = page.getByTestId("answer-saving");
  await expect(line).toBeVisible();
  // Under the two answer figures, within one scroll on the primary phone, and above the chart.
  expect(await line.evaluate((e) => e.getBoundingClientRect().top)).toBeGreaterThan(await page.getByTestId("answer").evaluate((e) => e.getBoundingClientRect().bottom - 1));
  expect(await line.evaluate((e) => (e.getBoundingClientRect().bottom + scrollY) / innerHeight)).toBeLessThanOrEqual(2);
  // The panel's Kilde names the charge the line assumes.
  await expect(page.locator("section[aria-labelledby=nu]").getByTestId("source")).toContainText("FDM");
  const text = await line.innerText();

  // "Regn med dine egne tal" opens the home calculator for this company, and it opens on the same figure.
  await line.getByRole("link", { name: "Regn med dine egne tal" }).click();
  await expect(page).toHaveURL(new RegExp(`/#selskab=${other.slug}&vis=flyt$`));
  await expect(page.getByRole("combobox", { name: "Dit netselskab" })).toHaveValue(other.name);
  await expect(page.locator("#flyt")).toBeInViewport();
  const amountOf = (t: string) => t.match(/(\d[\d.]*,\d\d)\skr\./)![1];
  expect(amountOf(await page.getByTestId("move-saving").innerText())).toBe(amountOf(text));
  await expect(page.getByTestId("answer-saving")).toHaveText(text);
});

// A row published as 0 in every hour has a per-run figure without the nettarif. Adding those days into the period figure
// called a partial saving "om året" (Kimbrer: 3.816 kr., 265 of them at the spot-only figure). They are left out and named.
test("the period saving leaves out days whose nettarif is published as 0 and says so", async ({ page }) => {
  const zero = companies.find((c) => isZero(c.number));
  test.skip(!zero, "no company has a row published as 0 in this snapshot");
  await page.goto(`/#selskab=${zero!.slug}`);
  await expect(page.getByRole("combobox", { name: "Dit netselskab" })).toHaveValue(zero!.name);
  await page.getByText("Elbil", { exact: true }).click();
  const r = current(zero!.number)!;
  const later = rowsOf(zero!.number).some((x) => x.validFrom >= (r.validTo ?? "9999") && hourlyPrices(x.prices).some((v) => v !== 0));
  if (later) {
    // Only the priced days are added up: never "om året" or "de næste", and the zero days are named under the figure.
    await expect(page.getByTestId("year")).toContainText("dage med kendt nettarif mellem");
    await expect(page.getByTestId("year-zero")).toContainText(/tæller heller ikke med: prislisten viser nettariffen som 0 i alle timer/);
    // The zero row's last day (the day before its validTo) closes the named range.
    await expect(page.getByTestId("year-zero")).toContainText(dateDa(addDays(r.validTo!, -1)));
    const parts = page.getByTestId("year-parts");
    if (await parts.count()) {
      // No line for the zero row's per-run figure (the big one above, spot only).
      const perRun = (await page.getByTestId("move-saving").innerText()).match(/[\d.]+,\d{2}/)![0];
      for (const l of await parts.getByRole("listitem").allInnerTexts()) expect(l).not.toContain(`${perRun} kr. pr. gang`);
    }
  } else {
    await expect(page.getByTestId("year")).toHaveCount(0);
    await expect(page.getByTestId("year-zero")).toContainText("lægges ikke sammen over en periode");
  }
});

// Funnel 2026-11-25 (f): the ranking says the grid company follows the home and asks "Find dit netselskab i listen", but a
// reader who does not know which company is theirs had no way from it to find out. Its link opens the home page's kommune
// helper on the preset (still called a preset), focus on the kommune select, and a "Vælg" there names the company.
test("the ranking's kommune link opens the kommune helper on the preset, and Vælg chooses from it", async ({ page }) => {
  const sole = kommuner.find((k) => k.companies.filter((x) => x.mps > 0).length === 1 && companies.some((c) => c.number === k.companies[0].number));
  test.skip(!sole, "no kommune with one company in this snapshot");
  await page.goto("/netselskaber");
  const link = page.getByTestId("find-row-kommune").getByRole("link", { name: "Find det ud fra kommune eller adresse" });
  await expect(link).toHaveAttribute("href", "/#vis=kommune");
  await link.click();
  await expect(page).toHaveURL(/\/#vis=kommune$/);
  const select = page.getByLabel("Kommune");
  await expect(select).toBeFocused();
  await expect(select).toBeInViewport();
  const box = page.getByRole("combobox", { name: "Dit netselskab" });
  await expect(box).toHaveValue(defaultCompany.name);
  await expect(page.getByTestId("preset-note")).toBeVisible();

  await select.selectOption({ label: sole!.name });
  const c = companies.find((x) => x.number === sole!.companies[0].number)!;
  await expect(page.getByTestId("kommune-sole")).toContainText(c.name);
  await page.getByRole("button", { name: `Vælg ${c.name}` }).click();
  await expect(box).toHaveValue(c.name);
  await expect(page.getByTestId("preset-note")).toHaveCount(0);
  await expect(page).toHaveURL(new RegExp(`#selskab=${c.slug}$`));
});

test("a typed address bar #vis=kommune opens the helper too, and a named company keeps its own view", async ({ page }) => {
  await page.goto("/#vis=kommune");
  await expect(page.getByLabel("Kommune")).toBeFocused();
  await expect(page.getByTestId("preset-note")).toBeVisible();

  const other = companies.find((c) => c.number !== defaultCompany.number)!;
  await page.goto("about:blank"); // a fresh load, not a hash change on the open page
  await page.goto(`/#selskab=${other.slug}&vis=kommune`);
  await expect(page.getByRole("combobox", { name: "Dit netselskab" })).toHaveValue(other.name);
  await expect(page.getByLabel("Kommune")).toBeHidden();
});

// Funnel 2026-11-25 (m): a visitor from a search reads "Har målere i …" on a company page and finds their kommune is not
// in the list, so the company is not theirs; the page's only way on was the external address finder. The list now ends
// with a link to the home page's kommune helper, on the preset (this company is not handed over), and "Vælg" there names
// the visitor's own company.
test("a company page's kommune list opens the kommune helper for a visitor whose kommune is not in it", async ({ page }) => {
  const me = companies.find((c) => c.number !== defaultCompany.number && kommuner.some((k) => k.companies.some((x) => x.number === c.number)))!;
  // A kommune where this company has no meter and one other company has them all: the visitor's company, once chosen.
  const elsewhere = kommuner.find(
    (k) => k.companies.length === 1 && k.companies[0].number !== me.number && companies.some((c) => c.number === k.companies[0].number),
  );
  test.skip(!elsewhere, "no kommune with one other company in this snapshot");
  const theirs = companies.find((c) => c.number === elsewhere!.companies[0].number)!;

  await page.goto(`/netselskab/${me.slug}`);
  const block = page.getByTestId("company-kommuner");
  await block.locator("summary").click();
  await expect(block.locator(`[data-kommune="${elsewhere!.code}"]`)).toHaveCount(0);
  const line = block.getByTestId("kommuner-elsewhere");
  await expect(line).toHaveText("Bor du i en anden kommune? Find dit netselskab ud fra kommune eller adresse");
  const link = line.getByRole("link", { name: "Find dit netselskab ud fra kommune eller adresse" });
  await expect(link).toHaveAttribute("href", "/#vis=kommune");
  const tap = await link.boundingBox();
  expect(tap!.height).toBeGreaterThanOrEqual(44);
  await link.click();

  await expect(page).toHaveURL(/\/#vis=kommune$/);
  const select = page.getByLabel("Kommune");
  await expect(select).toBeFocused();
  await expect(select).toBeInViewport();
  const box = page.getByRole("combobox", { name: "Dit netselskab" });
  await expect(box).toHaveValue(defaultCompany.name);
  await expect(page.getByTestId("preset-note")).toBeVisible();

  await select.selectOption({ label: elsewhere!.name });
  await expect(page.getByTestId("kommune-sole")).toContainText(theirs.name);
  await page.getByRole("button", { name: `Vælg ${theirs.name}` }).click();
  await expect(box).toHaveValue(theirs.name);
  await expect(page).toHaveURL(new RegExp(`#selskab=${theirs.slug}$`));
});

// Funnel 2026-11-26 (a): N1 (833,383 of 3,652,249 E17 meters, 22.8 %, #2 in Denmark) has a two-character first slug word
// ("n1"). Before, `/#selskab=n1`, `/#selskab=n1-elnet`, `/netselskab/n1` and `/netselskab/n1-elnet` offered no guess at
// all, `/#selskab=n1-net` and `/netselskab/n1-net` offered NOE Net and L-Net (wrong companies), and "N1 Aarhus" /
// "N1-elnet" in the box gave the false supplier message.
test("N1 links, 404 addresses and box misses offer the N1 companies instead of a dead end or wrong companies", async ({ page }) => {
  const n1 = companies.filter((c) => c.slug.startsWith("n1-"));
  test.skip(n1.length === 0, "no N1 companies in this snapshot");

  // Shared links on the home page: n1, n1-elnet and n1-net all offer the N1 companies and never NOE Net or L-Net.
  for (const slug of ["n1", "n1-elnet", "n1-net"]) {
    await page.goto(`/#selskab=${slug}`);
    await expect(page.getByTestId("bad-slug")).toContainText(`«${slug}»`);
    const guess = page.getByTestId("bad-slug-guess");
    await expect(guess.getByRole("button")).toHaveCount(n1.length);
    for (const c of n1) await expect(guess.getByRole("button", { name: c.name, exact: true })).toBeVisible();
  }
  await page.getByTestId("bad-slug-guess").getByRole("button", { name: n1[0].name, exact: true }).click();
  await expect(page.getByRole("combobox", { name: "Dit netselskab" })).toHaveValue(n1[0].name);
  await expect(page).toHaveURL(new RegExp(`#selskab=${n1[0].slug}$`));

  // Box misses ("N1 Aarhus", "N1-elnet"): offer N1 as "Mente du:" above the helper instead of the supplier sentence.
  const box = page.getByRole("combobox", { name: "Dit netselskab" });
  for (const typed of ["N1 Aarhus", "N1-elnet"]) {
    await box.click();
    await box.fill(typed);
    const status = page.getByRole("status").filter({ hasText: "Intet netselskab" });
    await expect(status).not.toContainText("du køber strøm af");
    const list = page.getByRole("listbox");
    for (const c of n1) await expect(list.getByRole("option", { name: c.name })).toBeVisible();
    await box.press("Escape");
  }

  // 404 page: both with the bundle blocked (inline GUESS_SCRIPT before first paint) and with the bundle running.
  await page.route("**/_next/static/**/*.js", (r) => r.abort());
  for (const path of ["/netselskab/n1", "/netselskab/n1-elnet", "/netselskab/n1-net"]) {
    await page.goto(path, { waitUntil: "domcontentloaded" });
    const guess = page.getByTestId("guess");
    await expect(guess, path).toBeVisible();
    await expect(guess.getByRole("link"), path).toHaveCount(n1.length);
    for (const c of n1) {
      await expect(guess.getByRole("link", { name: c.name, exact: true }), path).toHaveAttribute("href", `/netselskab/${c.slug}`);
    }
  }
  await page.unroute("**/_next/static/**/*.js");
  await page.goto("/netselskab/n1-net");
  const guess = page.getByTestId("guess");
  await expect(guess).toBeVisible();
  await expect(guess.getByRole("link")).toHaveCount(n1.length);
  for (const c of n1) await expect(guess.getByRole("link", { name: c.name, exact: true })).toBeVisible();
});

// Funnel 2026-11-26 (c): the 404 asked "Ledte du efter et netselskab?" and listed 35 names, so a visitor who does not know
// which company is theirs (T4) had no way on but guessing a name. Like the ranking and the company page, it now opens the
// home page's kommune helper on the preset (still called a preset); "Vælg" there names the visitor's company.
test("the 404 opens the kommune helper for a visitor who does not know their company, with or without the bundle", async ({ page }) => {
  const sole = kommuner.find((k) => k.companies.length === 1 && companies.some((c) => c.number === k.companies[0].number));
  test.skip(!sole, "no kommune with one company in this snapshot");
  const theirs = companies.find((c) => c.number === sole!.companies[0].number)!;
  const line = page.getByTestId("notfound-kommune");
  const link = line.getByRole("link", { name: "Find det ud fra kommune eller adresse" });

  // In the static HTML: there with the bundle blocked, so it never pushes the list down after load.
  await page.route("**/_next/static/chunks/**", (route) => route.abort());
  const resp = await page.goto("/netselskab/xyzxyzxyz");
  expect(resp?.status()).toBe(404);
  await expect(line).toHaveText("Ved du ikke, hvilket du har? Find det ud fra kommune eller adresse");
  await expect(link).toHaveAttribute("href", "/#vis=kommune");
  await expect(link).toBeInViewport();
  expect((await link.boundingBox())!.height).toBeGreaterThanOrEqual(44);
  await page.unroute("**/_next/static/chunks/**");

  await page.goto("/netselskab/xyzxyzxyz");
  await page.waitForLoadState("networkidle");
  await link.click();
  await expect(page).toHaveURL(/\/#vis=kommune$/);
  const select = page.getByLabel("Kommune");
  await expect(select).toBeFocused();
  await expect(select).toBeInViewport();
  const box = page.getByRole("combobox", { name: "Dit netselskab" });
  await expect(box).toHaveValue(defaultCompany.name);
  await expect(page.getByTestId("preset-note")).toBeVisible();

  await select.selectOption({ label: sole!.name });
  await expect(page.getByTestId("kommune-sole")).toContainText(theirs.name);
  await page.getByRole("button", { name: `Vælg ${theirs.name}` }).click();
  await expect(box).toHaveValue(theirs.name);
  await expect(page).toHaveURL(new RegExp(`#selskab=${theirs.slug}$`));
});

// Funnel 2026-11-26 (c): most towns are not kommune names. "Hinnerup" (Favrskov) or "Nykøbing F" (Guldborgsund) matched no
// company and no kommune and was told "Netselskabet er ikke det selskab, du køber strøm af"; an address in such a town was told
// "Postbyen «Hinnerup» er ikke navnet på en kommune". Danmarks Statistik's town list (BY1) now offers the town's kommune.
test("a town that is not a kommune name offers its kommune, and opens the helper on it only when tapped", async ({ page }) => {
  const k = kommuner.find((x) => x.name === "Favrskov");
  test.skip(!k, "no Favrskov in this snapshot");
  const towns: string[] = [];
  page.on("request", (r) => {
    if (r.url().includes("/data/towns.json")) towns.push(r.url());
  });
  await page.goto("/");
  // The town list is not part of the first load.
  expect(towns).toEqual([]);
  const box = page.getByRole("combobox", { name: "Dit netselskab" });
  for (const typed of ["Hinnerup", "Storegade 1, 8382 Hinnerup"]) {
    await box.click();
    await box.fill(typed);
    const option = page.getByRole("listbox").getByRole("option", { name: /^Netselskaber i Favrskov/ });
    await expect(option).toBeVisible();
    await expect(option).toContainText("Hinnerup er en by i kommunen");
    await expect(page.getByTestId("no-match")).toHaveCount(0);
    await expect(page.getByRole("status").filter({ hasText: "1 kommune" })).toHaveCount(1);
    await box.press("Escape");
  }
  // Fetched once from the site itself, with nothing typed in the address.
  expect(towns).toHaveLength(1);
  expect(towns[0]).toMatch(/^http:\/\/localhost:\d+\/data\/towns\.json$/);
  await box.click();
  await box.fill("Hinnerup");
  await expect(page.getByTestId("kommune-result")).toBeHidden();
  await box.press("Enter");
  await expect(page.getByLabel("Kommune")).toBeFocused();
  await expect(page.getByLabel("Kommune").locator("option:checked")).toHaveText("Favrskov");
  await expect(page.getByTestId("kommune-result")).toBeVisible();
  // Still the preset: the town does not decide the company.
  await expect(box).toHaveValue(defaultCompany.name);
  await expect(page.getByTestId("preset-note")).toBeVisible();
  // A big-city district that is no town of its own keeps the helper and names no kommune.
  await box.click();
  await box.fill("Viby J");
  await expect(page.getByTestId("no-match")).toBeVisible();
  await expect(page.getByRole("listbox").getByRole("option", { name: /^Netselskaber i/ })).toHaveCount(0);
});
