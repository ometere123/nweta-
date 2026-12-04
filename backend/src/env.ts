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
  BUNDLER_URL?: string;
  PAYMASTER_URL?: string;
  WEBHOOK_SECRET?: string;
  USDC_ADDRESS?: string;
  INDEXER_START_BLOCK?: string;
  INDEXER_CONFIRMATIONS?: string;
  INDEXER_BATCH_SIZE?: string;
  MAX_BODY_BYTES?: string;
};

export type Context = {
  Bindings: Env;
  Variables: {
    subject: string;
    requestId: string;
  };
};
