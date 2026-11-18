import { expect, test } from "@playwright/test";
import { companies, current, dateDa, isZero } from "./live-data";

test.use({ viewport: { width: 375, height: 800 } });

test("pick a company, read the chart, switch season, move a load", async ({ page }) => {
  await page.goto("/");
  const box = page.getByRole("combobox", { name: "Dit netselskab" });
  await expect(box).toHaveValue("Radius Elnet A/S");
  await box.click();
  await box.fill("ceri");
  await page.getByRole("option", { name: /Cerius A\/S/ }).click();
  await expect(page.getByRole("heading", { level: 2, name: "Cerius A/S" })).toBeVisible();
  await expect(box).toHaveValue("Cerius A/S");
  await expect(page).toHaveURL(/#selskab=cerius$/); // no season chosen yet: the row in force is shown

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
  await page.locator('[role="radiogroup"] [role="radio"][aria-checked="false"]').click();
  await expect(page.getByTestId("validity")).toContainText(/kommende|udløbet/);
  await expect(page.getByTestId("season-note")).toBeVisible();
  await expect(page).toHaveURL(/#selskab=cerius&saeson=(vinter|sommer)$/);

  // Move block.
  await page.getByText("Opvask", { exact: true }).click();
  await expect(page.getByTestId("move-result")).toContainText("Du sparer");
  await page.getByText("Elbil", { exact: true }).click();
  await page.getByLabel("kWh pr. gang").fill("0");
  await expect(page.getByRole("status")).toContainText("Skriv et antal kWh");
  await page.getByLabel("kWh pr. gang").fill("30");
  await expect(page.getByTestId("move-result")).toContainText(/om året|over de næste \d+ (uger|dage)|over den næste (uge|dag)/);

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

test("without a season in the link, the row in force is shown and the flags describe that row", async ({ page }) => {
  // Every company whose current row starts in a summer month (Kimbrer from 1 September in November 2026) plus Radius.
  const pick = companies.filter((c) => {
    const r = current(c.number);
    return r && c.number !== "791" && Number(r.validFrom.slice(5, 7)) >= 4 && Number(r.validFrom.slice(5, 7)) <= 9;
  });
  for (const c of [companies.find((x) => x.number === "791")!, ...pick]) {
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
