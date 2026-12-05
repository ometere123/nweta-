export function createHostedSeller(env: {
  XLAYER_RPC_URL?: string;
  SUPABASE_URL?: string;
  SUPABASE_SERVICE_ROLE_KEY?: string;
  X402_RESOURCE_URL?: string;
  X402_ACCOUNT?: string;
  X402_ACTOR?: string;
  X402_RECIPIENT?: string;
  X402_PRICE?: string;
  X402_BUYER_TOKEN?: string;
  X402_CONFIRMATIONS?: string;
},options:{verifyAttribution(proof:{actor:`0x${string}`;message:string;signature:`0x${string}`}):Promise<boolean>}): (request: Request) => Promise<Response>;
