// Validated configuration and activation preflight. Each capability is reported on its own as
// configured, operational, disabled, missing, awaiting deployment or unavailable. Fails closed:
// an enabled financial capability with missing or invalid configuration is reported as missing
// and must not be treated as active. Never returns a secret value.
import { OFFICIAL_ACCOUNTS } from "./decisions";
import type { Env } from "./env";

/** Canonical d8 mainnet manifest (X Layer 196). Confirmed circuit registrations; see docs/xlayer-stage-three.json. */
export const D8 = {
  chainId: 196,
  processor: "0x57F319CF056F72F48cF1dbb670F2A3DB007Aa355",
  usdc: "0xB6CEceAB302E2E4948951eE7843FC24E92933061",
  usdcDecimals: 6,
  circuits: { duplicateGuard: 38, financialBrake: 39, sumBlock: 40, sum: 41, compare: 42, root: 43 },
  root: { id: 43, inputs: 197, outputs: 2, stateBits: 1 },
} as const;

export type Status = "operational" | "configured" | "disabled" | "missing" | "awaiting-deployment" | "unavailable";
const addr = (v?: string) => !!v && /^0x[0-9a-fA-F]{40}$/.test(v) && !/^0x0{40}$/.test(v);
const https = (v?: string) => { try { return !!v && new URL(v).protocol === "https:"; } catch { return false; } };
const flag = (v?: string) => v === undefined || v === "true" || v === "false";
const positive = (v: string | undefined, max: number) => v === undefined || (/^\d+$/.test(v) && Number(v) >= 1 && Number(v) <= max);

export function validateConfig(env: Env) {
  const errors: string[] = [];
  if (env.CHAIN_ID !== undefined && Number(env.CHAIN_ID) !== D8.chainId) errors.push("CHAIN_ID must be 196");
  if (env.XLAYER_RPC_URL && !https(env.XLAYER_RPC_URL) && !/^http:\/\/127\.0\.0\.1:\d+$/.test(env.XLAYER_RPC_URL)) errors.push("XLAYER_RPC_URL must be https");
  if (env.USDC_ADDRESS && env.USDC_ADDRESS.toLowerCase() !== D8.usdc.toLowerCase()) errors.push("USDC_ADDRESS differs from the reviewed native USDC");
  if (env.TAPEOUT_PROCESSOR_ADDRESS && env.TAPEOUT_PROCESSOR_ADDRESS.toLowerCase() !== D8.processor.toLowerCase()) errors.push("TAPEOUT_PROCESSOR_ADDRESS differs from the verified processor");
  for (const k of ["LIVE_ENABLED", "X402_ENABLED", "DECISION_INDEXER_ENABLED", "LEGACY_TRANSFER_INDEXER"] as const) if (!flag(env[k])) errors.push(`${k} must be true or false`);
  if (!positive(env.INDEXER_CONFIRMATIONS, 256)) errors.push("INDEXER_CONFIRMATIONS must be 1-256");
  if (!positive(env.X402_CONFIRMATIONS, 256)) errors.push("X402_CONFIRMATIONS must be 1-256");
  if (!positive(env.INDEXER_BATCH_SIZE, 100)) errors.push("INDEXER_BATCH_SIZE must be 1-100");
  if (!positive(env.INDEXER_MAX_RANGES, 20)) errors.push("INDEXER_MAX_RANGES must be 1-20");
  if (env.INDEXER_START_BLOCK !== undefined && !/^\d+$/.test(env.INDEXER_START_BLOCK)) errors.push("INDEXER_START_BLOCK must be a block number");
  if (env.X402_PRICE !== undefined && !/^(0|[1-9]\d{0,3})(\.\d{1,6})?$/.test(env.X402_PRICE)) errors.push("X402_PRICE must be decimal USDC with at most 6 places");
  if (env.X402_PRICE !== undefined && Number(env.X402_PRICE) <= 0) errors.push("X402_PRICE must be positive");
  if (env.X402_RESOURCE_URL && !https(env.X402_RESOURCE_URL)) errors.push("X402_RESOURCE_URL must be https");
  for (const k of ["X402_ACCOUNT", "X402_ACTOR", "X402_RECIPIENT"] as const) if (env[k] && !addr(env[k])) errors.push(`${k} must be a non-zero address`);
  if (env.X402_BUYER_TOKEN && !/^[0-9a-f]{64}$/.test(env.X402_BUYER_TOKEN)) errors.push("X402_BUYER_TOKEN must be 64 lowercase hex characters");
  return errors;
}

/** Exact micro-USDC for a validated decimal price ("0.01" -> 10000n). */
export function microUsdc(price: string) {
  const [w, f = ""] = price.split(".");
  return BigInt(w) * 1_000_000n + BigInt((f + "000000").slice(0, 6));
}

export function readiness(env: Env) {
  const errors = validateConfig(env);
  const official = OFFICIAL_ACCOUNTS.length > 0;
  const dbReady = !!(env.SUPABASE_URL && env.SUPABASE_SERVICE_ROLE_KEY);
  const x402Fields = !!(env.X402_RESOURCE_URL && env.X402_PRICE && addr(env.X402_ACCOUNT) && addr(env.X402_ACTOR) && addr(env.X402_RECIPIENT) && env.X402_BUYER_TOKEN);
  const settlementOn = env.LIVE_ENABLED === "true";
  const x402On = env.X402_ENABLED === "true";
  const s = (on: boolean, ok: boolean, awaiting = false): Status => (!on ? "disabled" : awaiting ? "awaiting-deployment" : ok ? "configured" : "missing");
  return {
    valid: errors.length === 0,
    errors,
    capabilities: {
      authentication: (env.PRIVY_APP_ID && env.PRIVY_VERIFICATION_KEY ? "configured" : "missing") as Status,
      database: (dbReady ? "configured" : "missing") as Status,
      transcription: (env.OPENAI_API_KEY ? "configured" : "missing") as Status,
      exchangeRates: (env.OPEN_EXCHANGE_RATES_APP_ID ? "configured" : "missing") as Status,
      mainnetReadOnly: (env.XLAYER_RPC_URL ? "configured" : "missing") as Status,
      agreementAccount: (official ? "configured" : "awaiting-deployment") as Status,
      // Settlement and x402 are never reported operational from a flag alone.
      settlement: s(settlementOn, errors.length === 0 && official, settlementOn && !official),
      x402: s(x402On, errors.length === 0 && x402Fields && dbReady && OFFICIAL_ACCOUNTS.some((a) => a.address.toLowerCase() === env.X402_ACCOUNT?.toLowerCase()), x402On && !official),
      decisionIndexer: s(env.DECISION_INDEXER_ENABLED === "true", dbReady && !!env.XLAYER_RPC_URL && official, env.DECISION_INDEXER_ENABLED === "true" && !official),
      legacyVault: "disabled" as Status,
      accountAbstraction: "disabled" as Status, // BUNDLER_URL / PAYMASTER_URL are not part of the d8 architecture
    },
  };
}
