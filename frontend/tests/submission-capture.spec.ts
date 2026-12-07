import {expect,test} from "@playwright/test";

// Production screenshots for the submission. Runs only against the hosted site
// (PLAYWRIGHT_BASE_URL) so every image shows the real deployment.
const sizes=[{name:"desktop",width:1440,height:900},{name:"tablet",width:768,height:1024},{name:"mobile",width:390,height:844}];
const out=(name:string)=>`../docs/submission/screenshots/${name}.png`;

test("capture production submission screens",async ({page},info)=>{
  test.skip(!process.env.PLAYWRIGHT_BASE_URL||info.project.name!=="desktop","Hosted capture only");
  test.setTimeout(600_000);
  for(const size of sizes){
    await page.setViewportSize({width:size.width,height:size.height});
    for(const [route,heading,name] of [["/","Set the terms once","landing"],["/judge","Money on your terms","judge"],["/demo","Try to break the agreement","demo"],["/agents","Delegate the task","agents"],["/app/agreements","Agreements","agreement-drafts"],["/studio","Turn financial rules","studio"],["/library","28 designs","library"],["/proof","take our word","proof"],["/developers","Build financial authority","developers"],["/protocol","How the terms","protocol"],["/pay","Pay in your own words","pay"],["/app","Recent activity","workspace"],["/app/voice","Say it, or type","voice"],["/login","Sign in to Nweta","sign-in"],["/app/send/review","Is everything correct","pay-review"],["/protocol/index.html","","policy-lab"]] as const){
      await page.goto(route,{waitUntil:"networkidle"});
      if(heading)await expect(page.getByRole("heading",{name:new RegExp(heading)}).first()).toBeVisible();
      expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
      await page.screenshot({path:out(`${size.name}-${name}`),fullPage:true});
    }
    await page.goto("/demo",{waitUntil:"networkidle"});
    await page.getByRole("button",{name:/An agent tries to exceed its allowance/}).click();
    await expect(page.getByText("Refused.",{exact:true})).toBeVisible({timeout:30_000});
    await page.screenshot({path:out(`${size.name}-demo-mainnet-refusal`),fullPage:true});
    if(size.name==="mobile"){await page.goto("/");await page.getByRole("button",{name:"Menu"}).click();await page.screenshot({path:out("mobile-navigation")});await page.keyboard.press("Escape");}
    await page.goto("/circuits",{waitUntil:"networkidle"});
    const root=page.getByRole("listitem").filter({has:page.getByRole("heading",{name:"Circuit 43: Agreement root"})});
    await root.getByRole("button",{name:"Evaluate on X Layer mainnet"}).click();
    await expect(root.getByText("paymentAllowed")).toBeVisible({timeout:30_000});
    await root.scrollIntoViewIfNeeded();
    await root.screenshot({path:out(`${size.name}-mainnet-root-evaluation`)});
    await page.screenshot({path:out(`${size.name}-circuits`),fullPage:true});
  }
});
