import { readFileSync } from "node:fs";
import path from "node:path";
import { expect, test } from "./fixtures";
import { nextTariffInfo, rowForSeason, shownRow } from "../../src/lib/cost";
import { dateDa } from "../../src/lib/format";
import { currentRow } from "../../src/lib/tariff-core.mjs";
import type { AppData } from "../../src/lib/types";

const app = JSON.parse(readFileSync(path.resolve(__dirname, "../../public/data/app.json"), "utf8")) as AppData;

// Companies whose other season is expired on asOf (17 of 35 in the snapshot, e.g. Elektrus, Hurup, Dinel, Konstant).
// Prefer one whose immediately following row after the expired season is *also* expired (Elektrus / Hurup), plus one
// whose following row is the current tariff (Dinel / Konstant), so both failure modes are exercised.
const expiredWithInForce = app.companies
  .flatMap((c) => {
    const inForce = currentRow(c.rows, app.asOf);
    if (!inForce) return [];
    for (const season of ["vinter", "sommer"] as const) {
      const r = rowForSeason(c, season, app.asOf);
      if (r?.status === "expired") {
        const following = c.rows.find((x) => x.validFrom > r.row.validFrom) ?? null;
        const followingAlsoExpired = !!following && following.validTo !== null && following.validTo <= app.asOf;
        return [{ company: c, season, expiredRow: r.row, inForce, following, followingAlsoExpired }];
      }
    }
    return [];
  })
  .sort((a, b) => Number(b.followingAlsoExpired) - Number(a.followingAlsoExpired));

// An upcoming season that has another published row after it (e.g. Nord Energi summer 2027 -> October 2027).
const upcomingWithAfter = app.companies
  .flatMap((c) => {
    const inForce = currentRow(c.rows, app.asOf);
    for (const season of ["vinter", "sommer"] as const) {
      const shown = shownRow(c, season, app.asOf);
      if (shown?.status === "upcoming") {
        const next = nextTariffInfo(c.rows, shown, app.asOf, inForce);
        if (next) return [{ company: c, season, next }];
      }
    }
    return [];
  })[0];

test("an expired season on the home page never names a past or already-active row as 'Næste offentliggjorte tarif'", async ({ page }) => {
  test.skip(expiredWithInForce.length === 0, "no company has an expired season alongside a current row in this snapshot");
  const samples = [
    expiredWithInForce[0],
    expiredWithInForce.find((x) => !x.followingAlsoExpired),
  ].filter((x): x is (typeof expiredWithInForce)[number] => !!x);

  for (const { company, season, following } of samples) {
    await page.goto(`/#selskab=${company.slug}&saeson=${season}`);
    await expect(page.getByRole("heading", { level: 2, name: company.name })).toBeVisible();
    const validity = page.getByTestId("validity");
    await expect(validity, company.slug).toContainText("udløbet");
    await expect(validity, company.slug).not.toContainText("Næste offentliggjorte tarif");
    if (following) {
      await expect(validity, company.slug).not.toContainText(`gælder fra ${dateDa(following.validFrom)}`);
    }

    // Switching back to the current season still names the real upcoming tariff when one exists.
    await page.locator('[role="radiogroup"] [role="radio"][aria-checked="false"]').click();
    const curShown = shownRow(company, null, app.asOf);
    const curNext = nextTariffInfo(company.rows, curShown, app.asOf, currentRow(company.rows, app.asOf));
    await expect(validity, company.slug).toContainText("gælder nu");
    if (curNext) {
      await expect(validity, company.slug).toContainText(`Næste offentliggjorte tarif gælder fra ${dateDa(curNext.row.validFrom)}.`);
    }
  }
});

test("an upcoming season with a later published row still names that later row and its peak change", async ({ page }) => {
  test.skip(!upcomingWithAfter, "no company has an upcoming season followed by another published row in this snapshot");
  const { company, season, next } = upcomingWithAfter!;
  await page.goto(`/#selskab=${company.slug}&saeson=${season}`);
  await expect(page.getByRole("heading", { level: 2, name: company.name })).toBeVisible();
  const validity = page.getByTestId("validity");
  await expect(validity).toContainText("kommende");
  await expect(validity).toContainText(`Næste offentliggjorte tarif gælder fra ${dateDa(next.row.validFrom)}.`);
  if (next.change) await expect(validity).toContainText(next.change);
});
