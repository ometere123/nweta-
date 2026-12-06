import {expect,test} from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

test("a judge can find each module and reach proof without connecting a wallet",async ({page},info)=>{
  await page.goto("/");
  await page.getByRole("contentinfo").getByRole("link",{name:"Judge entry"}).click();
  await page.waitForURL(/\/judge$/);
  await expect(page.getByRole("heading",{name:"Money on your terms",exact:true})).toBeVisible({timeout:20_000});
  for(const name of ["Protocol","Pay","Agents","Agreements","Studio","Library","Proof","Developers"])
    await expect(page.getByRole("heading",{name,exact:true})).toBeVisible();
  await expect(page.getByRole("heading",{name:"Registered on X Layer mainnet"})).toBeVisible();
  for(const [name,hash] of [["Circuit 38: Duplicate Guard","0xb95acc36"],["Circuit 39: Financial Brake","0x573dbd33"],["Circuit 43: Agreement root","0x6133156f"]]){
    await expect(page.getByRole("heading",{name})).toBeVisible();
    await expect(page.locator(`a[href*="${hash}"]`)).toHaveAttribute("href",/okx\.com\/web3\/explorer\/xlayer\/tx\//);
  }
  expect((await new AxeBuilder({page}).include("main").analyze()).violations).toEqual([]);
  await page.screenshot({path:info.outputPath("judge.png"),fullPage:true});
  await page.getByRole("link",{name:"Evaluate them on mainnet"}).click();
  await expect(page.getByRole("heading",{name:"Live policy circuits"})).toBeVisible();
  await expect(page.getByRole("button",{name:"Evaluate on X Layer mainnet"})).toHaveCount(6);
  expect((await new AxeBuilder({page}).include("main").analyze()).violations).toEqual([]);
});
