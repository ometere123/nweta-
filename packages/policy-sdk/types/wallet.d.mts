import type { Address, Hex } from "./common.mjs";
/** Ethereum Keccak-256. */
export function keccak256(data: Uint8Array | string): Uint8Array & { toString(encoding?: "hex"): string };
/** Address for a 32-byte secp256k1 private key (EIP-55 checksummed). */
export function addressOf(privateKey: Uint8Array): Address;
export function checksum(address: string): Address;
export interface Keystore { version: 3; id: string; address: string; crypto: Record<string, unknown> }
/** New encrypted Web3 Secret Storage v3 keystore (scrypt, AES-128-CTR). The plaintext key is discarded. */
export function createKeystore(password: string, options?: { kdf?: { n: number; r: number; p: number; dklen: 32 } }): { address: Address; keystore: Keystore };
/** Decrypt in memory for the caller's own signer. Never log the result. */
export function decryptKeystore(keystore: Keystore, password: string): Hex;
/** Public address recorded in a keystore (no passphrase needed). */
export function keystoreAddress(keystore: Keystore): Address;
