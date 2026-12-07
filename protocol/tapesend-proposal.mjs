// Builds the unsigned TapeSend notification proposal from the indexed mainnet Proof events (docs/tapesend-source-events.json).
// Read-only: eth_estimateGas from the circuit holder and fee-oracle reads. Nothing is signed or sent.
//   node protocol/tapesend-proposal.mjs [rpc]
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {readFileSync,writeFileSync} from 'node:fs';
import {TAPESEND,notificationsFor,encodePublic,digestOf,endpointOf,checkGate} from '../frontend/lib/tapesend.ts';

const RPC=process.argv[2]??'https://rpc.xlayer.tech';
const OWNER='0x13f0a2d6D9f5fE9beC60CedF53D2a020Da3A3710',ORACLE='0x420000000000000000000000000000000000000f',MAX_FEE=50_000_000n;
// Smallest set that covers every requested notification once: acceptance, approval required, a verified receipt,
// brake activation, a refusal while latched, brake reset and revocation. The other four receipts are not re-announced.
export const SELECTED=['0xe848731d32','0x5c226b9404','0xb38c56a702','0xdd8fda3842','0x969909c1f8','0x23543b7f64','0xd31a6012b8'];
const cast=(...a)=>execFileSync('cast',a.map(String),{encoding:'utf8'}).trim();
const num=v=>BigInt(String(v).split(/\s/)[0]);
const rpc=async(method,params)=>{const r=await fetch(RPC,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({jsonrpc:'2.0',id:1,method,params})});const j=await r.json();if(j.error)throw Error(j.error.message);return j.result;};

const source=JSON.parse(readFileSync('docs/tapesend-source-events.json','utf8'));
assert.equal(source.accounts[0].address.toLowerCase(),TAPESEND.account.toLowerCase());
const all=notificationsFor(source.items);
const chosen=SELECTED.map(p=>{const n=all.find(x=>x.txHash.startsWith(p));assert.ok(n,'No notification for '+p);return n;});
const to=endpointOf(TAPESEND.account);
const zero='0x'+'0'.repeat(64);
const steps=[];
for(const [i,n] of chosen.entries()){
  const payload=encodePublic(n);
  const data=cast('calldata','send(address,uint256,bytes32,bytes32,bytes)',TAPESEND.processor,'43',to,zero,payload);
  const estimate=BigInt(await rpc('eth_estimateGas',[{from:OWNER,to:TAPESEND.hub,data,value:'0x0'}]));
  const gasLimit=(estimate*150n+99n)/100n; // the first message also initialises the endpoint's inbox counter
  const size=(data.length-2)/2;
  const l1=num(cast('call',ORACLE,'getL1FeeUpperBound(uint256)(uint256)',size+256,'--rpc-url',RPC));
  const op=num(cast('call',ORACLE,'getOperatorFee(uint256)(uint256)',gasLimit,'--rpc-url',RPC));
  steps.push({step:i+1,category:n.category,subject:n.subject,body:n.body,notice:n.key,sourceTx:n.txHash,sourceBlock:n.blockNumber,
    to,ref:zero,payload,digest:digestOf(payload),value:'0',signature:'send(address,uint256,bytes32,bytes32,bytes)',target:TAPESEND.hub,data,
    estimatedGas:String(estimate),gasLimit:String(gasLimit),maxFeePerGasWei:String(MAX_FEE),l1UpperBoundWei:String(l1),operatorFeeWei:String(op),
    maximumWei:String(gasLimit*MAX_FEE+l1+op)});
}
const gate=await checkGate([RPC,'https://xlayer.drpc.org']);
assert.ok(gate.ok,gate.reason);
const head=Number(BigInt(await rpc('eth_blockNumber',[])));
const proposal={kind:'Nweta TapeSend notifications (public, owner-signed)',chainId:196,hub:TAPESEND.hub,acceptedImplementation:TAPESEND.acceptedImplementation,
  acceptedCodeHash:TAPESEND.acceptedCodeHash,sender:{signer:OWNER,processor:TAPESEND.processor,circuitId:43,container:TAPESEND.container},
  recipient:{account:TAPESEND.account,endpoint:to},estimatedAtBlock:head,gate:gate.reports,
  rules:['Public TAP-10 messages (format 2, kind 0); readable by anyone','No value; no change to circuits, containers, ownership, agreement or settlement',
    'One transaction per step from the deployer at the latest nonce','A step already delivered (its digest is in the inbox) is never resent'],
  steps,totals:{transactions:steps.length,estimatedGas:String(steps.reduce((a,s)=>a+BigInt(s.estimatedGas),0n)),gasLimit:String(steps.reduce((a,s)=>a+BigInt(s.gasLimit),0n)),
    maximumTotalWei:String(steps.reduce((a,s)=>a+BigInt(s.maximumWei),0n))}};
writeFileSync('docs/tapesend-proposal.json',JSON.stringify(proposal,null,2)+'\n');
console.log(JSON.stringify({steps:steps.map(s=>[s.step,s.subject,s.estimatedGas,s.maximumWei]),totals:proposal.totals},null,2));
