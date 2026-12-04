import {defineChain,parseAbi,createPublicClient,http,isAddress} from "viem";
export const chain=defineChain({id:Number(process.env.NEXT_PUBLIC_CHAIN_ID||196),name:"X Layer",nativeCurrency:{name:"OKB",symbol:"OKB",decimals:18},rpcUrls:{default:{http:[process.env.NEXT_PUBLIC_XLAYER_RPC_URL||"https://rpc.xlayer.tech"]}}});
export const client=createPublicClient({chain,transport:http()});
export const factoryAbi=parseAbi(["function accountOf(address) view returns(address)","function createAccount() returns(address)"]);
export const tokenAbi=parseAbi(["function balanceOf(address) view returns(uint256)"]);
export const vaultAbi=parseAbi(["function owner() view returns(address)","function nonce() view returns(uint256)","function execute(address recipient,uint256 amount,uint256 expectedNonce,uint256 deadline)","function preview(address recipient,uint256 amount,uint256 expectedNonce,uint256 deadline) view returns (bool,bool,bool)","function digest(address recipient,uint256 amount,uint256 expectedNonce,uint256 deadline) view returns(bytes32)","function approve(bytes32 payment)","function schedulePolicy(uint128 daily,uint128 single,uint128 threshold,address guardian)","function applyPolicy()","function setTrusted(address recipient,bool trusted)","function dailyLimit() view returns(uint128)","function singleLimit() view returns(uint128)","function guardian() view returns(address)"]);
export const factory=process.env.NEXT_PUBLIC_FACTORY_ADDRESS||"";
export const token=process.env.NEXT_PUBLIC_USDC_ADDRESS||"";
export const liveConfigured=process.env.NEXT_PUBLIC_LIVE_ENABLED==="true"&&!!process.env.NEXT_PUBLIC_PRIVY_APP_ID&&!!process.env.NEXT_PUBLIC_API_URL&&isAddress(factory)&&isAddress(token);
