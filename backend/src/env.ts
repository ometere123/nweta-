export type Env = {
  ALLOWED_ORIGIN: string;
  PRIVY_APP_ID?: string;
  PRIVY_VERIFICATION_KEY?: string;
  SUPABASE_URL?: string;
  SUPABASE_SERVICE_ROLE_KEY?: string;
  OPENAI_API_KEY?: string;
  OPEN_EXCHANGE_RATES_APP_ID?: string;
  XLAYER_RPC_URL?: string;
  TAPEOUT_PROCESSOR_ADDRESS?: string;
  TAPEOUT_CIRCUIT_ID?: string;
  CHAIN_ID: string;
  LIVE_ENABLED?: string;
  // Cloudflare Workers rate-limiting binding (shared across isolates); optional locally.
  PUBLIC_LIMITER?: { limit(options: { key: string }): Promise<{ success: boolean }> };
  // Durable Object namespace for strict per-client rate limiting (free plan, SQLite class).
  LIMITER?: unknown;
  /** Legacy ERC-4337 path only; never enabled by LIVE_ENABLED. */
  ACCOUNT_ABSTRACTION_ENABLED?: string;
  BUNDLER_URL?: string;
  PAYMASTER_URL?: string;
  WEBHOOK_SECRET?: string;
  USDC_ADDRESS?: string;
  INDEXER_START_BLOCK?: string;
  INDEXER_CONFIRMATIONS?: string;
  INDEXER_BATCH_SIZE?: string;
  /** d8 Proof explorer indexer (decision-indexer.ts). Off until a verified official account exists. */
  DECISION_INDEXER_ENABLED?: string;
  /** Dedicated indexing-only bearer token (64 hex) shared with Supabase Vault for the cron POST. */
  INDEXER_RUN_TOKEN?: string;
  INDEXER_MAX_RANGES?: string;
  /** Legacy factory-vault USDC transfer indexer (indexer.ts). Not part of the d8 architecture. */
  LEGACY_TRANSFER_INDEXER?: string;
  USDC_DECIMALS?: string;
  MAX_BODY_BYTES?: string;
  X402_ENABLED?: string;
  X402_RESOURCE_URL?: string;
  X402_ACCOUNT?: string;
  X402_ACTOR?: string;
  X402_RECIPIENT?: string;
  X402_PRICE?: string;
  X402_BUYER_TOKEN?: string;
  X402_CONFIRMATIONS?: string;
};

export type Context = {
  Bindings: Env;
  Variables: {
    subject: string;
    requestId: string;
  };
};
