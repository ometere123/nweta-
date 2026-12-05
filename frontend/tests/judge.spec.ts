import {expect,test} from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

test("a judge can find each module and reach proof without connecting a wallet",async ({page},info)=>{
  await page.goto("/");
  await page.getByRole("link",{name:"Explore Nweta without a wallet"}).click();
  await expect(page.getByRole("heading",{name:"Money on your terms",exact:true})).toBeVisible();
  for(const name of ["Protocol","Pay","Agents","Agreements","Studio","Library","Proof","Developers"])
    await expect(page.getByRole("heading",{name,exact:true})).toBeVisible();
  expect((await new AxeBuilder({page}).include("main").analyze()).violations).toEqual([]);
  await page.screenshot({path:info.outputPath("judge.png"),fullPage:true});
  await page.getByRole("link",{name:"Replay a receipt"}).click();
  await expect(page.getByRole("button",{name:"Replay receipt"})).toBeVisible();
});
