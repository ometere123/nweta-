import { isAddress } from "viem";

// Each capability is configured and reported on its own. Signing in never depends on
// settlement readiness, and settlement never turns on as a side effect of signing in.
const env = {
  privy: process.env.NEXT_PUBLIC_PRIVY_APP_ID || "",
  api: process.env.NEXT_PUBLIC_API_URL || "",
  live: process.env.NEXT_PUBLIC_LIVE_ENABLED === "true",
  legacyFactory: process.env.NEXT_PUBLIC_FACTORY_ADDRESS || "",
  token: process.env.NEXT_PUBLIC_USDC_ADDRESS || "",
  agreementAccount: process.env.NEXT_PUBLIC_SHARED_POLICY_ACCOUNT || "",
};

export const capabilities = {
  /** Privy sign-in, sign-up and session restoration. */
  authentication: Boolean(env.privy),
  /** Privy-created wallet for users without one; never funded automatically. */
  embeddedWallet: Boolean(env.privy),
  /** Browser-extension and WalletConnect-style wallets via Privy. */
  externalWallet: Boolean(env.privy),
  /** Profile, contacts, preferences and drafts through the Nweta API (needs the database). */
  api: Boolean(env.api),
  /** Read-only X Layer mainnet circuit evaluation (no wallet, no funds). */
  mainnetReadOnly: Boolean(env.api),
  /** A verified d8 agreement account exists (Stage 3). Not set until receipts are verified. */
  agreementAccount: isAddress(env.agreementAccount),
  /** Real USDC settlement. Requires explicit live mode and a verified agreement account. */
  settlement: env.live && isAddress(env.token) && isAddress(env.agreementAccount),
  /**
   * The earlier factory "vault" path. Kept for local development only and labelled as legacy;
   * it is never the d8 agreement account and is never enabled by sign-in.
   */
  legacyVault: env.live && isAddress(env.legacyFactory) && isAddress(env.token) && process.env.NEXT_PUBLIC_LEGACY_VAULT === "true",
} as const;

export const privyAppId = env.privy;
export const apiUrl = env.api.replace(/\/$/, "");

export type ServerCapabilities = { authentication: boolean; database: boolean; transcription: boolean; mainnetReadOnly: boolean; settlement: boolean; x402: boolean; strictRateLimit: boolean };

export async function serverCapabilities(signal?: AbortSignal): Promise<ServerCapabilities | null> {
  if (!apiUrl) return null;
  try {
    const response = await fetch(apiUrl + "/health", { signal });
    if (!response.ok) return null;
    return (await response.json()).capabilities ?? null;
  } catch {
    return null;
  }
}
