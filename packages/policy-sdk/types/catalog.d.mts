import type { Circuit, Evaluation, Hex, Numeric } from "./common.mjs";
export type { Circuit } from "./common.mjs";
/** C01: four-input authorization primitive. */
export const authorization: Circuit;
/** Original primitives C01-C16. */
export function originals(): Circuit[];
/** Alternative primitives A01-A08. */
export function alternatives(): Circuit[];
/** Plain-JavaScript reference model used to cross-check netlists. */
export function reference(id: string, values: Record<string, Numeric>, state?: number[]): unknown;
/** Composition specifications for R01-R04 roots. */
export const compositionSpecs: Record<string, unknown>;
/** Compile a composite root (R01-R04) that references registered sub-circuits. */
export function composite(id: string, targets: unknown): Circuit;
/** Simulate a circuit locally with named integer inputs (micro-USDC for amounts). */
export function simulate(c: Circuit, values: Record<string, Numeric>, state?: Hex, resolve?: (id: unknown) => Circuit): Evaluation;
