import Decimal from "decimal.js";import {z} from "zod";export const currencies=["USD","NGN","GBP","EUR","GHS"] as const;
export const quoteSchema=z.object({amount:z.string().regex(/^\d{1,12}(\.\d{1,6})?$/),currency:z.enum(currencies)}).strict();
export function settlement(amount:string,rate:number){if(!/^\d{1,12}(\.\d{1,6})?$/.test(amount)||!Number.isFinite(rate)||rate<=0)throw Error("Invalid rate or amount");const units=new Decimal(amount).div(rate).mul(1000000).floor();if(units.lte(0)||units.gt("1000000000000000"))throw Error("Invalid amount");return units.toFixed(0)}
