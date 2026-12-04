import Decimal from "decimal.js";
export const demoRates:Record<string,number>={USD:1,NGN:1350,GBP:0.78,EUR:0.92,GHS:12};
export function toUnits(amount:string,rate:number):bigint{if(!/^\d+(\.\d{1,6})?$/.test(amount)||!Number.isFinite(rate)||rate<=0)throw new Error("Invalid amount or rate");const n=new Decimal(amount).div(rate).mul(1000000).floor();if(n.lte(0)||n.gt("1000000000000000"))throw new Error("Amount outside supported range");return BigInt(n.toFixed(0))}
export function format(amount:number,currency:string){return new Intl.NumberFormat("en",{style:"currency",currency}).format(amount)}
