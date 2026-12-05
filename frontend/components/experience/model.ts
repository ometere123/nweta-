import type {Address,Hex} from "viem";

export type Session={approvePayment:(vault:Address,digest:Hex)=>Promise<Hex>;live:boolean;ready:boolean;address?:Address;vault?:Address;login:()=>void;logout:()=>void;provision:()=>Promise<void>;send:(to:Address,amount:bigint,nonce:bigint,deadline:bigint)=>Promise<Hex>;write:(method:string,args:readonly unknown[])=>Promise<Hex>;recover:(vault:Address,method:"scheduleRecovery"|"approveRecovery"|"executeRecovery",args:readonly unknown[])=>Promise<Hex>;access:()=>Promise<string|null>};
export type Item={id:string;recipient:string;amount:string;status:string;hash?:string};
export type Contact={name:string;address:string};
export type Data={displayName?:string;currency:string;language:string;large:boolean;audio:boolean;balance:number;limit:number;single:number;spent:number;guardian:string;contacts:Contact[];items:Item[]};

export const initial:Data={currency:"NGN",language:"en",large:false,audio:false,balance:150,limit:100,single:50,spent:0,guardian:"",contacts:[{name:"Amara",address:"0x1111111111111111111111111111111111111111"},{name:"Chidi",address:"0x2222222222222222222222222222222222222222"}],items:[]};
export const disabled=async()=>{throw Error("Live payments are not configured")};
export const demo:Session={approvePayment:disabled,live:false,ready:true,login:()=>{},logout:()=>{},provision:disabled,send:disabled,write:disabled,recover:disabled,access:async()=>null};
