import {test, expect} from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

test("opens the shared-agreement route with a no-wallet path to proof", async ({page}) => {
  await page.goto("/");
  await page.getByRole("link",{name:"Review a human and agent agreement"}).click();
  await expect(page.getByRole("heading",{name:"Human and agent agreement"})).toBeVisible();
  await expect(page.getByText("No shared account is configured.",{exact:false})).toBeVisible();
  await expect(page.getByRole("button",{name:"Connect wallet"})).toHaveCount(0);
  expect((await new AxeBuilder({page}).include("main").analyze()).violations).toEqual([]);
  await page.getByRole("link",{name:"Policy lab and proof"}).click();
  await expect(page).toHaveURL(/\/protocol\/index\.html$/);
});
