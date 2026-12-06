"use client";
// One signer list for every financial surface: Privy embedded wallets, Privy-linked external
// wallets and an injected browser wallet. Each option yields an EIP-1193 provider already on
// X Layer (chain 196). No key ever leaves the wallet; nothing here signs on its own.
import {createContext,useContext,useEffect,useMemo,useState,type ReactNode} from "react";
import {PrivyProvider,usePrivy,useWallets} from "@privy-io/react-auth";
import type {Address,EIP1193Provider} from "viem";
import {chain} from "../../lib/chain";
import {capabilities,privyAppId} from "../../lib/capabilities";

export type SignerOption={address:Address;kind:"embedded"|"external"|"injected";label:string;provider:()=>Promise<EIP1193Provider>};
type Ctx={signers:SignerOption[];authenticated:boolean;ready:boolean;login?:()=>void};
const WalletContext=createContext<Ctx>({signers:[],authenticated:false,ready:true});
export const useSigners=()=>useContext(WalletContext);

export const privyConfig={
  defaultChain:chain,supportedChains:[chain],loginMethods:["email","wallet"] as ("email"|"wallet")[],
  appearance:{theme:"light" as const,accentColor:"#682B35" as `#${string}`,landingHeader:"Sign in to Nweta",walletChainType:"ethereum-only" as const},
  embeddedWallets:{ethereum:{createOnLogin:"users-without-wallets" as const}},
};

const short=(a:string)=>a.slice(0,6)+"…"+a.slice(-4);
type Eth=EIP1193Provider&{isMetaMask?:boolean};

async function onXLayer(provider:EIP1193Provider){
  const id=await provider.request({method:"eth_chainId"});
  if(parseInt(id,16)===196)return provider;
  try{await provider.request({method:"wallet_switchEthereumChain",params:[{chainId:"0xc4"}]});}
  catch{throw Error("Switch this wallet to X Layer (chain 196) and try again.");}
  if(parseInt(await provider.request({method:"eth_chainId"}),16)!==196)throw Error("The wallet is not on X Layer (chain 196).");
  return provider;
}

function useInjected():SignerOption[]{
  const [accounts,setAccounts]=useState<Address[]>([]);
  useEffect(()=>{const eth=(window as Window&{ethereum?:Eth}).ethereum;if(!eth)return;
    eth.request({method:"eth_accounts"}).then((a:unknown)=>setAccounts(a as Address[])).catch(()=>{});},[]);
  const eth=typeof window!=="undefined"?(window as Window&{ethereum?:Eth}).ethereum:undefined;
  if(!eth)return [];
  const connect=async()=>{await eth.request({method:"eth_requestAccounts"});return onXLayer(eth);};
  if(!accounts.length)return [{address:"0x0000000000000000000000000000000000000000",kind:"injected",label:"Connect a browser wallet",provider:connect}];
  return accounts.map(address=>({address,kind:"injected",label:`Browser wallet ${short(address)}`,provider:connect}));
}

function PrivyBridge({children}:{children:ReactNode}){
  const {ready,authenticated,login}=usePrivy();
  const {wallets}=useWallets();
  const injected=useInjected();
  const signers=useMemo(()=>{
    const fromPrivy:SignerOption[]=wallets.map(w=>({address:w.address as Address,kind:w.walletClientType==="privy"?"embedded":"external",
      label:`${w.walletClientType==="privy"?"Nweta account wallet":"Linked wallet"} ${short(w.address)}`,
      provider:async()=>{await w.switchChain(196);return onXLayer(await w.getEthereumProvider() as EIP1193Provider);}}));
    const seen=new Set(fromPrivy.map(s=>s.address.toLowerCase()));
    return [...fromPrivy,...injected.filter(s=>!seen.has(s.address.toLowerCase()))];
  },[wallets,injected]);
  return <WalletContext.Provider value={{signers,authenticated,ready,login}}>{children}</WalletContext.Provider>;
}
function InjectedOnly({children}:{children:ReactNode}){
  const signers=useInjected();
  return <WalletContext.Provider value={{signers,authenticated:false,ready:true}}>{children}</WalletContext.Provider>;
}

export function WalletProvider({children}:{children:ReactNode}){
  if(!capabilities.authentication)return <InjectedOnly>{children}</InjectedOnly>;
  return <PrivyProvider appId={privyAppId} config={privyConfig}><PrivyBridge>{children}</PrivyBridge></PrivyProvider>;
}

/** Explicit signer choice. Calls onPick with the chosen address and its X Layer provider. */
export function SignerPicker({onPick,busy,role}:{onPick:(address:Address,provider:EIP1193Provider)=>void|Promise<void>;busy?:boolean;role:string}){
  const {signers,authenticated,login,ready}=useSigners();
  const [err,setErr]=useState("");
  const pick=async(s:SignerOption)=>{setErr("");try{const p=await s.provider();
    const [a]=await p.request({method:"eth_accounts"}) as Address[];
    const address=s.kind==="injected"?a:s.address;
    if(!address)throw Error("The wallet returned no account.");
    await onPick(address,p);}catch(e){setErr(e instanceof Error?e.message.split("\n")[0]:"Wallet connection failed")}};
  return <div className="signer-picker" role="group" aria-label={`Choose the ${role} wallet`}>
    {signers.map(s=><button key={s.kind+s.address} type="button" className="secondary" disabled={busy} onClick={()=>void pick(s)}>{s.label}</button>)}
    {!authenticated&&login&&ready&&<button type="button" className="secondary" disabled={busy} onClick={login}>Sign in to use your Nweta wallet</button>}
    {!signers.length&&!login&&<p className="muted">No wallet found. Install a browser wallet, or use the headless CLI.</p>}
    {err&&<p className="error-box" role="alert">{err}</p>}
  </div>;
}
