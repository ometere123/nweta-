import {expect, test} from "@playwright/test";

const captures = [
  {name: "desktop", width: 1440, height: 900},
  {name: "tablet", width: 768, height: 1024},
  {name: "mobile", width: 390, height: 844},
  {name: "narrow", width: 320, height: 844},
];

test("capture key Nweta states", async ({page}, testInfo) => {
  test.skip(testInfo.project.name !== "desktop", "This capture already visits all viewport sizes");
  test.setTimeout(180_000);
  for (const capture of captures) {
    await page.setViewportSize({width: capture.width, height: capture.height});
    await page.goto("/", {waitUntil: "domcontentloaded", timeout: 60_000});
    await expect(page.getByRole("heading", {name: /Set the terms once/})).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    await page.screenshot({path: `test-results/nweta-${capture.name}-landing.png`, fullPage: true});
    await page.goto("/app/send/review", {waitUntil: "domcontentloaded", timeout: 60_000});
    await expect(page.getByRole("heading", {name: /Is everything correct/})).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    await page.screenshot({path: `test-results/nweta-${capture.name}-review.png`, fullPage: true});
    await page.goto("/agreements", {waitUntil: "domcontentloaded", timeout: 60_000});
    await expect(page.getByRole("heading", {name: "Every spending authority starts with an agreement"})).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    await page.screenshot({path: `test-results/nweta-${capture.name}-agreement.png`, fullPage: true});
  }
});
