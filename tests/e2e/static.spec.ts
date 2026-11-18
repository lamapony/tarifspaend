import { expect, test } from "@playwright/test";
import { existsSync } from "node:fs";
import path from "node:path";

const out = path.resolve(__dirname, "../../out");

test("static export contains the core pages", async () => {
  for (const f of ["index.html", "404.html"]) expect(existsSync(path.join(out, f)), f).toBe(true);
});

test("home page renders in Danish", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("html")).toHaveAttribute("lang", "da");
});
