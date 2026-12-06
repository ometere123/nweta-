import type {Address,Hex} from "viem";

/**
 * A session separates three things:
 *  - `auth`: sign-in is available (Privy configured). `signedIn` says whether the user is.
 *  - `wallet`: the connected address and its network; connecting never funds or deploys anything.
 *  - `live`: real settlement through the legacy vault path. False in production until Stage 3.
 */
export type WalletInfo={address:Address;kind:"embedded"|"external";chainId?:number;connector?:string};
export type Session={
  auth:boolean;signedIn:boolean;ready:boolean;email?:string;wallet?:WalletInfo;wallets:WalletInfo[];
  login:()=>void;logout:()=>void;connectWallet:()=>void;switchNetwork:(address:Address)=>Promise<void>;disconnectWallet:(address:Address)=>Promise<void>;
  access:()=>Promise<string|null>;
  live:boolean;address?:Address;vault?:Address;
  approvePayment:(vault:Address,digest:Hex)=>Promise<Hex>;provision:()=>Promise<void>;send:(to:Address,amount:bigint,nonce:bigint,deadline:bigint)=>Promise<Hex>;write:(method:string,args:readonly unknown[])=>Promise<Hex>;recover:(vault:Address,method:"scheduleRecovery"|"approveRecovery"|"executeRecovery",args:readonly unknown[])=>Promise<Hex>;
};
export type Item={id:string;recipient:string;amount:string;status:string;hash?:string};
export type Contact={name:string;address:string};
export type Data={displayName?:string;currency:string;language:string;large:boolean;audio:boolean;balance:number;limit:number;single:number;spent:number;guardian:string;contacts:Contact[];items:Item[]};

export const initial:Data={currency:"NGN",language:"en",large:false,audio:false,balance:150,limit:100,single:50,spent:0,guardian:"",contacts:[{name:"Amara",address:"0x1111111111111111111111111111111111111111"},{name:"Chidi",address:"0x2222222222222222222222222222222222222222"}],items:[]};
export const disabled=async()=>{throw Error("Payments are not enabled yet. Nothing was sent.")};
export const demo:Session={auth:false,signedIn:false,ready:true,wallets:[],login:()=>{},logout:()=>{},connectWallet:()=>{},switchNetwork:disabled,disconnectWallet:disabled,access:async()=>null,live:false,approvePayment:disabled,provision:disabled,send:disabled,write:disabled,recover:disabled};
