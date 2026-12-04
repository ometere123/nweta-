import {isAddress,getAddress,formatUnits,zeroAddress} from "viem";
export type PaymentCode={recipient:`0x${string}`;amount?:string};
export function paymentUri(recipient:string,chainId:number,token:string,units?:bigint){if(!isAddress(recipient)||recipient===zeroAddress||!isAddress(token)||!Number.isSafeInteger(chainId)||chainId<=0)throw Error("Invalid payment details");return units===undefined? "ethereum:"+recipient+"@"+chainId:"ethereum:"+token+"@"+chainId+"/transfer?address="+recipient+"&uint256="+units.toString()}
export function parsePaymentCode(raw:string,chainId:number,token:string):PaymentCode{
const input=raw.trim();if(input.length>512)throw Error("Payment code too long");if(isAddress(input)&&input!==zeroAddress)return {recipient:getAddress(input)};
const m=input.match(/^ethereum:(?:pay-)?(0x[0-9a-fA-F]{40})@(\d+)(?:\/(transfer))?(?:\?([^#]*))?$/);
if(!m||Number(m[2])!==chainId)throw Error("Unsupported payment code or network.");
if(!m[3]){if(m[4]||!isAddress(m[1])||m[1]===zeroAddress)throw Error("Invalid recipient code.");return {recipient:getAddress(m[1])}}
if(m[1].toLowerCase()!==token.toLowerCase())throw Error("Unsupported settlement asset.");const q=new URLSearchParams(m[4]);const a=q.get("address"),n=q.get("uint256");if(Array.from(q.keys()).length!==2||!a||!isAddress(a)||a===zeroAddress||!n||!/^\d{1,16}$/.test(n)||BigInt(n)<=0n||BigInt(n)>1000000000000000n)throw Error("Invalid token payment request.");return {recipient:getAddress(a),amount:formatUnits(BigInt(n),6)}
}