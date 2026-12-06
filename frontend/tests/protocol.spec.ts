import {expect, test} from "@playwright/test";

test("open the policy lab and simulate a budget without a wallet", async ({page}) => {
  await page.goto("/");
  await page.getByRole("contentinfo").getByRole("link", {name:"Policy lab"}).click();
  await expect(page).toHaveURL(/\/protocol\/index\.html$/);
  await page.getByLabel("Circuit design").selectOption("C03");
  await page.getByLabel("spent (32 bits)").fill("65");
  await page.getByLabel("amount (32 bits)").fill("25");
  await page.getByLabel("limit (32 bits)").fill("100");
  await page.getByRole("button", {name:"Run local simulation"}).click();
  await expect(page.locator("#result")).toContainText('"output": "0x01"');
  await expect(page.locator("#result")).toContainText("local simulation");
  await page.getByRole("searchbox",{name:"Find a circuit"}).fill("shared agreement");
  await expect(page.getByLabel("Circuit design")).toHaveValue("R02-shared");
  await expect(page.getByRole("button",{name:"Verify on X Layer"})).toBeDisabled();
  await page.getByLabel("delegated (1 bits)").fill("1");
  await page.getByRole("button",{name:"Run local simulation"}).click();
  await expect(page.locator("#result")).toContainText('"output": "0x03"');
  await page.getByLabel("violation (1 bits)").fill("1");
  await page.getByRole("button",{name:"Run local simulation"}).click();
  await expect(page.locator("#result")).toContainText('"state": "0x01"');
  await page.getByLabel("Policy account address").fill("0x0000000000000000000000000000000000000001");
  await page.getByLabel("Transaction hash").fill("0x00");
  await page.getByRole("button", {name:"Replay receipt"}).click();
  await expect(page.locator("#receipt-result")).toContainText("Enter a transaction hash");
});
