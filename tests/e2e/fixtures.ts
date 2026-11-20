// Every e2e test runs with the browser clock at noon (Danish time) on the snapshot date asOf, because the site decides
// "gælder nu" on the visitor's own date (src/lib/today.ts) and the expectations here are derived from asOf. Tests of the
// date logic itself move the clock with page.clock.setFixedTime before navigating.
import { expect, test as base } from "@playwright/test";
import { asOf, danishNoon } from "./live-data";

export const test = base.extend({
  page: async ({ page }, provide) => {
    await page.clock.setFixedTime(danishNoon(asOf));
    await provide(page);
  },
});
export { expect };
export type { Page } from "@playwright/test";
