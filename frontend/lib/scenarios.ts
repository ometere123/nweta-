// Agreement scenarios evaluated by the registered root circuit 43 on X Layer mainnet.
// The plain-language checks are computed here from the same inputs; the decision itself
// comes from the chain, and any disagreement is shown rather than hidden.
export type Values={used:bigint;amount:bigint;allowance:bigint;delegated:bigint;now:bigint;starts:bigint;ends:bigint;seen:bigint;cleared:bigint;violation:bigint;reset:bigint};
export type Scenario={id:string;title:string;who:"person"|"agent";story:string;values:Values;priorBrake:boolean;approvalAbove?:bigint;lesson:string};
export type Check={label:string;pass:boolean;detail:string};

const U=1_000_000n;
export const usdc=(m:bigint)=>{const f=(m%U).toString().padStart(6,"0").replace(/0+$/,"");return (m/U).toString()+(f?"."+f:"")};

export function scenarios(now=BigInt(Math.floor(Date.now()/1000))):Scenario[]{
  const day=86_400n,starts=now-day,ends=now+6n*day;
  const base:Values={used:0n,amount:0n,allowance:2n*U,delegated:1n,now,starts,ends,seen:0n,cleared:0n,violation:0n,reset:0n};
  return [
    {id:"person",who:"person",title:"A person pays within their own terms",story:"Ngozi set herself a weekly allowance of 2 USDC for market purchases. She has spent 0.75 and now pays 0.40 to a trader.",values:{...base,used:750_000n,amount:400_000n},priorBrake:false,lesson:"The same rules protect a person from overspending as protect them from an agent."},
    {id:"agent-ok",who:"agent",title:"An agent pays inside its allowance",story:"A research agent may spend 2 USDC this week on one vendor. It has spent 1.20 and asks to pay 0.50.",values:{...base,used:1_200_000n,amount:500_000n},priorBrake:false,lesson:"Inside the allowance, inside the window, not a repeat: allowed without bothering anyone."},
    {id:"agent-over",who:"agent",title:"An agent tries to exceed its allowance",story:"The same agent has already spent 1.80 USDC and asks to pay another 0.50.",values:{...base,used:1_800_000n,amount:500_000n},priorBrake:false,lesson:"1.80 + 0.50 is 2.30, which is more than 2.00. Amounts are compared to the exact micro-USDC, so a request can’t round its way under the limit."},
    {id:"approval",who:"agent",title:"A payment that needs a human to approve",story:"The agreement says payments above 0.25 USDC need the approver’s signature. The agent asks to pay 0.40.",values:{...base,used:300_000n,amount:400_000n},priorBrake:false,approvalAbove:250_000n,lesson:"The circuit allows it, but the agreement account holds it until the named approver signs that exact payment."},
    {id:"repeat",who:"agent",title:"The same invoice arrives twice",story:"The agent is asked to pay an invoice it has already paid. Nobody has marked it as a genuine repeat.",values:{...base,used:500_000n,amount:300_000n,seen:1n},priorBrake:false,lesson:"Duplicate payments are refused unless the owner explicitly clears them."},
    {id:"brake",who:"agent",title:"A violation pulls the financial brake",story:"The agent tries something the agreement forbids. The account reports a violation with this payment.",values:{...base,used:200_000n,amount:100_000n,violation:1n},priorBrake:false,lesson:"One violation latches the brake. The brake’s memory (a LATCH) stays set after this decision."},
    {id:"brake-held",who:"agent",title:"After the brake: an ordinary payment",story:"The brake was pulled earlier. The agent now asks for a small, otherwise valid payment.",values:{...base,used:200_000n,amount:100_000n},priorBrake:true,lesson:"Even a valid payment is refused while the brake is on. Only the owner’s reset releases it."},
    {id:"expired",who:"agent",title:"Outside the agreed dates",story:"The agreement ended yesterday. The agent asks to pay 0.10 USDC.",values:{...base,used:0n,amount:100_000n,starts:now-8n*day,ends:now-day},priorBrake:false,lesson:"Authority ends when the agreement does. There is nothing to revoke and nothing to forget."},
  ];
}

export function explain(s:Scenario):{checks:Check[];allowed:boolean;brakeAfter:boolean;held:boolean}{
  const v=s.values;
  const blocked=v.violation===1n||(s.priorBrake&&v.reset===0n);
  const checks:Check[]=[
    {label:"Authorised under the agreement",pass:v.delegated===1n,detail:v.delegated===1n?"The payer is named in the agreement.":"The payer is not named in the agreement."},
    {label:"Within the allowance",pass:v.used+v.amount<=v.allowance,detail:`${usdc(v.used)} spent + ${usdc(v.amount)} requested = ${usdc(v.used+v.amount)} of ${usdc(v.allowance)} USDC`},
    {label:"Inside the agreed dates",pass:v.starts<=v.now&&v.now<=v.ends,detail:v.now<v.starts?"The agreement hasn’t started.":v.now>v.ends?"The agreement has ended.":"Today is within the agreement."},
    {label:"Not a repeat payment",pass:v.seen===0n||v.cleared===1n,detail:v.seen===1n?(v.cleared===1n?"A repeat, cleared by the owner.":"This exact payment was already made."):"First time this payment is requested."},
    {label:"Brake is off",pass:!blocked,detail:v.violation===1n?"A violation was reported, so the brake latches now.":s.priorBrake?"The brake was pulled earlier and hasn’t been reset.":"No violation, and the brake is released."},
  ];
  const allowed=checks.every(c=>c.pass);
  return {checks,allowed,brakeAfter:blocked,held:allowed&&s.approvalAbove!==undefined&&v.amount>s.approvalAbove};
}
