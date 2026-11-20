import { expect, test } from "@playwright/test";
import { companies, current, dateDa, hasBothSeasons, isZero, pick } from "./live-data";

test.use({ viewport: { width: 375, height: 800 } });

// Cerius while it has a row in force and both seasons (a toggle to flip); otherwise another company that does, or at least
// one with a row in force. Never the default company (Radius), so picking it changes the screen.
const subject =
  pick("740", (c) => c.number !== "791" && hasBothSeasons(c.number)) ?? pick("740", (c) => c.number !== "791" && !!current(c.number));

test("pick a company, read the chart, switch season, move a load", async ({ page }) => {
  test.skip(!subject, "no company besides the default has a row in force in this snapshot");
  const c = subject!;
  const slug = c.slug; // kebab-case, no regex metacharacters
  await page.goto("/");
  const box = page.getByRole("combobox", { name: "Dit netselskab" });
  await expect(box).toHaveValue("Radius Elnet A/S");
  await box.click();
  await box.fill(c.name.slice(0, 4).toLowerCase());
  await page.getByRole("option", { name: c.name, exact: false }).first().click();
  await expect(page.getByRole("heading", { level: 2, name: c.name })).toBeVisible();
  await expect(box).toHaveValue(c.name);
  await expect(page).toHaveURL(new RegExp(`#selskab=${slug}$`)); // no season chosen yet: the row in force is shown

  // Selected hour readout = legend; prev/next move it.
  const readout = page.locator('[aria-live="polite"]');
  await expect(readout.getByText("Kl. 18–19")).toBeVisible();
  await page.getByRole("button", { name: "Næste time" }).click();
  await expect(readout.getByText("Kl. 19–20")).toBeVisible();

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
  await page.getByLabel("kWh pr. gang").fill("0");
  await expect(page.getByRole("status")).toContainText("Skriv et antal kWh");
  await page.getByLabel("kWh pr. gang").fill("30");
  await expect(page.getByTestId("move-result")).toContainText(/om året|over de næste \d+ (uger|dage)|over den næste (uge|dag)|på \d+ dage? med offentliggjort tarif/);

  // No horizontal scroll on a phone.
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(375);
});

test("kommune helper lists the companies with meters in the kommune and selects one", async ({ page }) => {
  await page.goto("/");
  await page.getByText("Ved du ikke, hvilket netselskab du har?").click();
  await page.getByLabel("Kommune").selectOption({ label: "Roskilde" });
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

test("hash restores the company on reload, in the heading and in the search box", async ({ page }) => {
  await page.goto("/#selskab=trefor-el-net");
  await expect(page.getByRole("heading", { level: 2, name: "TREFOR El-net A/S" })).toBeVisible();
  await expect(page.getByRole("combobox", { name: "Dit netselskab" })).toHaveValue("TREFOR El-net A/S");
  // An abandoned search does not leave another name in the box.
  const box = page.getByRole("combobox", { name: "Dit netselskab" });
  await box.click();
  await box.fill("radi");
  await page.keyboard.press("Tab");
  await expect(box).toHaveValue("TREFOR El-net A/S");
});

test("blur, refocus and type: the pending blur reset does not wipe the new search", async ({ page }) => {
  await page.goto("/");
  const box = page.getByRole("combobox", { name: "Dit netselskab" });
  await expect(box).toHaveValue("Radius Elnet A/S");
  await box.click();
  await box.fill("xyz");
  // Leave and come back within the 150 ms close delay, in one task so the timing is deterministic.
  await box.evaluate((el: HTMLInputElement) => {
    el.blur();
    el.focus();
  });
  const other = companies.find((c) => c.number !== "791")!;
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
    return r && c.number !== "791" && Number(r.validFrom.slice(5, 7)) >= 4 && Number(r.validFrom.slice(5, 7)) <= 9;
  });
  const base = pick("791", (c) => !!current(c.number));
  const list = [...new Set([...(base ? [base] : []), ...summer])];
  test.skip(list.length === 0, "no company has a row in force in this snapshot");
  for (const c of list) {
    const r = current(c.number)!;
    await page.goto("about:blank"); // a hash-only goto would not reload the page
    await page.goto(`/#selskab=${c.slug}`);
    await expect(page.getByRole("heading", { level: 2, name: c.name })).toBeVisible();
    const validity = page.getByTestId("validity");
    await expect(validity, c.name).toContainText("gælder nu");
    await expect(validity, c.name).toContainText(`gyldig ${dateDa(r.validFrom)}`);
    await expect(page.getByTestId("season-note"), c.name).toHaveCount(0);
    await expect(page.getByTestId("zero"), c.name).toHaveCount(isZero(c.number) ? 1 : 0);
  }
});

test("tap targets are at least 44 px and nothing overflows at 375 px", async ({ page }) => {
  for (const p of ["/", "/netselskaber", "/netselskab/radius-elnet", "/metode"]) {
    await page.goto(p);
    expect(await page.evaluate(() => document.documentElement.scrollWidth), p).toBeLessThanOrEqual(375);
    const small = await page.evaluate(() =>
      [...document.querySelectorAll("main button, main summary, main select, main input:not(.sr-only), header a, [data-testid=leaderboard] td a")]
        .map((e) => ({ t: (e.textContent || e.getAttribute("aria-label") || e.tagName).trim().slice(0, 30), h: e.getBoundingClientRect().height }))
        .filter((x) => x.h > 0 && x.h < 44),
    );
    expect(small, `${p}: ${JSON.stringify(small)}`).toEqual([]);
  }
});
