import type { Circuit, Evaluation, Field, Hex, Numeric } from "./common.mjs";
export type { Circuit, Evaluation, Field, Hex } from "./common.mjs";
/** Hard bounds enforced by the encoder and evaluator. */
export const LIMITS: Readonly<{ pins: number; gates: number; state: number; depth: number }>;
export function hex(bytes: ArrayLike<number>): Hex;
export function bytes(hex: string): Uint8Array;
export function uint(value: Numeric, width: number): number[];
/** Pack bits (least-significant first) into 0x-hex. */
export function pack(bits: ArrayLike<number>): Hex;
/** Unpack n bits from 0x-hex; throws if the length does not match. */
export function unpack(hex: string, n: number): number[];
/** Encode named integer values for a circuit's input fields. */
export function encodeInputs(fields: Field[], values: Record<string, Numeric>): Hex;
/** Netlist builder used by the catalog compiler. */
export class Builder { constructor(...args: unknown[]); [key: string]: unknown }
/** Evaluate a packed netlist locally. `resolve` supplies REF sub-circuits. */
export function evaluate(c: Circuit, input: Hex, state?: Hex, resolve?: (id: unknown) => Circuit, depth?: number, budget?: { left: number }): Evaluation;
