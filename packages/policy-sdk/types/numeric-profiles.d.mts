import type { Numeric } from "./common.mjs";
export const numericProfiles: Readonly<Record<string, { width: number; [key: string]: unknown }>>;
/** Encode raw integer units under a named numeric profile; throws if the value does not fit. */
export function encodeExactAmount(profileName: string, rawUnits: Numeric): number[];
