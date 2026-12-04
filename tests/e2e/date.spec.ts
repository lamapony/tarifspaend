// Review 20.11, item 2: the site is built on a snapshot (asOf), but "gælder nu" must follow the visitor's own date.
// Each case moves the browser clock past asOf and checks the screen against the committed rows; every company and date
// is picked by condition from data/, so a refresh changes the examples, not the outcome.
import { expect, test } from "./fixtures";
import { addDays, currentRow, hourlyPrices } from "../../src/lib/tariff-core.mjs";
import { dateDa, lastDayDa, periodDa, published } from "../../src/lib/format";
import { asOf, clientRows, companies, current, danishNoon, defaultCompany, energinet } from "./live-data";

const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

// A company whose row in force on asOf ends and is followed by a published row (Aal's few-day slices, or 1 January).
const rollover = companies
  .map((c) => {
    const cur = current(c.number);
    const next = cur?.validTo ? currentRow(clientRows(c.number), cur.validTo) : null;
    return cur && next ? { c, cur, next, on: cur.validTo! } : null;
  })
  .filter((x) => x !== null)
  .sort((a, b) => (a!.on < b!.on ? -1 : 1))[0];

test("explorer: once the row in force has ended, the next published row is 'gælder nu'", async ({ page }) => {
  test.skip(!rollover, "no row in force ends inside the snapshot window");
  const { c, cur, next, on } = rollover!;
  await page.clock.setFixedTime(danishNoon(on));
  await page.goto(`/#selskab=${c.slug}`);
  await expect(page.getByRole("heading", { level: 2, name: c.name })).toBeVisible();
  const validity = page.getByTestId("validity");
  await expect(validity).toContainText("gælder nu");
  await expect(validity).toContainText(`gyldig ${periodDa(next.validFrom, next.validTo)}`);
  await expect(validity).not.toContainText(`gyldig ${periodDa(cur.validFrom, cur.validTo)}`);
  await expect(page.getByTestId("season-note")).toHaveCount(0);
  await page.getByText("Se alle 24 timer som tabel").click();
  const grid = await page.locator('#home-table [data-figure="grid-table"]').allTextContents();
  expect(grid.map((s) => Number(s.replace(",", ".")))).toEqual(hourlyPrices(next.prices));
});

test("company page (static): once the row it presents has ended, it says so", async ({ page }) => {
  test.skip(!rollover, "no row in force ends inside the snapshot window");
  const { c, cur, on } = rollover!;
  await page.clock.setFixedTime(danishNoon(on));
  await page.goto(`/netselskab/${c.slug}`);
  const notice = page.getByTestId("row-ended");
  await expect(notice).toContainText(`gjaldt til og med ${lastDayDa(cur.validTo)}`);
  await expect(notice).toContainText(`Fra ${dateDa(cur.validTo)} gælder en ny tarif`);
  // The row now in force is called so in the published list, and the one in the chart has become "Tidligere".
  await expect(notice.getByRole("link", { name: "se den under «Gælder nu» nedenfor" })).toBeVisible();
  await expect(period(page, cur).getByTestId("period-label")).toHaveText("Tidligere");
  await expect(page.locator('[data-testid="period-label"][data-status="now"]')).toHaveCount(1);
});

// The company page lists the rows after the one in its chart under "Kommende", decided on asOf. Pick a day on which the
// first of them has ended too and a later one is in force (Aal's few-day slices), preferring one that sits inside the
// closed "Flere perioder" (fourth or later). Picked by condition, so a refresh changes the example, not the outcome.
const period = (page: import("./fixtures").Page, r: { validFrom: string; code: string }) =>
  page.locator(`[data-period="${r.validFrom}"][data-code="${r.code}"]`);
const deeper = companies
  .flatMap((c) => {
    const cur = current(c.number);
    if (!cur?.validTo) return [];
    const later = clientRows(c.number).filter((r) => r.validFrom > asOf);
    return later.flatMap((row, k) => (k >= 1 && cur.validTo! <= row.validFrom && later[0].validTo !== null && later[0].validTo <= row.validFrom ? [{ c, later, row, k }] : []));
  })
  .sort((a, b) => Number(b.k >= 3) - Number(a.k >= 3) || a.k - b.k)[0];

test("company page (static): the notice and the period labels follow the visitor's date, not the first row after asOf", async ({ page }) => {
  test.skip(!deeper, "no company has a second row after asOf that starts once the first has ended");
  const { c, later, row } = deeper!;
  await page.clock.setFixedTime(danishNoon(row.validFrom));
  await page.goto(`/netselskab/${c.slug}`);
  const notice = page.getByTestId("row-ended");
  await expect(notice).toContainText(`Fra ${dateDa(row.validFrom)} gælder en ny tarif`);
  await expect(notice).not.toContainText(`Fra ${dateDa(later[0].validFrom)} gælder`);
  await expect(period(page, later[0]).getByTestId("period-label")).toHaveText("Tidligere");
  // The link lands on the row in force, opening "Flere perioder" when it sits inside it.
  await notice.getByRole("link", { name: "se den under «Gælder nu» nedenfor" }).click();
  await expect(period(page, row)).toBeInViewport();
  await expect(period(page, row).getByTestId("period-label")).toHaveText("Gælder nu");
  await expect(page.locator('[data-testid="period-label"][data-status="now"]')).toHaveCount(1);
});

test("company page: on the snapshot date the period labels are the static ones", async ({ page }) => {
  await page.goto(`/netselskab/${(rollover ?? { c: defaultCompany }).c.slug}`);
  await expect(page.getByTestId("period-label").first()).toHaveText(`Gælder pr. ${dateDa(asOf)}`);
  await expect(page.locator('[data-testid="period-label"][data-status]')).toHaveCount(0);
});

// The leaderboard's rows (the row in force on asOf, per company) that end first, and every row ended by that day.
const lbRows = companies
  .map((c) => ({ c, row: currentRow(clientRows(c.number), asOf) }))
  .filter((x): x is { c: (typeof companies)[number]; row: NonNullable<typeof x.row> } => x.row !== null);
const firstEnd = lbRows.map((x) => x.row.validTo).filter((v): v is string => v !== null).sort()[0];

test("leaderboard (static): once listed rows have ended, the notice names those companies and their rows say so", async ({ page }) => {
  test.skip(!firstEnd, "no listed row ends");
  const endedRows = lbRows.filter((x) => x.row.validTo !== null && x.row.validTo <= firstEnd);
  await page.clock.setFixedTime(danishNoon(firstEnd));
  await page.goto("/netselskaber");
  const notice = page.getByTestId("rows-ended");
  for (const { c, row } of endedRows) {
    // The visitor can tell from the notice whether their company is one of them, and go to its page.
    await expect(notice.getByRole("link", { name: c.name, exact: true })).toHaveAttribute("href", `/netselskab/${c.slug}`);
    if (endedRows.length === 1) await expect(notice).toContainText(`gjaldt til og med ${lastDayDa(row.validTo)}`);
    await expect(page.locator(`tr#${c.slug}`)).toContainText(`Gjaldt til og med ${lastDayDa(row.validTo)}`);
  }
  await expect(page.getByTestId("row-ended-label")).toHaveCount(endedRows.length);
  // A row still in force keeps its static label (or none), never "Gjaldt".
  const live = lbRows.find((x) => x.row.validTo === null || x.row.validTo > firstEnd)!;
  await expect(page.locator(`tr#${live.c.slug}`)).not.toContainText("Gjaldt til og med");
});

test("leaderboard: on the snapshot date no row is marked as ended", async ({ page }) => {
  await page.goto("/netselskaber");
  await expect(page.getByTestId("rows-ended")).toHaveCount(0);
  await expect(page.getByTestId("row-ended-label")).toHaveCount(0);
});

// A company whose last published row ends inside the window: after that day nothing may be called current.
const ending = companies
  .map((c) => {
    const rows = clientRows(c.number);
    const last = rows[rows.length - 1];
    return last?.validTo && !rows.some((r) => r.validTo === null) ? { c, end: rows.map((r) => r.validTo!).sort().at(-1)! } : null;
  })
  .filter((x) => x !== null)[0];

test("explorer: with no published row for today, it says so instead of calling an old row current", async ({ page }) => {
  test.skip(!ending, "every company has an open-ended row or none ends in the window");
  const { c, end } = ending!;
  await page.clock.setFixedTime(danishNoon(end));
  await page.goto(`/#selskab=${c.slug}`);
  await expect(page.getByTestId("no-current")).toContainText(`der gælder ${dateDa(end)}`);
  await expect(page.getByTestId("validity")).not.toContainText("gælder nu");
});

test("an old snapshot is named on the explorer, the company page and the leaderboard", async ({ page }) => {
  const later = addDays(asOf, 30);
  await page.clock.setFixedTime(danishNoon(later));
  await page.goto("/");
  await expect(page.getByTestId("data-age").or(page.getByTestId("no-current"))).toContainText(dateDa(asOf));
  await page.goto(`/netselskab/${defaultCompany.slug}`);
  await expect(page.getByTestId("data-age").or(page.getByTestId("row-ended"))).toBeVisible();
  await page.goto("/netselskaber");
  // The intro names the snapshot date; the notice says how many listed tariffs no longer apply (or how old the list is).
  await expect(page.getByText(`gældende ${dateDa(asOf)}`).first()).toBeVisible();
  await expect(page.getByTestId("data-age").or(page.getByTestId("rows-ended"))).toBeVisible();
  await expect(page.getByText("Gælder kun til og med")).toHaveCount(0); // static rows use a tense that stays true
});

test("on the snapshot date itself no notice is shown", async ({ page }) => {
  await page.goto(`/netselskab/${defaultCompany.slug}`);
  for (const id of ["data-age", "row-ended", "rows-ended"]) await expect(page.getByTestId(id)).toHaveCount(0);
});

test("the elafgift note prints the EA-001 row from the price list, not a typed number", async ({ page }) => {
  const ea = currentRow(energinet["EA-001"], asOf)!;
  await page.goto(`/netselskab/${defaultCompany.slug}`);
  const note = page.getByTestId("elafgift-note");
  await expect(note.locator('[data-figure="elafgift"]')).toHaveText(published(hourlyPrices(ea.prices)[0]));
  await expect(note).toContainText(new RegExp(escape(periodDa(ea.validFrom, ea.validTo))));
});

// Funnel 2026-11-24 (6): the notice used to be inserted after mount, above the list, and pushed it down (CLS 0.042 at
// 375 on the leaderboard). The static HTML now holds one hidden notice per date range and an inline script shows the
// visitor's one before the first paint; with the bundle blocked it must still be there, and nothing may shift.
test("leaderboard: the notice for the visitor's date is in the first paint, before the bundle runs, and shifts nothing", async ({ page }) => {
  test.skip(!firstEnd, "no listed row ends");
  await page.clock.setFixedTime(danishNoon(firstEnd));
  await page.route("**/_next/static/chunks/**", (route) => route.abort());
  await page.goto("/netselskaber");
  const shown = page.locator("[data-dated-from]:visible");
  await expect(shown).toHaveCount(1);
  for (const { c } of lbRows.filter((x) => x.row.validTo !== null && x.row.validTo <= firstEnd)) {
    await expect(shown.getByRole("link", { name: c.name, exact: true })).toBeVisible();
  }
  await page.unroute("**/_next/static/chunks/**");
});

// Chromium reports no layout-shift entries under mobile emulation (isMobile), so this one test runs without it.
test.describe("layout shift", () => {
  test.use({ isMobile: false });
  test("company page and leaderboard: the dated notice causes no layout shift once the bundle runs", async ({ page }) => {
    test.skip(!rollover || !firstEnd, "no row in force ends inside the snapshot window");
    await page.clock.setFixedTime(danishNoon(rollover!.on > firstEnd! ? rollover!.on : firstEnd!));
    await page.addInitScript(() => {
      (window as unknown as { __cls: number }).__cls = 0;
      new PerformanceObserver((list) => {
        for (const e of list.getEntries() as (PerformanceEntry & { value: number; hadRecentInput: boolean })[]) {
          if (!e.hadRecentInput) (window as unknown as { __cls: number }).__cls += e.value;
        }
      }).observe({ type: "layout-shift", buffered: true });
    });
    // Hold the bundle back, so the static HTML is painted before React mounts (as on a phone on a slow line).
    await page.route("**/_next/static/chunks/**", async (route) => {
      await new Promise((r) => setTimeout(r, 400));
      await route.continue();
    });
    for (const path of ["/netselskaber", `/netselskab/${rollover!.c.slug}`]) {
      await page.goto(path);
      await expect(page.getByTestId(path === "/netselskaber" ? "rows-ended" : "row-ended")).toBeVisible();
      await page.waitForLoadState("networkidle");
      expect(await page.evaluate(() => (window as unknown as { __cls: number }).__cls), path).toBe(0);
    }
  });
});

test("leaderboard: after a client-side move from another page, which runs no inline script, the notice still shows", async ({ page }) => {
  test.skip(!firstEnd, "no listed row ends");
  await page.clock.setFixedTime(danishNoon(firstEnd));
  await page.goto("/metode");
  await page.evaluate(() => ((window as unknown as { __same: boolean }).__same = true));
  await page.getByRole("navigation").getByRole("link", { name: "Netselskaber" }).click();
  await expect(page).toHaveURL(/\/netselskaber$/);
  // Still the same document: the move was client-side, so only SnapshotNotice's own state can have chosen the notice.
  expect(await page.evaluate(() => (window as unknown as { __same?: boolean }).__same)).toBe(true);
  await expect(page.getByTestId("rows-ended")).toBeVisible();
  await expect(page.locator("[data-dated-from]:visible")).toHaveCount(1);
});
