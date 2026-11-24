import { readFileSync } from "node:fs";
import path from "node:path";
import { expect, test } from "./fixtures";
import { extraCharges } from "../../src/lib/cost";
import type { AppData } from "../../src/lib/types";

// The client data the pages are built from (written by `npm run data:build`), so a refresh that adds or drops an extra
// charge changes the expectation instead of failing it.
const app = JSON.parse(readFileSync(path.resolve(__dirname, "../../public/data/app.json"), "utf8")) as AppData;
const withExtras = app.companies.filter((c) => c.extras.length > 0);

test("a company page's head names only extra charges that change a price, and links to the list at the foot", async ({ page }) => {
  test.skip(withExtras.length === 0, "no company lists an extra charge in this snapshot");
  for (const c of withExtras) {
    await page.goto(`/netselskab/${c.slug}`);
    const charged = c.extras.filter(extraCharges);
    const note = page.getByTestId("extras-note");
    await expect(note, c.slug).toHaveCount(charged.length > 0 ? 1 : 0);
    if (charged.length > 0) {
      for (const e of charged) await expect(note).toContainText(`«${e.note ?? e.code}»`);
      // A row of 0 kr. in every hour is not named next to the price it does not change.
      for (const e of c.extras.filter((x) => !extraCharges(x) && !charged.some((y) => (y.note ?? y.code) === (x.note ?? x.code))))
        await expect(note).not.toContainText(`«${e.note ?? e.code}»`);
      await note.getByRole("link", { name: "listen nederst" }).click();
      await expect(page).toHaveURL(/#andre-takster$/);
      await expect(page.getByTestId("extras")).toBeInViewport();
    }
    // Every extra stays listed at the foot (audit path); the zero ones say they do not change the price.
    await expect(page.getByTestId("extras").getByRole("listitem")).toHaveCount(c.extras.length);
    await expect(page.getByTestId("extra-zero")).toHaveCount(c.extras.length - charged.length);
  }
});
