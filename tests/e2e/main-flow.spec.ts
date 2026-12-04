import { expect, linkApplied, test } from "./fixtures";
import { companies, current, dateDa, defaultCompany, hasBothSeasons, isZero, kommuner, pick } from "./live-data";

const DEFAULT = defaultCompany;
const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

test.use({ viewport: { width: 375, height: 800 } });

// Cerius while it has a row in force and both seasons (a toggle to flip); otherwise another company that does, or at least
// one with a row in force. Never the default company (Radius), so picking it changes the screen.
const subject =
  pick("740", (c) => c.number !== DEFAULT.number && hasBothSeasons(c.number)) ?? pick("740", (c) => c.number !== DEFAULT.number && !!current(c.number));

test("pick a company, read the chart, switch season, move a load", async ({ page }) => {
  test.skip(!subject, "no company besides the default has a row in force in this snapshot");
  const c = subject!;
  const slug = c.slug; // kebab-case, no regex metacharacters
  await page.goto("/");
  const box = page.getByRole("combobox", { name: "Dit netselskab" });
  await expect(box).toHaveValue(DEFAULT.name);
  await box.click();
  await box.fill(c.name.slice(0, 4).toLowerCase());
  await page.getByRole("option", { name: c.name, exact: false }).first().click();
  await expect(page.getByRole("heading", { level: 2, name: c.name })).toBeVisible();
  await expect(box).toHaveValue(c.name);
  await expect(page).toHaveURL(new RegExp(`#selskab=${slug}$`)); // no season chosen yet: the row in force is shown

  // Selected hour readout = legend; prev/next move it.
  const readout = page.locator("main");
  await expect(readout.getByText("Kl. 18–19", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Næste time" }).click();
  await expect(readout.getByText("Kl. 19–20", { exact: true })).toBeVisible();
  // One short live line per step, not the whole readout.
  await expect(page.getByTestId("hour-announce")).toHaveText(/^Kl\. 19–20, spidslast, i alt \d+,\d{2} kr\. pr\. kWh inkl\. moms$/);

  // Table alternative.
  await page.getByText("Se alle 24 timer som tabel").click();
  await expect(page.locator("#home-table tbody tr")).toHaveCount(24);

  // Spot labelled as a dated average.
  await expect(page.getByTestId("source").first()).toContainText("DayAheadPrices (gennemsnit");

  // Season toggle: the selected radio is the row in force; the other one shows a labelled non-current row.
  await expect(page.getByTestId("validity")).toContainText("gælder nu");
  if (hasBothSeasons(c.number)) {
    await page.locator('[role="radiogroup"] [role="radio"][aria-checked="false"]').click();
    await expect(page.getByTestId("validity")).toContainText(/kommende|udløbet/);
    await expect(page.getByTestId("season-note")).toBeVisible();
    await expect(page).toHaveURL(new RegExp(`#selskab=${slug}&saeson=(vinter|sommer)$`));
  } else {
    await expect(page.getByRole("radiogroup", { name: "Sæson" })).toHaveCount(0); // one season only: no toggle
  }

  // Move block.
  await page.getByText("Opvask", { exact: true }).click();
  await expect(page.getByTestId("move-result")).toContainText("Du sparer");
  await page.getByText("Elbil", { exact: true }).click();
  // The result sits above the inputs: typing an invalid value must not move the input under the finger.
  const kwhTop = () => page.getByLabel("kWh pr. gang").evaluate((e) => e.getBoundingClientRect().top + window.scrollY);
  const before = await kwhTop();
  await page.getByLabel("kWh pr. gang").fill("0");
  expect(await kwhTop()).toBe(before);
  await expect(page.getByRole("status").filter({ hasText: "Skriv antal kWh" })).toContainText("Skriv antal kWh pr. gang");
  await page.getByLabel("kWh pr. gang").fill("1000");
  await expect(page.getByRole("status").filter({ hasText: "Skriv antal kWh" })).toContainText("over 0 og under 1.000");
  // A Danish thousands group is one thousand, not 1: it fails the range instead of quietly saving 2 kr.
  await page.getByLabel("kWh pr. gang").fill("1.000");
  await expect(page.getByRole("status").filter({ hasText: "Skriv antal kWh" })).toBeVisible();
  await page.getByLabel("kWh pr. gang").fill("30");
  // An invalid "Gange om ugen" says why the period figure is gone instead of hiding it silently.
  await page.getByLabel("Gange om ugen").fill("0");
  await expect(page.getByTestId("move")).toContainText("Skriv antal gange om ugen");
  await expect(page.getByTestId("year")).toHaveCount(0);
  await page.getByLabel("Gange om ugen").fill("3");
  await expect(page.getByTestId("move")).toContainText(/om året|over de næste \d+ (uger|dage)|over den næste (uge|dag)|på \d+ dage? med /);

  // No horizontal scroll on a phone.
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(375);
});

test("kommune helper lists the companies with meters in the kommune and selects one", async ({ page }) => {
  await page.goto("/");
  await page.getByText("Ved du ikke, hvilket netselskab du har?").click();
  await page.getByLabel("Kommune").selectOption({ label: kommuner[0].name }); // the kommune with the most companies
  const res = page.getByTestId("kommune-result");
  await expect(res).toContainText("målere");
  await expect(res.getByTestId("source")).toContainText("DatahubMeasuringPointStatistics");
  const pick = res.getByRole("button", { name: /^Vælg / }).last(); // not the default company, so the change is visible
  const name = ((await pick.getAttribute("aria-label")) ?? "").replace(/^Vælg /, "");
  await pick.click();
  await expect(page).toHaveURL(/#selskab=/);
  // The search box and the result heading name the same company.
  await expect(page.getByRole("heading", { level: 2, name })).toBeVisible();
  await expect(page.getByRole("combobox", { name: "Dit netselskab" })).toHaveValue(name);
});

const linked = companies.find((c) => c.number !== DEFAULT.number)!;

// A shared link hides the explorer until the bundle applies it. The explorer used to be shown again one render before the
// linked company was on screen, so a friend's link could paint the preset's name and prices (Radius Elnet, 4,01 kr./kWh)
// before their own. The observer reads the page at the moment the explorer is shown again, before the next render.
test("a shared link shows the explorer again only with the linked company and its prices on screen", async ({ page }) => {
  await page.addInitScript(() => {
    const w = window as unknown as { shownWith?: string[] };
    new MutationObserver(() => {
      if (w.shownWith || document.documentElement.hasAttribute("data-hash-pending")) return;
      const explorer = document.querySelector("[data-explorer]");
      const box = explorer?.querySelector<HTMLInputElement>('input[role="combobox"]');
      const figures = [...(explorer?.querySelectorAll('[data-testid="answer-figures"] dd') ?? [])].map((d) => d.textContent ?? "");
      w.shownWith = [box?.value ?? "", ...figures];
      // The document, not <html>: the init script runs before the parser has made the <html> element.
    }).observe(document, { subtree: true, attributes: true, attributeFilter: ["data-hash-pending"] });
  });
  // A slow phone: React then yields between the render that applies the link and the next one, which is when it showed.
  const cdp = await page.context().newCDPSession(page);
  await cdp.send("Emulation.setCPUThrottlingRate", { rate: 6 });
  await page.goto(`/#selskab=${linked.slug}`);
  await linkApplied(page);
  await cdp.send("Emulation.setCPUThrottlingRate", { rate: 1 });
  const settled = [await page.getByRole("combobox", { name: "Dit netselskab" }).inputValue(), ...(await page.getByTestId("answer-figures").locator("dd").allTextContents())];
  expect(settled[0]).toBe(linked.name);
  expect(await page.evaluate(() => (window as unknown as { shownWith?: string[] }).shownWith)).toEqual(settled);
});

test("hash restores the company on reload, in the heading and in the search box", async ({ page }) => {
  await page.goto(`/#selskab=${linked.slug}`);
  await expect(page.getByRole("heading", { level: 2, name: linked.name })).toBeVisible();
  await expect(page.getByRole("combobox", { name: "Dit netselskab" })).toHaveValue(linked.name);
  // The explorer is visible again once the hash is applied (no lingering hide-until-applied attribute).
  await expect(page.locator("html")).not.toHaveAttribute("data-hash-pending", /.*/);
  // An abandoned search does not leave another name in the box.
  const box = page.getByRole("combobox", { name: "Dit netselskab" });
  await box.click();
  await box.fill(DEFAULT.name.slice(0, 4).toLowerCase());
  await page.keyboard.press("Tab");
  await expect(box).toHaveValue(linked.name);
});

test("a hash change (back/forward, edited URL) updates the explorer without a reload", async ({ page }) => {
  const second = companies.find((c) => c.number !== DEFAULT.number && c.number !== linked.number)!;
  await page.goto(`/#selskab=${linked.slug}`);
  await expect(page.getByRole("heading", { level: 2, name: linked.name })).toBeVisible();
  await page.evaluate((slug) => (window.location.hash = `selskab=${slug}`), second.slug);
  await expect(page.getByRole("heading", { level: 2, name: second.name })).toBeVisible();
  await expect(page.getByRole("combobox", { name: "Dit netselskab" })).toHaveValue(second.name);
  await page.goBack();
  await expect(page.getByRole("heading", { level: 2, name: linked.name })).toBeVisible();
});

test("blur, refocus and type: the pending blur reset does not wipe the new search", async ({ page }) => {
  await page.goto("/");
  const box = page.getByRole("combobox", { name: "Dit netselskab" });
  await expect(box).toHaveValue(DEFAULT.name);
  await box.click();
  await box.fill("xyz");
  // Leave and come back within the 150 ms close delay, in one task so the timing is deterministic.
  await box.evaluate((el: HTMLInputElement) => {
    el.blur();
    el.focus();
  });
  const other = companies.find((c) => c.number !== DEFAULT.number)!;
  const q = other.name.slice(0, 4).toLowerCase();
  await page.keyboard.type(q); // focus selects the text, so typing replaces it
  await page.waitForTimeout(400); // well past the blur delay
  await expect(box).toHaveValue(q);
  await expect(page.getByRole("listbox", { name: "Netselskaber" })).toBeVisible();
  await expect(page.getByRole("option", { name: other.name })).toBeVisible();
});

test("without a season in the link, the row in force is shown and the flags describe that row", async ({ page }) => {
  // Every company whose current row starts in a summer month (Kimbrer from 1 September in November 2026) plus Radius,
  // or any company with a row in force when Radius has none.
  const summer = companies.filter((c) => {
    const r = current(c.number);
    return r && c.number !== DEFAULT.number && Number(r.validFrom.slice(5, 7)) >= 4 && Number(r.validFrom.slice(5, 7)) <= 9;
  });
  const base = pick(DEFAULT.number, (c) => !!current(c.number));
  const list = [...new Set([...(base ? [base] : []), ...summer])];
  test.skip(list.length === 0, "no company has a row in force in this snapshot");
  for (const c of list) {
    const r = current(c.number)!;
    await page.goto("about:blank"); // a hash-only goto would not reload the page
    await page.goto(`/#selskab=${c.slug}`);
    await expect(page.getByRole("heading", { level: 2, name: c.name })).toBeVisible();
    const validity = page.getByTestId("validity");
    await expect(validity, c.name).toContainText("gælder nu");
    await expect(validity, c.name).toContainText(new RegExp(`gyldig (fra )?${escape(dateDa(r.validFrom))}`));
    await expect(page.getByTestId("season-note"), c.name).toHaveCount(0);
    await expect(page.getByTestId("zero"), c.name).toHaveCount(isZero(c.number) ? 1 : 0);
  }
});

test("tap targets are at least 44 px and nothing overflows at 375 px", async ({ page }) => {
  for (const p of ["/", "/netselskaber", `/netselskab/${DEFAULT.slug}`, "/metode"]) {
    await page.goto(p);
    expect(await page.evaluate(() => document.documentElement.scrollWidth), p).toBeLessThanOrEqual(375);
    const small = await page.evaluate(() =>
      [...document.querySelectorAll("main button, main summary, main select, main input:not(.sr-only), header a, [data-testid=leaderboard] td a")]
        // A leaderboard name link stretches over its whole cell (::after), so the cell is its tap target.
        .map((e) => ({
          t: (e.textContent || e.getAttribute("aria-label") || e.tagName).trim().slice(0, 30),
          h: (e.matches("[data-testid=leaderboard] td a") ? e.closest("td")! : e).getBoundingClientRect().height,
        }))
        .filter((x) => x.h > 0 && x.h < 44),
    );
    expect(small, `${p}: ${JSON.stringify(small)}`).toEqual([]);
  }
  // The stretched hit area really is there: a tap on a row's label line opens that company.
  await page.goto("/netselskaber");
  const first = page.getByTestId("leaderboard").locator("tbody tr").first();
  const href = await first.locator("td a").first().getAttribute("href");
  // Mouse coordinates only reach what is on screen; the list starts below the first screen on a phone.
  await first.scrollIntoViewIfNeeded();
  const box = (await first.locator("td a + span").boundingBox())!;
  await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
  await expect(page).toHaveURL(new RegExp(`${href}/?$`));
});
