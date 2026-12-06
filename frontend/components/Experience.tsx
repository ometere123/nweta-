"use client";
import {PrivyProvider,usePrivy,useWallets} from "@privy-io/react-auth";
import {useState,useEffect,useMemo} from "react";
import {createWalletClient,custom,zeroAddress,type Address} from "viem";
import {Screen} from "./experience/Screen";
import {demo,disabled,type Session,type WalletInfo} from "./experience/model";
import {chain,client,factory,factoryAbi,vaultAbi} from "../lib/chain";
import {capabilities,privyAppId} from "../lib/capabilities";

// Sign-in is wrapped whenever Privy is configured. Settlement is a separate capability:
// nothing here deploys a contract, funds a wallet or sends a transaction on sign-in.
export function Experience({route}:{route:string}){
  if(!capabilities.authentication)return <Screen route={route} session={demo}/>;
  return <PrivyProvider appId={privyAppId} config={{
    defaultChain:chain,supportedChains:[chain],loginMethods:["email","wallet"],
    appearance:{theme:"light",accentColor:"#682B35",landingHeader:"Sign in to Nweta",walletChainType:"ethereum-only"},
    embeddedWallets:{ethereum:{createOnLogin:"users-without-wallets"}},
  }}><Authenticated route={route}/></PrivyProvider>;
}

const parseChain=(id?:string)=>{const n=Number(String(id||"").split(":").pop());return Number.isFinite(n)&&n>0?n:undefined};

function Authenticated({route}:{route:string}){
  const {ready,authenticated,user,login,logout,getAccessToken,connectWallet}=usePrivy();
  const {wallets,ready:walletsReady}=useWallets();
  const list:WalletInfo[]=useMemo(()=>wallets.map(w=>({address:w.address as Address,kind:w.walletClientType==="privy"?"embedded":"external",chainId:parseChain(w.chainId),connector:w.walletClientType})),[wallets]);
  const primary=list.find(w=>w.kind==="external")||list.find(w=>w.kind==="embedded");
  const signer=wallets.find(w=>w.address===primary?.address);
  const address=authenticated?primary?.address:undefined;
  const [vault,setVault]=useState<Address>();
  // Legacy vault lookup runs only when the legacy path is explicitly enabled for development.
  useEffect(()=>{let active=true;setVault(undefined);if(capabilities.legacyVault&&address)client.readContract({address:factory as Address,abi:factoryAbi,functionName:"accountOf",args:[address]}).then((a:Address)=>{if(active&&a!==zeroAddress)setVault(a)}).catch(()=>{});return()=>{active=false}},[address]);
  async function execute(target:Address,abi:readonly any[],method:string,args:readonly unknown[]){
    if(!capabilities.legacyVault)throw Error("Payments are not enabled yet. Nothing was sent.");
    if(!signer||!address)throw Error("Connect a wallet first");
    await signer.switchChain(chain.id);
    const wc=createWalletClient({account:address,chain,transport:custom(await signer.getEthereumProvider())});
    const simulation=await client.simulateContract({address:target,abi,functionName:method,args,account:address} as any);
    const hash=await wc.writeContract(simulation.request as any);
    const receipt=await client.waitForTransactionReceipt({hash});
    if(receipt.status!=="success")throw Error("Transaction reverted");
    return hash;
  }
  const live=capabilities.legacyVault;
  const session:Session={
    auth:true,signedIn:ready&&authenticated,ready:ready&&(!authenticated||walletsReady),email:user?.email?.address,
    wallet:authenticated?primary:undefined,wallets:authenticated?list:[],
    login:()=>login(),logout:()=>void logout(),connectWallet:()=>connectWallet(),
    switchNetwork:async(a)=>{const w=wallets.find(x=>x.address===a);if(!w)throw Error("Wallet not connected");await w.switchChain(chain.id)},
    disconnectWallet:async(a)=>{const w=wallets.find(x=>x.address===a);if(!w)throw Error("Wallet not connected");if(w.walletClientType==="privy")throw Error("Your Nweta sign-in wallet stays with your account; sign out instead.");w.disconnect()},
    access:getAccessToken,live,address,vault,
    approvePayment:live?async(v,d)=>{const owner=await client.readContract({address:v,abi:vaultAbi,functionName:"owner"});const registered=await client.readContract({address:factory as Address,abi:factoryAbi,functionName:"accountOf",args:[owner]});if(registered.toLowerCase()!==v.toLowerCase())throw Error("Not a registered Nweta account");const g=await client.readContract({address:v,abi:vaultAbi,functionName:"guardian"});if(!address||g.toLowerCase()!==address.toLowerCase())throw Error("You are not this account’s trusted approver");return execute(v,vaultAbi,"approve",[d])}:disabled,
    provision:live?async()=>{await execute(factory as Address,factoryAbi,"createAccount",[]);const a=await client.readContract({address:factory as Address,abi:factoryAbi,functionName:"accountOf",args:[address!]});setVault(a)}:disabled,
    send:live?async(to,amount,nonce,deadline)=>{if(!vault)throw Error("Create your protected account");return execute(vault,vaultAbi,"execute",[to,amount,nonce,deadline])}:disabled,
    recover:live?async(target,method,args)=>{if(!await client.readContract({address:factory as Address,abi:factoryAbi,functionName:"isAccount",args:[target]}))throw Error("Not a registered Nweta account");return execute(target,vaultAbi,method,args)}:disabled,
    write:live?async(method,args)=>{if(!vault)throw Error("Create your protected account");return execute(vault,vaultAbi,method,args)}:disabled,
  };
  return <Screen key={address||"signed-out"} route={route} session={session}/>;
}
