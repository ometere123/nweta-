import {Builder, encodeInputs, evaluate, uint} from './netlist.mjs';
const w=32,t=32,f=(...x)=>x, money=(...keys)=>keys.map(k=>[k,w]);
const rules=[
 ['C02','Transaction cap',money('amount','cap'),(b,i)=>[b.le(i.amount,i.cap)],v=>[v.amount<=v.cap]],
 ['C03','Cumulative budget',money('spent','amount','limit'),(b,i)=>[b.le(b.add(i.spent,i.amount),[...i.limit,0])],v=>[v.spent+v.amount<=v.limit]],
 ['C04','Protected reserve',money('balance','amount','reserve'),(b,i)=>[b.le(b.add(i.amount,i.reserve),[...i.balance,0])],v=>[v.amount+v.reserve<=v.balance]],
 ['C05','Recipient guard',f(['known',1],['cooled',1],...money('amount','trial')),(b,i)=>[b.and(i.known[0],b.or(i.cooled[0],b.le(i.amount,i.trial)))],v=>[v.known===1n&&(v.cooled===1n||v.amount<=v.trial)]],
 ['C06','Approval quorum',f(...money('amount','threshold'),['votes',8],['required',4]),(b,i)=>{let n=Array(4).fill(0);for(const x of i.votes)n=b.add(n,[x,0,0,0]).slice(0,4);return [b.or(b.le(i.amount,i.threshold),b.and(b.any(i.required),b.le(i.required,n)))];},v=>[v.amount<=v.threshold||(v.required>0n&&BigInt(v.votes.toString(2).replace(/0/g,'').length)>=v.required)]],
 ['C07','Duplicate guard',f(['seen',1],['cleared',1]),(b,i)=>[b.or(b.not(i.seen[0]),i.cleared[0])],v=>[v.seen===0n||v.cleared===1n]],
 ['C08','Financial brake',f(['violation',1],['reset',1]),(b,i)=>{const l=b.latch();const next=b.or(i.violation[0],b.and(l.q,b.not(i.reset[0])));l.wire(next);return [b.not(next)];},(v,s)=>{const next=Number(v.violation===1n||(s[0]===1&&v.reset===0n));return {out:[!next],state:[next]};}],
 ['C09','Cooling off',f(['now',t],['ready',t]),(b,i)=>[b.le(i.ready,i.now)],v=>[v.now>=v.ready]],
 ['C10','Milestone release',f(['attested',1],['accepted',1],['released',1],...money('amount','maximum')),(b,i)=>[b.all([i.attested[0],i.accepted[0],b.not(i.released[0]),b.le(i.amount,i.maximum)])],v=>[v.attested===1n&&v.accepted===1n&&v.released===0n&&v.amount<=v.maximum]],
 ['C11','Agreement lifecycle',f(['accept',1],['close',1]),(b,i)=>{const a=b.latch(),c=b.latch();const closed=b.or(c.q,i.close[0]);const active=b.and(b.or(a.q,i.accept[0]),b.not(closed));a.wire(active);c.wire(closed);return [active,closed];},(v,s)=>{const closed=Number(s[1]||v.close===1n),active=Number((s[0]||v.accept===1n)&&!closed);return {out:[active,closed],state:[active,closed]};}],
 ['C12','Agent allowance',f(...money('used','amount','allowance'),['delegated',1]),(b,i)=>[b.and(i.delegated[0],b.le(b.add(i.used,i.amount),[...i.allowance,0]))],v=>[v.delegated===1n&&v.used+v.amount<=v.allowance]],
 ['C13','Delegation expiry',f(['now',t],['starts',t],['ends',t]),(b,i)=>[b.and(b.le(i.starts,i.now),b.le(i.now,i.ends))],v=>[v.starts<=v.now&&v.now<=v.ends]],
 ['C14','Recurring payment',f(['now',t],['last',t],['interval',t]),(b,i)=>[b.and(b.any(i.interval),b.le(b.add(i.last,i.interval),[...i.now,0]))],v=>[v.interval>0n&&v.last+v.interval<=v.now]],
 // Fixed denominator 256, shares 0..256. This is a binary fraction, not basis points.
 ['C15','Revenue split',f(['amount',w],['share',9]),(b,i)=>{const valid=b.le(i.share,b.constant(256,9));return [...b.mul(i.amount,i.share).slice(8,40).map(x=>b.and(x,valid)),valid];},v=>{const valid=v.share<=256n,x=valid?v.amount*v.share/256n:0n;return [...Array.from({length:32},(_,i)=>Number((x>>BigInt(i))&1n)),valid];}],
 ['C16','Conditional release',f(['condition',1],['consent',1],['expired',1],['closed',1]),(b,i)=>[b.all([i.condition[0],i.consent[0],b.not(i.expired[0]),b.not(i.closed[0])])],v=>[v.condition===1n&&v.consent===1n&&v.expired===0n&&v.closed===0n]],
 ['A01','Rolling budget',money('currentBucket','previousBucket','amount','limit'),(b,i)=>[b.le(b.add(b.add(i.currentBucket,i.previousBucket),[...i.amount,0]),[...i.limit,0,0])],v=>[v.currentBucket+v.previousBucket+v.amount<=v.limit]],
 ['A02','Strict recipient guard',f(['known',1],['cooled',1]),(b,i)=>[b.and(i.known[0],i.cooled[0])],v=>[v.known===1n&&v.cooled===1n]],
 ['A03','Weighted quorum',f(['votes',4],['weight0',4],['weight1',4],['weight2',4],['weight3',4],['required',6]),(b,i)=>{let n=Array(6).fill(0);for(let k=0;k<4;k++)n=b.add(n,[...i['weight'+k].map(x=>b.and(x,i.votes[k])),0,0]).slice(0,6);return [b.and(b.any(i.required),b.le(i.required,n))];},v=>[v.required>0n&&[0,1,2,3].reduce((n,k)=>n+((v.votes>>BigInt(k))&1n)*v['weight'+k],0n)>=v.required]],
 ['A04','Two-strike brake',f(['violation',1],['reset',1]),(b,i)=>{const first=b.latch(),closed=b.latch();const blocked=b.or(b.and(closed.q,b.not(i.reset[0])),b.and(first.q,i.violation[0]));const seen=b.or(i.violation[0],b.and(first.q,b.not(i.reset[0])));first.wire(seen);closed.wire(blocked);return [b.not(b.or(blocked,i.violation[0]))];},(v,s)=>{const blocked=Number((s[1]&&v.reset===0n)||(s[0]&&v.violation===1n)),seen=Number(v.violation===1n||(s[0]&&v.reset===0n));return {out:[!(blocked||v.violation===1n)],state:[seen,blocked]};}],
 ['A05','Percentage reserve',f(...money('balance','amount','initial'),['share',9]),(b,i)=>{const valid=b.le(i.share,b.constant(256,9));const r=b.mul(i.initial,i.share);return [b.and(valid,b.le(b.add(i.amount,r.slice(8,40)),[...i.balance,0]))];},v=>[v.share<=256n&&v.amount+v.initial*v.share/256n<=v.balance]],
 ['A06','Task allowance',f(...money('used','amount','allowance'),['taskMatched',1],['delegated',1]),(b,i)=>[b.all([i.taskMatched[0],i.delegated[0],b.le(b.add(i.used,i.amount),[...i.allowance,0])])],v=>[v.taskMatched===1n&&v.delegated===1n&&v.used+v.amount<=v.allowance]],
 ['A07','Sequential milestones',f(['previousReleased',1],['attested',1],['accepted',1],['released',1]),(b,i)=>[b.all([i.previousReleased[0],i.attested[0],i.accepted[0],b.not(i.released[0])])],v=>[v.previousReleased===1n&&v.attested===1n&&v.accepted===1n&&v.released===0n]],
 ['A08','Tiered distribution',f(...money('amount','threshold'),['lowShare',9],['highShare',9]),(b,i)=>{const low=b.le(i.amount,i.threshold),share=i.lowShare.map((x,k)=>b.mux(low,x,i.highShare[k])),valid=b.le(share,b.constant(256,9));return [...b.mul(i.amount,share).slice(8,40).map(x=>b.and(x,valid)),valid];},v=>{const share=v.amount<=v.threshold?v.lowShare:v.highShare,valid=share<=256n,x=valid?v.amount*share/256n:0n;return [...Array.from({length:32},(_,i)=>Number((x>>BigInt(i))&1n)),valid];}]
];
export const authorization={id:'C01',name:'Authorization',fields:f(['authenticated',1],['within_limits',1],['guardian_required',1],['guardian_approved',1]),nIn:4,nOut:1,nState:0,gateCount:6,netlist:'0x00000005000005000000040000060000000200000300000008000008000000070000090000000a00000a'};
export function originals(){return [authorization,...rules.filter(r=>r[0][0]==='C').map(build)];}
export function alternatives(){return rules.filter(r=>r[0][0]==='A').map(build);}
function build([id,name,fields,fn]){const b=new Builder(fields);return {...b.finish(id,fn(b,b.inputs)),name};}
export function reference(id,values,state=[]){
  const r=rules.find(x=>x[0]===id),fields=id==='C01'?authorization.fields:r?.[2];if(!fields)throw Error('unknown rule');
  const v=Object.fromEntries(fields.map(([k,n])=>[k,uint(values[k],n)]));
  if(id==='C01')return {out:[v.authenticated===1n&&v.within_limits===1n&&(v.guardian_required===0n||v.guardian_approved===1n)],state:[]};
  const result=r[4](v,state);return Array.isArray(result)?{out:result,state:[]}:result;
}
// A01 uses a conservative two-bucket window (not an exact sliding window). The caller
// must maintain authenticated bucket totals and rotate them; it never estimates them.
export const compositionSpecs={
 R01:['C03','C04','C05','C06'],
 R02:['C12','C13','C07','C08'],
 R03:['C11','C06','C10','C16'],
 R04:['C03','C04','C06','C15']
};
export function composite(id,targets){
 const keys=compositionSpecs[id];if(!keys)throw Error('unknown composition');
 const catalog=new Map([...originals(),...alternatives()].map(c=>[c.id,c]));
 const children=keys.map(k=>{const c=catalog.get(k),t=targets[k];if(!t||t.netlist!==c.netlist||t.nIn!==c.nIn||t.nOut!==c.nOut||t.nState!==c.nState||t.gateCount!==c.gateCount)throw Error('unverified child metadata '+k);return {...c,...t,rule:k};});
 const fields=children.flatMap(c=>c.fields.map(([k,n])=>[c.rule+'.'+k,n]));const b=new Builder(fields);
 const out=children.map(c=>b.ref(c,c.fields.flatMap(([k])=>b.inputs[c.rule+'.'+k])));
 // R04 distribution output is carried alongside authorization; R03 closed bit is not a pass bit.
 const pass=b.all(out.map((x,i)=>children[i].rule==='C15'?x[32]:x[0]));
 return {...b.finish(id,id==='R04'?[pass,...out[3].slice(0,32)]:[pass]),children:children.map(({rule,processor,id})=>({rule,processor,id}))};
}
export function simulate(c,values,state,resolve){return evaluate(c,encodeInputs(c.fields,values),state,resolve);}
