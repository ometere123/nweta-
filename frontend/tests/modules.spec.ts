import {expect,test} from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

// Every module page: real heading, no horizontal overflow, no axe violations (WCAG 2.2 A/AA rules).
const hosted=!!process.env.PLAYWRIGHT_BASE_URL;
const modules:[string,RegExp][]=[["/pay",/Pay in your own words/],["/agents",/Delegate the task/],["/agreements",/Every spending authority starts with an agreement/],["/studio",/Turn financial rules/],["/library",/28 designs/],["/proof",/take our word/],["/developers",/Build financial authority/],["/protocol",/How the terms/],["/demo",/Try to break the agreement/],["/app",/Your money|Hello/],["/app/agreements",/Agreements/],["/app/voice",/Say it, or type/],["/login",/Sign in to Nweta|signed in/],["/library/C08",/Financial brake/i],["/library/R02",/Agent protection/i],["/library/A04",/./]];

for(const [route,heading] of modules)test(`module ${route} is complete and accessible`,async ({page})=>{
  const errors:string[]=[];page.on("pageerror",e=>errors.push(e.message));
  await page.goto(route);
  await expect(page.getByRole("heading",{level:1,name:heading})).toBeVisible();
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
  expect((await new AxeBuilder({page}).withTags(["wcag2a","wcag2aa","wcag21aa","wcag22aa"]).analyze()).violations).toEqual([]);
  expect(errors).toEqual([]);
});

test("mobile menu is keyboard operable",async ({page},info)=>{
  test.skip(info.project.name!=="mobile","Mobile only");
  await page.goto("/");
  const trigger=page.getByRole("button",{name:"Menu"});
  await trigger.click();
  await expect(page.getByRole("button",{name:"Close"})).toBeFocused();
  await expect(page.getByRole("dialog",{name:"Site menu"}).getByRole("link",{name:/Developers/})).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(trigger).toBeFocused();
  await trigger.click();
  await page.getByRole("dialog").getByRole("link",{name:/Try a scenario/}).click();
  await expect(page).toHaveURL(/\/demo$/);
});

test("no-wallet scenario asks the root circuit and explains the decision",async ({page})=>{
  if(!hosted)await page.route("**/v1/circuits/43/evaluate",route=>{const b=route.request().postDataJSON();return route.fulfill({contentType:"application/json",body:JSON.stringify({circuitId:"43",block:"77760000",inputs:b.inputs,state:b.state,output:"0x02",nextState:"0x00",source:"X Layer mainnet eth_call"})})});
  await page.goto("/demo");
  await page.getByRole("button",{name:/An agent tries to exceed its allowance/}).click();
  const panel=page.getByRole("region",{name:"An agent tries to exceed its allowance"});
  await expect(panel.getByText("Refused.",{exact:true})).toBeVisible({timeout:30_000});
  await expect(panel.getByText("1.8 spent + 0.5 requested = 2.3 of 2 USDC")).toBeVisible();
  await expect(panel.getByText("off",{exact:true})).toBeVisible();
  await panel.getByText("Show technical view").click();
  await expect(panel.getByText(/step\(43/)).toBeVisible();
});

test("agreement drafts validate exact terms and save on this device",async ({page})=>{
  await page.goto("/app/agreements");
  await page.getByLabel("Most per payment").fill("9");
  await page.getByRole("button",{name:"Save draft"}).click();
  await expect(page.locator(".error-box")).toContainText("can’t be more than the total budget");
  await page.getByLabel("Most per payment").fill("1");
  await page.getByLabel("Total budget").fill("5.0000001");
  await page.getByRole("button",{name:"Save draft"}).click();
  await expect(page.locator(".error-box")).toContainText("up to six decimals");
  await page.getByLabel("Total budget").fill("5");
  await page.getByRole("button",{name:"Save draft"}).click();
  await expect(page.getByRole("status").filter({hasText:"Draft saved on this device."})).toBeVisible();
  await expect(page.getByRole("button",{name:"Open Research assistant, one week"})).toBeVisible();
});

test("voice fallback interprets a typed instruction for review, never pays",async ({page})=>{
  await page.goto("/app/voice");
  await page.getByLabel(/What you said/).fill("Pay 5000 naira to Amara");
  await page.getByRole("button",{name:"Understand this"}).click();
  await expect(page.getByRole("heading",{name:"Here’s what we understood"})).toBeVisible();
  await expect(page.getByText("5000 NGN")).toBeVisible();
  await page.getByRole("button",{name:"Review this payment"}).click();
  await expect(page.getByRole("heading",{name:"Is everything correct?"})).toBeVisible();
  await expect(page.getByText("This is a practice payment",{exact:false})).toBeVisible();
});

test("library detail simulates exactly and exports the netlist",async ({page})=>{
  await page.goto("/library/C07");
  await page.getByLabel(/seen/).fill("1");
  await page.getByRole("button",{name:"Run locally"}).click();
  await expect(page.locator("dd.mono").first()).toHaveText("0x00");
  await expect(page.getByRole("table",{name:/Complete truth table/})).toBeVisible();
  const dl=page.waitForEvent("download");await page.getByRole("button",{name:"Export netlist"}).click();
  expect((await dl).suggestedFilename()).toBe("C07.netlist.hex");
});

test("proof explorer shows an honest empty state and validates searches",async ({page})=>{
  await page.route("**/v1/proof/decisions**",r=>r.fulfill({json:{accounts:[],items:[],next:null,status:"No Nweta agreement account is deployed yet."}}));
  await page.goto("/proof");
  await expect(page.getByText("No Nweta agreement account is deployed yet.")).toBeVisible();
  await page.getByLabel("Search payments").fill("hello");await page.getByRole("button",{name:"Search"}).click();
  await expect(page.locator(".error-box")).toContainText("0x + 40 hex");
});
