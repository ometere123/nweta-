import {test, expect} from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

test("opens the agreement route with a no-wallet path to drafts and proof", async ({page}) => {
  await page.goto("/");
  await page.getByRole("contentinfo").getByRole("link",{name:"Agreements",exact:true}).click();
  await page.waitForURL(/\/agreements$/);
  await expect(page.getByRole("heading",{name:"Every spending authority starts with an agreement."})).toBeVisible({timeout:20_000});
  // Production has a configured agreement account, so it offers to read it; a local build without one explains that instead.
  if(process.env.PLAYWRIGHT_BASE_URL)await expect(page.getByRole("button",{name:"Read agreement from X Layer"})).toBeVisible();
  else await expect(page.getByText("No agreement account is connected here",{exact:false})).toBeVisible();
  await expect(page.getByRole("button",{name:"Connect wallet"})).toHaveCount(0);
  expect((await new AxeBuilder({page}).include("main").analyze()).violations).toEqual([]);
  await page.getByRole("main").getByRole("link",{name:"Draft and test first"}).click();
  await expect(page).toHaveURL(/\/app\/agreements$/);
});
