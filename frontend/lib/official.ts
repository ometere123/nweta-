// Official Nweta agreement accounts. An address is added here only after Stage 3 is deployed,
// verified by `node protocol/stage-three.mjs verify` and recorded in docs/xlayer-mainnet.json.
// Production financial writes are allowed only for these accounts, and only when the on-chain
// runtime matches the reviewed NwetaPolicyAccount bytecode.
export const OFFICIAL_ACCOUNTS:readonly string[]=[];

// Fork testing is compiled in only when NEXT_PUBLIC_ENABLE_FORK_TESTING=true at build time.
// Vercel production never sets it, so a `?rpc=` parameter is ignored there.
export const forkTestingBuild=process.env.NEXT_PUBLIC_ENABLE_FORK_TESTING==="true";
export const MAINNET_RPC="https://rpc.xlayer.tech";
export const isOfficial=(a:string)=>OFFICIAL_ACCOUNTS.some(o=>o.toLowerCase()===a.toLowerCase());
