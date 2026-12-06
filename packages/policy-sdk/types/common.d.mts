export type Address = `0x${string}`;
export type Hex = `0x${string}`;
/** Decimal or integer values accepted by input encoders. Amounts are integer micro-USDC. */
export type Numeric = bigint | number | string;
export type Field = { name: string; width: number };
export type Gate = unknown;
/** A compiled circuit definition: packed NAND/LATCH/REF netlist plus its interface. */
export interface Circuit {
  id: string;
  name: string;
  fields: Field[];
  nIn: number;
  nOut: number;
  nState: number;
  gateCount: number;
  netlist: Hex;
  [key: string]: unknown;
}
export interface Evaluation { output: Hex; state: Hex; [key: string]: unknown }
