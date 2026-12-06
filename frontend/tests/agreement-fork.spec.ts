import {expect,test,type Browser,type Page} from "@playwright/test";

const rpcUrl=process.env.NWETA_BROWSER_FORK_RPC;
const owner="0x000000000000000000000000000000000000dEaD";
const agent="0x00000000000000000000000000000000000000a1";
const approver="0x00000000000000000000000000000000000000b1";
const guardian1="0x00000000000000000000000000000000000000d1";
const guardian2="0x00000000000000000000000000000000000000d2";
const recipient="0x00000000000000000000000000000000000000c1";
const recovered="0x00000000000000000000000000000000000000e1";
const nextApprover="0x00000000000000000000000000000000000000b2";
const resource="http://localhost:3000/agreements";

async function rpc(method:string,params:unknown[]=[]){
  if(!rpcUrl||!/^http:\/\/127\.0\.0\.1:\d{4,5}$/.test(rpcUrl))throw Error("A localhost Anvil RPC is required");
  const response=await fetch(rpcUrl,{method:"POST",headers:{"content-type":"application/json"},
    body:JSON.stringify({jsonrpc:"2.0",id:1,method,params})});
  const result=await response.json();
  if(result.error)throw Error(result.error.message);
  return result.result;
}

async function withWallet(browser:Browser,address:string){
  const context=await browser.newContext({permissions:["clipboard-read","clipboard-write"]});
  const page=await context.newPage();
  await page.exposeFunction("callTestWallet",async ({method,params=[]}:{method:string;params?:unknown[]})=>{
    if(method==="eth_requestAccounts"||method==="eth_accounts")return [address];
    if(method==="eth_chainId")return "0xc4";
    if(method==="eth_sendTransaction"){
      const [tx]=params as [{from?:string}];
      if(tx?.from?.toLowerCase()!==address.toLowerCase())throw Error("Wrong simulated signer");
      return rpc(method,params);
    }
    throw Error("Unsupported injected-wallet method: "+method);
  });
  await page.addInitScript(()=>{
    const host=window as Window&{ethereum?:unknown;callTestWallet?:(request:unknown)=>Promise<unknown>};
    host.ethereum={request:(request:unknown)=>{
      if(!host.callTestWallet)throw Error("Local wallet bridge unavailable");
      return host.callTestWallet(request);
    }};
  });
  await page.goto(resource);
  return page;
}

async function openAgreement(page:Page,address:string){
  // Retry until hydration has attached the handler (the wallet provider mounts after first paint).
  await expect(async()=>{
    if(!await page.getByLabel("Agreement account address").isVisible())
      await page.getByRole("button",{name:"Open an agreement by address"}).click();
    await expect(page.getByLabel("Agreement account address")).toBeVisible({timeout:2000});
  }).toPass({timeout:60000});
  await page.getByLabel("Agreement account address").fill(address);
  await page.getByRole("button",{name:"Read account",exact:true}).click();
  await expect(page.getByRole("heading",{name:"Fixed-term agreement"})).toBeVisible();
  const pick=page.getByRole("button",{name:/Browser wallet|Connect a browser wallet/}).first();
  try{await pick.click({timeout:30000});}
  catch(error){console.log((await page.locator("main").innerText()).slice(0,3000));throw error;}
}

test("connected browser wallets create, fund, consent, approve, recover and close",async ({browser},info)=>{
  test.skip(!rpcUrl||info.project.name!=="desktop","Requires a dedicated local X Layer browser fixture");
  test.setTimeout(240000);
  expect(await rpc("web3_clientVersion")).toMatch(/^anvil\//i);
  expect(await rpc("eth_chainId")).toBe("0xc4");
  const payer=await withWallet(browser,owner);
  await payer.getByRole("button",{name:/Browser wallet|Connect a browser wallet/}).first().click();
  for(const [label,value] of [
    ["Agent wallet",agent],["Trusted approver wallet",approver],["Agent payout recipient",recipient],
    ["Task label","Fork browser test"],["Term in days","1"],["Daily budget in USDC","1"],["Payment cap in USDC","0.5"],
    ["Approval threshold in USDC","0.25"],["Total agent allowance in USDC","0.6"],
  ])await payer.getByLabel(label,{exact:true}).fill(value);
  await payer.getByRole("button",{name:"Review agreement",exact:true}).click();
  await payer.getByRole("button",{name:"Confirm account creation"}).click();
  await expect(payer.getByRole("heading",{name:"Fixed-term agreement"})).toBeVisible({timeout:30000});
  const match=(await payer.getByText(/^Creation transaction 0x/).textContent())?.match(/0x[0-9a-f]{64}/i);
  expect(match).not.toBeNull();
  const {contractAddress:account}=await rpc("eth_getTransactionReceipt",[match![0]]);
  await payer.getByLabel("Deposit amount in USDC").fill("2.0");
  await payer.getByRole("button",{name:"Review deposit"}).click();
  await payer.getByRole("button",{name:"Confirm deposit"}).click();
  await expect(payer.getByText("USDC deposit confirmed")).toBeVisible({timeout:30000});

  const delegate=await withWallet(browser,agent);
  await openAgreement(delegate,account);
  await delegate.getByRole("button",{name:"Accept these exact terms"}).click();
  await expect(delegate.getByText("Agreement acceptance confirmed")).toBeVisible({timeout:30000});
  await delegate.getByLabel("Amount in USDC",{exact:true}).fill("0.20");
  await delegate.getByRole("button",{name:"Review payment",exact:true}).click();
  await delegate.getByRole("button",{name:"Confirm protected payment",exact:true}).click();
  await expect(delegate.getByText("Protected USDC payment confirmed")).toBeVisible({timeout:30000});
  await expect(delegate.getByRole("link",{name:"Replay this decision"})).toHaveAttribute("href",/hash=0x[0-9a-f]{64}/);

  await payer.getByLabel("Voice or typed instruction").fill("Pay 0.30 USDC");
  await payer.getByRole("button",{name:"Use instruction amount"}).click();
  await payer.getByRole("button",{name:"Review payment",exact:true}).click();
  await payer.getByRole("button",{name:"Copy request for approver"}).click();
  await expect(payer.getByText(/Payment request copied/)).toBeVisible();
  const request=await payer.evaluate(()=>navigator.clipboard.readText());
  const trusted=await withWallet(browser,approver);
  await openAgreement(trusted,account);
  await trusted.getByLabel("Payment request",{exact:true}).fill(request);
  await trusted.getByRole("button",{name:"Review requested payment"}).click();
  await trusted.getByRole("button",{name:"Approve this exact payment"}).click();
  await expect(trusted.getByText(/Exact approval confirmed/)).toBeVisible({timeout:30000});
  await payer.getByRole("button",{name:"Check this payment again"}).click();
  await payer.getByRole("button",{name:"Confirm protected payment",exact:true}).click();
  await expect(payer.getByText("Protected USDC payment confirmed")).toBeVisible({timeout:30000});
  await payer.getByRole("button",{name:"Revoke delegation",exact:true}).click();
  await expect(payer.getByText("Delegation revocation confirmed")).toBeVisible({timeout:30000});

  await payer.getByRole("button",{name:"Read recovery status"}).click();
  await payer.getByLabel("Guardian addresses, separated by spaces").fill(guardian1+" "+guardian2);
  await payer.getByRole("button",{name:"Review guardian configuration in wallet"}).click();
  await expect(payer.getByText("Recovery transaction confirmed.")).toBeVisible({timeout:30000});
  const first=await withWallet(browser,guardian1);
  await openAgreement(first,account);
  await first.getByRole("button",{name:"Read recovery status"}).click();
  await first.getByLabel("Replacement owner").fill(recovered);
  await first.getByLabel("Replacement trusted approver").fill(nextApprover);
  await first.getByRole("button",{name:"Propose these replacements"}).click();
  await first.getByRole("button",{name:"Vote for these replacements"}).click();
  await expect(first.getByText("Recovery transaction confirmed.")).toBeVisible({timeout:30000});
  const second=await withWallet(browser,guardian2);
  await openAgreement(second,account);
  await second.getByRole("button",{name:"Read recovery status"}).click();
  await second.getByRole("button",{name:"Vote for these replacements"}).click();
  await expect(second.getByText("Recovery transaction confirmed.")).toBeVisible({timeout:30000});
  await rpc("evm_increaseTime",[86410]);
  await rpc("evm_mine");
  await second.getByRole("button",{name:"Read recovery status"}).click();
  await second.getByRole("button",{name:"Execute this recovery"}).click();
  await expect(second.getByText(recovered,{exact:true})).toBeVisible({timeout:30000});
  await expect(second.getByText(nextApprover,{exact:true})).toBeVisible();
  const replacement=await withWallet(browser,recovered);
  await openAgreement(replacement,account);
  await replacement.getByRole("button",{name:"Close after expiry"}).click();
  await expect(replacement.getByText("Agreement closed",{exact:true})).toBeVisible({timeout:30000});
});
