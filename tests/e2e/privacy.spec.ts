import { expect, test } from "@playwright/test";

const KWH = "73,25";

test("no request leaves the origin and nothing the user types is sent or stored", async ({ page }) => {
  const requests: string[] = [];
  page.on("request", (r) => requests.push(`${r.method()} ${r.url()} ${r.postData() ?? ""}`));

  for (const p of ["/netselskaber", "/metode", "/netselskab/radius-elnet", "/"]) await page.goto(p);
  const afterLoad = requests.length;

  await page.getByRole("combobox", { name: "Dit netselskab" }).fill("dinel");
  await page.getByRole("option", { name: /Dinel/ }).click();
  await page.getByText("Ved du ikke, hvilket netselskab du har?").click();
  await page.getByLabel("Kommune").selectOption({ label: "Odense" });
  await page.getByText("Elbil", { exact: true }).click();
  await page.getByLabel("kWh pr. gang").fill(KWH);
  await page.getByLabel("Gange om ugen").fill("4");
  await page.getByText("Se alle 24 timer som tabel").click();
  await expect(page.getByTestId("move-result")).toBeVisible();

  for (const r of requests) expect(r, r).toMatch(/^(GET|HEAD) http:\/\/localhost:\d+\//);
  const later = requests.slice(afterLoad);
  console.log("Requests after the last page load:\n" + (later.join("\n") || "(none)"));
  for (const r of requests) {
    for (const needle of ["73,25", "73.25", "73%2C25"]) expect(r).not.toContain(needle);
    expect(r.toLowerCase()).not.toContain("odense");
  }
  expect(page.url()).not.toContain("73");
  const storage = await page.evaluate(() => JSON.stringify({ ...localStorage }) + JSON.stringify({ ...sessionStorage }) + document.cookie);
  expect(storage).toBe("{}{}");
});

test("CSP header allows only the own origin", async ({ request }) => {
  const res = await request.get("/");
  const csp = res.headers()["content-security-policy"] ?? "";
  expect(csp).toContain("default-src 'self'");
  expect(csp).not.toMatch(/https?:\/\//);
});
