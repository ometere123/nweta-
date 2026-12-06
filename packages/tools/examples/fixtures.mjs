// Example agreement terms and intents (exact micro-USDC strings). These mirror the proposed
// small-value demonstration and are illustrative only; they are not a deployed agreement.
export const PAYOUT='0x00000000000000000000000000000000000000c1';
export const TASK='0x'+'11'.repeat(32);
const now=Math.floor(Date.now()/1000);
export const terms={budget:'1000000',cap:'200000',reserve:'100000',approvalThreshold:'100000',allowance:'300000',starts:String(now-60),ends:String(now+3*86400),taskScope:TASK,agentRecipient:PAYOUT};
export const state={balance:'500000',spentToday:'0',agentSpent:'0',accepted:true,revoked:false,brakeLatched:false,repeatWithinHour:false,approved:false,now:String(now)};
export const intents={
  allowed:{recipient:PAYOUT,amount:'30000',task:TASK},
  overCap:{recipient:PAYOUT,amount:'210000',task:TASK},
  wrongRecipient:{recipient:'0x00000000000000000000000000000000000000d1',amount:'30000',task:TASK},
};
