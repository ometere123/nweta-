"use client";
// Wallets you control, with their X Layer balances, and a no-broadcast signing check that
// proves a wallet can sign the d8 agreement's approve(Intent, actor) on chain 196.
import {useEffect,useState} from "react";
import {encodeFunctionData,formatUnits,parseAbi,parseTransaction,recoverTransactionAddress,type Address,type Hex} from "viem";
import {chain,client} from "../../lib/chain";
import {useSigners,type SignerOption} from "./Wallets";

const USDC=(process.env.NEXT_PUBLIC_USDC_ADDRESS||"0xB6CEceAB302E2E4948951eE7843FC24E92933061") as Address;
const erc20=parseAbi(["function balanceOf(address) view returns (uint256)"]);
const approveAbi=parseAbi(["function approve((address recipient,uint32 amount,uint64 nonce,uint64 deadline,bytes32 task) p,address actor)"]);
// Unreachable transaction nonce: a signed check can never be included, even if someone broadcast it.
export const CHECK_NONCE=4_000_000_000;
const explorer=(a:string)=>"https://www.okx.com/web3/explorer/xlayer/address/"+a;
const kindLabel:Record<SignerOption["kind"],string>={embedded:"Nweta account wallet (Privy embedded)",external:"Linked external wallet",injected:"Browser wallet"};

type Balances={okb?:string;usdc?:string;error?:string};

export function signingCheckRequest(from:Address,to:Address){
  const data=encodeFunctionData({abi:approveAbi,functionName:"approve",
    args:[{recipient:to,amount:10000,nonce:0n,deadline:0n,task:("0x"+"00".repeat(32)) as Hex},from]});
  return {from,to,data,chainId:"0xc4",nonce:"0x"+CHECK_NONCE.toString(16),gas:"0x30d40",maxFeePerGas:"0x2faf080",maxPriorityFeePerGas:"0x1",value:"0x0",type:"0x2"};
}

/** Verify a signed check without broadcasting: exact chain, target, calldata, nonce and signer. */
export async function verifySignedCheck(raw:Hex,from:Address,to:Address){
  const tx=parseTransaction(raw);
  const signer=await recoverTransactionAddress({serializedTransaction:raw as never});
  const expected=signingCheckRequest(from,to).data;
  if(tx.chainId!==196)throw Error("Signed for chain "+tx.chainId+", not X Layer 196");
  if(tx.to?.toLowerCase()!==to.toLowerCase())throw Error("Signed for a different contract");
  if(tx.data!==expected)throw Error("Signed calldata differs from approve(Intent, actor)");
  if(tx.nonce!==CHECK_NONCE)throw Error("Unexpected nonce in the signed check");
  if(signer.toLowerCase()!==from.toLowerCase())throw Error("Recovered signer "+signer+" is not the selected wallet");
  return {signer,chainId:tx.chainId,selector:expected.slice(0,10)};
}

export function WalletList({selected,onSelect}:{selected?:Address;onSelect?:(a:Address)=>void}){
  const {signers,authenticated,ready}=useSigners();
  const [balances,setBalances]=useState<Record<string,Balances>>({});
  const [copied,setCopied]=useState("");
  const [check,setCheck]=useState<Record<string,string>>({});
  const real=signers.filter(s=>!/^0x0{40}$/.test(s.address));
  useEffect(()=>{let active=true;
    for(const s of real)Promise.all([client.getBalance({address:s.address}),client.readContract({address:USDC,abi:erc20,functionName:"balanceOf",args:[s.address]})])
      .then(([okb,usdc])=>{if(active)setBalances(b=>({...b,[s.address]:{okb:formatUnits(okb,18),usdc:formatUnits(usdc,6)}}));})
      .catch(()=>{if(active)setBalances(b=>({...b,[s.address]:{error:"Balance unavailable"}}));});
    return ()=>{active=false};
  // eslint-disable-next-line react-hooks/exhaustive-deps
  },[real.map(s=>s.address).join()]);
  async function runCheck(s:SignerOption){
    setCheck(c=>({...c,[s.address]:"Waiting for your wallet. This signs only; nothing is sent."}));
    try{
      const provider=await s.provider();
      const target=(process.env.NEXT_PUBLIC_SHARED_POLICY_ACCOUNT||"0x2749000000000000000000000000000000000000") as Address;
      const raw=await provider.request({method:"eth_signTransaction" as never,params:[signingCheckRequest(s.address,target)] as never}) as Hex;
      const r=await verifySignedCheck(raw,s.address,target);
      setCheck(c=>({...c,[s.address]:`Passed: ${r.signer} signed approve(Intent, actor) for chain ${r.chainId}. Not broadcast.`}));
    }catch(e){
      const m=e instanceof Error?e.message.split("\n")[0]:"Signing check failed";
      setCheck(c=>({...c,[s.address]:/not supported|unsupported|does not exist|-32601/i.test(m)?"This wallet does not offer sign-only transactions. It can still approve by sending the transaction itself.":"Failed: "+m}));
    }
  }
  if(!ready)return <p role="status">Loading wallets…</p>;
  return <>
    {real.length?<ul className="rows wallet-list">{real.map(s=>{const b=balances[s.address];const isSel=selected?.toLowerCase()===s.address.toLowerCase();
      return <li key={s.kind+s.address} className="row wallet-row">
        <span><strong>{kindLabel[s.kind]}</strong>{isSel&&<small className="badge"> Selected signer</small>}
          <span className="mono break">{s.address}</span>
          <small>Network: X Layer ({chain.id}) · OKB {b?.okb??"…"} · USDC {b?.usdc??"…"}{b?.error?" · "+b.error:""}</small>
          {check[s.address]&&<small role="status">{check[s.address]}</small>}</span>
        <span className="row-actions">
          <button type="button" className="secondary small" onClick={()=>void navigator.clipboard.writeText(s.address).then(()=>{setCopied(s.address);setTimeout(()=>setCopied(""),2000);})}>{copied===s.address?"Copied":"Copy address"}</button>
          <a className="secondary-link" href={explorer(s.address)} target="_blank" rel="noreferrer">Explorer</a>
          {onSelect&&<button type="button" className="secondary small" onClick={()=>onSelect(s.address)}>Use for signing</button>}
          <button type="button" className="secondary small" onClick={()=>void runCheck(s)}>Check approval signing</button>
        </span></li>;})}</ul>
      :<p className="empty">{authenticated?"Your Nweta wallet is being prepared.":"No wallet connected."}</p>}
    <dl className="roles">
      <dt>Your wallet</dt><dd>Signs as the owner or approver. Holds a little OKB for network fees.</dd>
      <dt>Agent signer</dt><dd>The agent's own encrypted key, created with the Nweta CLI. Holds OKB for gas only, and never signs in here.</dd>
      <dt>Protected agreement account</dt><dd>The contract that holds spendable USDC and enforces the terms on every payment.</dd>
      <dt>Payout recipient</dt><dd>Receives agent payments. Needs no funds.</dd>
    </dl>
    <p className="muted">Nweta never shows or asks for a private key or recovery phrase, and never funds a wallet automatically. The approval check signs a transaction with an unreachable nonce and does not send it.</p>
  </>;
}
