import {test, expect} from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

test("opens the agreement route with a no-wallet path to drafts and proof", async ({page}) => {
  await page.goto("/");
  await page.getByRole("contentinfo").getByRole("link",{name:"Agreements",exact:true}).click();
  await page.waitForURL(/\/agreements$/);
  await expect(page.getByRole("heading",{name:"Every spending authority starts with an agreement."})).toBeVisible({timeout:20_000});
  await expect(page.getByText("No agreement account is connected here",{exact:false})).toBeVisible();
  await expect(page.getByRole("button",{name:"Connect wallet"})).toHaveCount(0);
  expect((await new AxeBuilder({page}).include("main").analyze()).violations).toEqual([]);
  await page.getByRole("main").getByRole("link",{name:"Prepare an agreement"}).click();
  await expect(page).toHaveURL(/\/app\/agreements$/);
});
