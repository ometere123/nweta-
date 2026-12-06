import {expect,test} from "@playwright/test";

// With NWETA_HOSTED_API unset the API is mocked, so this suite runs offline. The hosted
// acceptance run (PLAYWRIGHT_BASE_URL pointing at the public site) evaluates mainnet for real.
const hosted=!!process.env.PLAYWRIGHT_BASE_URL;

test("live circuit evaluation shows outputs, state and RPC failure recovery",async ({page})=>{
  let fail=!hosted;
  if(!hosted)await page.route("**/v1/circuits/*/evaluate",async route=>{
    if(fail){fail=false;return route.fulfill({status:503,contentType:"application/json",body:JSON.stringify({error:"X Layer RPC is unavailable or the circuit could not be verified; try again"})});}
    const body=route.request().postDataJSON();
    return route.fulfill({contentType:"application/json",body:JSON.stringify({circuitId:"39",block:"77758696",inputs:body.inputs,state:body.state,output:"0x00",nextState:"0x01",source:"X Layer mainnet eth_call"})});
  });
  await page.goto("/circuits");
  const brake=page.getByRole("listitem").filter({has:page.getByRole("heading",{name:"Circuit 39: Financial Brake"})});
  await brake.getByRole("button",{name:"Evaluate on X Layer mainnet"}).click();
  if(!hosted){
    await expect(brake.getByRole("alert")).toContainText("try again");
    await brake.getByRole("button",{name:"Evaluate on X Layer mainnet"}).click();
  }
  await expect(brake.getByText("next latched")).toBeVisible({timeout:30_000});
  await expect(brake.locator("dd").first()).toHaveText("false"); // a violation blocks
  await expect(brake.locator("dd").nth(1)).toHaveText("true");   // and latches the brake
});

test("the agreement root decides a payment on mainnet",async ({page})=>{
  test.skip(!hosted,"Hosted acceptance only");
  await page.goto("/circuits");
  const root=page.getByRole("listitem").filter({has:page.getByRole("heading",{name:"Circuit 43: Agreement root"})});
  await root.getByRole("button",{name:"Evaluate on X Layer mainnet"}).click();
  await expect(root.getByText("paymentAllowed")).toBeVisible({timeout:30_000});
  await expect(root.locator("dd").first()).toHaveText("true");
  await root.getByLabel(/^amount/).fill("100001"); // one micro-USDC over the allowance
  await root.getByRole("button",{name:"Evaluate on X Layer mainnet"}).click();
  await expect(root.locator("dd").first()).toHaveText("false",{timeout:30_000});
});
