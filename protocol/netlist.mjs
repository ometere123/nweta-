// SPDX-License-Identifier: MIT
// TAP-02 bounded builder and independent bytecode interpreter. All integers are BigInt.
export const LIMITS = Object.freeze({ pins: 1024, gates: 20000, state: 64, depth: 8 });
export const hex = a => '0x'+Array.from(a,x=>x.toString(16).padStart(2,'0')).join('');
export function bytes(h) {
  if(typeof h!=='string'||!/^0x(?:[0-9a-fA-F]{2})*$/.test(h)) throw Error('invalid hex');
  return Uint8Array.from(h.slice(2).match(/../g)||[],x=>parseInt(x,16));
}
export function uint(v,n) {
  if(typeof v==='number'&&!Number.isSafeInteger(v)) throw Error('unsafe number');
  if(typeof v==='string'&&!/^(0|[1-9][0-9]*)$/.test(v)) throw Error('invalid integer');
  if(!['number','bigint','string','boolean'].includes(typeof v)) throw Error('missing integer');
  const x=BigInt(v); if(x<0n||x>=1n<<BigInt(n)) throw Error('integer out of range'); return x;
}
export function pack(bits) {
  const a=new Uint8Array(Math.ceil(bits.length/8));
  bits.forEach((b,i)=>{if(b!==0&&b!==1&&b!==false&&b!==true)throw Error('invalid bit');if(b)a[i>>3]|=1<<(i&7);});return hex(a);
}
export function unpack(h,n) {
  const a=bytes(h);if(a.length!==Math.ceil(n/8)||(n%8&&a.length&&a[a.length-1]>> (n%8)))throw Error('noncanonical vector');
  return Array.from({length:n},(_,i)=>(a[i>>3]>>(i&7))&1);
}
export function encodeInputs(fields,values) {
  if(Object.keys(values).length!==fields.length)throw Error('unexpected or missing input');
  return pack(fields.flatMap(([key,n])=>{const x=uint(values[key],n);return Array.from({length:n},(_,i)=>Number((x>>BigInt(i))&1n));}));
}
const be=(x,n)=>{x=uint(x,n*8);return Array.from({length:n},(_,i)=>Number((x>>BigInt(8*(n-i-1)))&255n));};
export class Builder {
  constructor(fields){
    this.fields=fields;this.inputs={};this.records=[];this.nIn=0;this.nState=0;this.gates=0;
    this.nandSignals = new Map();
    for(const [key,n] of fields){if(!Number.isInteger(n)||n<1||Object.hasOwn(this.inputs,key))throw Error('invalid field');this.inputs[key]=Array.from({length:n},(_,i)=>2+this.nIn+i);this.nIn+=n;}
    if(this.nIn>LIMITS.pins)throw Error('too many pins');this.next=2+this.nIn;
  }
  nand(a,b){
    if([a,b].some(x=>!Number.isInteger(x)||x<0||x>=this.next))throw Error('bad signal');
    if (a === 0 || b === 0) return 1;
    if (a === 1 && b === 1) return 0;
    if (a === 1) a = b;
    if (b === 1) b = a;
    if (a > b) [a,b] = [b,a];
    const key = `${a}:${b}`;
    if (this.nandSignals.has(key)) return this.nandSignals.get(key);
    const output = this.emitNand(a,b);
    this.nandSignals.set(key,output);
    return output;
  }
  emitNand(a,b){
    this.records.push([0,...be(a,3),...be(b,3)]);
    this.gates++;
    return this.next++;
  }
  not(a){return this.nand(a,a);}
  and(a,b){return this.not(this.nand(a,b));}
  or(a,b){return this.nand(this.not(a),this.not(b));}
  xor(a,b){if(a===b)return 0;if(a===0||b===0)return a||b;const t=this.nand(a,b);return this.nand(this.nand(a,t),this.nand(b,t));}
  mux(sel,a,b){return this.or(this.and(sel,a),this.and(this.not(sel),b));}
  all(xs){return xs.reduce((a,b)=>this.and(a,b),1);}
  any(xs){return xs.reduce((a,b)=>this.or(a,b),0);}
  eq(a,b){if(a.length!==b.length)throw Error('width');return this.all(a.map((x,i)=>this.not(this.xor(x,b[i]))));}
  le(a,b){
    if(a.length!==b.length)throw Error('width');
    let ok=1;
    for(let i=0;i<a.length;i++){
      const invertedA=this.not(a[i]);
      // Majority of !a, b and the lower bits' comparison result.
      ok=this.nand(this.nand(invertedA,b[i]),this.nand(this.or(invertedA,b[i]),ok));
    }
    return ok;
  }
  add(a,b){
    if(a.length!==b.length)throw Error('width');
    let carry=0;
    const out=[];
    for(let i=0;i<a.length;i++){
      const propagate=this.xor(a[i],b[i]);
      out.push(this.xor(propagate,carry));
      carry=this.nand(this.nand(a[i],b[i]),this.nand(propagate,carry));
    }
    return [...out,carry];
  }
  constant(x,n){x=uint(x,n);return Array.from({length:n},(_,i)=>Number((x>>BigInt(i))&1n));}
  mul(a,b){const n=a.length+b.length;let out=Array(n).fill(0);for(let j=0;j<b.length;j++){const row=Array(n).fill(0);for(let i=0;i<a.length;i++)row[i+j]=this.and(a[i],b[j]);out=this.add(out,row).slice(0,n);}return out;}
  latch(){const idx=this.records.length;this.records.push(null);this.gates++;this.nState++;const q=this.next++;return {q,wire:d=>{if(this.records[idx]!==null)throw Error('already wired');this.records[idx]=[1,...be(d,3)];}};}
  ref(target,signals){if(signals.length!==target.nIn||target.nIn>255||target.nOut>255||signals.some(x=>x<0||x>=this.next))throw Error('bad REF');const address=bytes(target.processor);if(address.length!==20)throw Error('bad processor');this.records.push([2,...address,...be(target.id,8),target.nIn,target.nOut,...signals.flatMap(x=>be(x,3))]);this.gates+=target.gateCount;this.nState+=target.nState;const out=Array.from({length:target.nOut},(_,i)=>this.next+i);this.next+=out.length;return out;}
  finish(id,outputs){
    if(!outputs.length||outputs.length>LIMITS.pins)throw Error('outputs');
    if (outputs.some(x=>!Number.isInteger(x)||x<0||x>=this.next))throw Error('bad output signal');
    // TAP-02 reads trailing signals. Emit a fresh ordered output bank even
    // when a result is constant or shared by several outputs.
    const copies=outputs.map(x=>this.not(x));copies.forEach(x=>this.emitNand(x,x));
    if(this.records.some(x=>x===null)||this.gates>LIMITS.gates||this.nState>LIMITS.state)throw Error('resource bounds');
    return {id,fields:this.fields,nIn:this.nIn,nOut:outputs.length,nState:this.nState,gateCount:this.gates,netlist:hex(this.records.flat())};
  }
}
export function evaluate(c,input,state='0x',resolve=()=>{throw Error('unresolved REF')},depth=0,budget={left:LIMITS.gates}) {
  if(depth>LIMITS.depth||!Number.isInteger(c.nIn)||!Number.isInteger(c.nOut)||!Number.isInteger(c.nState)||c.nIn<0||c.nOut<1||c.nState<0||c.nIn>LIMITS.pins||c.nOut>LIMITS.pins||c.nState>LIMITS.state)throw Error('shape bounds');
  const raw=bytes(c.netlist);if(raw.length>LIMITS.gates*800)throw Error('byte bound');
  const s=[0,1,...unpack(input,c.nIn)], old=unpack(state,c.nState), ns=[], latches=[];let p=0,st=0,g=0;
  function read(n){if(p+n>raw.length)throw Error('truncated record');let v=0n;for(let i=0;i<n;i++)v=(v<<8n)|BigInt(raw[p++]);return v;}
  const num=n=>Number(read(n)); const signal=i=>{if(i>=s.length)throw Error('forward reference');return s[i];};
  while(p<raw.length){if(--budget.left<0)throw Error('evaluation budget');const op=num(1);
    if(op===0){const a=num(3),b=num(3);s.push(1-(signal(a)&signal(b)));g++;}
    else if(op===1){const d=num(3);if(st>=old.length)throw Error('state mismatch');s.push(old[st]);latches.push([st,d]);ns[st++]=0;g++;}
    else if(op===2){if(p+20>raw.length)throw Error('truncated REF');const cpu=hex(raw.slice(p,p+20));p+=20;const id=read(8).toString(),ni=num(1),no=num(1);const child=resolve(cpu,id);if(!child||child.nIn!==ni||child.nOut!==no||st+child.nState>old.length)throw Error('REF shape');const pins=Array.from({length:ni},()=>signal(num(3)));const r=evaluate(child,pack(pins),pack(old.slice(st,st+child.nState)),resolve,depth+1,budget);s.push(...unpack(r.output,no));ns.push(...unpack(r.state,child.nState));st+=child.nState;g+=child.gateCount;}
    else throw Error('unknown opcode');
  }
  if(st!==c.nState||g!==c.gateCount||s.length<2+c.nIn+c.nOut)throw Error('metadata mismatch');
  for(const [i,d] of latches){if(d>=s.length)throw Error('latch reference');ns[i]=s[d];}
  return {output:pack(s.slice(-c.nOut)),state:pack(ns)};
}
