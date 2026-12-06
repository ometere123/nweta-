#!/usr/bin/env node
// Produce a self-contained DeWEB-ready browser application from the actual tested source.
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
const root=new URL('./',import.meta.url);
const source=['netlist.mjs','catalog.mjs','flagship.mjs','rpc.mjs'].map(file=>readFileSync(new URL(file,root),'utf8').replace(/^import .*;\r?\n/gm,'').replace(/\bexport /g,'')).join('\n');
const page=`<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light"><title>Nweta Proof — Financial policy laboratory</title><style>
*{box-sizing:border-box}body{margin:0;background:#f7f1e7;color:#25201d;font:18px/1.6 system-ui,sans-serif}main{max-width:900px;margin:auto;padding:32px 20px 70px}header{border-bottom:1px solid #cfc1b4;padding:16px 0;display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap}h1,h2{font-family:Georgia,serif;line-height:1.15}h1{font-size:clamp(2.5rem,7vw,4.5rem);font-weight:400;margin:24px 0}h2{font-size:1.6rem}a{color:#682b35}label{display:block;margin:12px 0 4px;font-weight:600}input,select,button,textarea{font:inherit;min-height:48px;border-radius:3px;border:1px solid #675c54;padding:9px 12px;max-width:100%}input,select,textarea{width:100%;background:#fffbf5;color:#25201d}button{background:#682b35;color:#fff;cursor:pointer;margin:8px 5px 8px 0}button:disabled{opacity:.55}button:focus-visible,input:focus-visible,select:focus-visible,textarea:focus-visible,a:focus-visible{outline:3px solid #243cb5;outline-offset:3px}.rule{border-top:1px solid #cfc1b4;padding:20px 0}.grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(215px,1fr));gap:8px 16px}.muted{color:#675c54}.proof{background:#fffbf5;border:1px solid #cfc1b4;padding:16px;white-space:pre-wrap;overflow-wrap:anywhere}small{display:block}.brand{color:#682b35;font-size:30px;font-family:Georgia,serif}.bad{color:#9e2833}footer{border-top:1px solid #cfc1b4;margin-top:32px;padding-top:12px}</style>
<main><header><span class="brand">Nweta</span><span class="muted">Policy laboratory</span></header><h1>Money on your terms</h1><p>Explore financial computation for people, agents and developers. Enter exact unsigned integers, simulate the selected circuit, and optionally compare it with a registered TapeOut circuit on X Layer.</p><p><strong>Demonstration only.</strong> No wallet connection, no payments, no personal information. A local result is not mainnet evidence.</p><section class="rule"><h2>Policy Library and Studio</h2><label for="policy-search">Find a circuit</label><input id="policy-search" type="search"><label for="policy">Circuit design</label><select id="policy"></select><p id="shape" class="muted"></p><div id="fields" class="grid"></div><div id="stateArea"><label for="prior">Prior state (packed hex)</label><input id="prior" value="0x"></div><button id="sim">Run local simulation</button><button id="speak">Read the result aloud</button></section><section class="rule"><h2>Verify a registered primitive</h2><p>Registered d8 circuits on X Layer: 38 duplicate guard, 39 financial brake, 40 sum block, 41 sum, 42 compare, 43 root. Enter the processor and circuit ID from a confirmed receipt. Nweta compares shape and exact netlist before calling eval or step at a pinned block. A mismatch is an error, not a simulated success.</p><label for="processor">Processor address</label><input id="processor" value="0x57F319CF056F72F48cF1dbb670F2A3DB007Aa355" autocomplete="off"><label for="cid">Actual circuit ID</label><input id="cid" inputmode="numeric" autocomplete="off"><button id="live">Verify on X Layer</button><p id="status" role="status" aria-live="polite"></p></section><section class="rule"><h2>Decision evidence</h2><div class="proof" id="result" role="status" aria-live="polite">No evaluation yet.</div><button id="copy">Copy evidence</button></section><footer>All inputs are public if submitted to the RPC. Do not enter confidential data. <a href="https://github.com/ometere123/nweta-">View source</a> · <a href="https://www.npmjs.com/package/@nweta/policy-sdk">@nweta/policy-sdk</a> · <a href="https://github.com/TapeOutProtocol/TAPs/blob/main/TAPs/TAP-02.md">TAP-02</a></footer></main>
<script type="module">${source}
const el=id=>document.getElementById(id),select=el('policy');
const localProcessor='0x00000000000000000000000000000000000000aa';
const logical=[...originals(),...alternatives()];
const bindings=Object.fromEntries([...logical,...Object.values(flagshipPrimitives())]
  .map((c,i)=>[c.id,{...c,processor:localProcessor,id:String(i+1)}]));
const byId=new Map(Object.values(bindings).map(c=>[c.id,c]));
const resolve=(cpu,id)=>cpu===localProcessor?byId.get(id):undefined;
const flagship=flagshipRoot({compare:bindings.Compare32,sum:bindings.SumLimit32,repeat:bindings.C07,brake:bindings.C08});
const catalog=[...logical,
  ...Object.keys(compositionSpecs).map(id=>({...composite(id,bindings),name:'Native REF policy composition',template:true})),
  {...flagshipPrimitives().compare,name:'Exact 32-bit comparator'},
  {...flagshipPrimitives().sum,name:'Exact 32-bit sum limit'},
  {...flagship,name:'Shared agreement policy and brake',template:true},
];
function list(){
 const current=select.value,query=el('policy-search').value.trim().toLowerCase();
 select.replaceChildren();
 for(const circuit of catalog.filter(item=>(item.id+' '+item.name).toLowerCase().includes(query))){
  const option=document.createElement('option');option.value=circuit.id;option.textContent=circuit.id+' � '+circuit.name;select.append(option);
 }
 if([...select.options].some(option=>option.value===current))select.value=current;
 render();
}
let c,latest=null;const status=msg=>el('status').textContent=msg;
function render(){c=catalog.find(c=>c.id===select.value);el('fields').replaceChildren();el('sim').disabled=!c;el('live').disabled=!c||Boolean(c.template);
if(!c){el('shape').textContent='No circuits match your search.';el('stateArea').hidden=true;latest=null;return;}
el('shape').textContent=(c.template?'Local REF template � ':'Local circuit � ')+c.nIn+' input bits · '+c.nOut+' output bits · '+c.nState+' state bits · '+c.gateCount+' gates';el('fields').replaceChildren();for(const [name,n] of c.fields){const wrap=document.createElement('div'),l=document.createElement('label'),i=document.createElement('input');l.htmlFor=i.id='field-'+name;l.textContent=name.replaceAll('_',' ')+' ('+n+' bits)';i.value='0';i.inputMode='numeric';wrap.append(l,i);el('fields').append(wrap);}el('prior').value=pack(Array(c.nState).fill(0));el('stateArea').hidden=!c.nState;latest=null;el('result').textContent='No evaluation yet.';status('');}
select.onchange=render;el('policy-search').oninput=list;list();
function run(){const values=Object.fromEntries(c.fields.map(([k])=>[k,el('field-'+k).value]));const input=encodeInputs(c.fields,values),prior=el('prior').value;const r=evaluate(c,input,prior,resolve);latest={rule:c.id,source:'local simulation',input,prior,...r};el('result').textContent=JSON.stringify(latest,null,2);return latest;}
el('sim').onclick=()=>{try{run();status('Local simulation complete.');}catch(e){status(e.message);}};
el('live').onclick=async()=>{el('live').disabled=true;try{const expected=c,local=run(),id=el('cid').value;if(!/^[0-9]+$/.test(id))throw Error('Actual numeric circuit ID required');status('Reading X Layer…');const r=await new TapeRpc().verify(el('processor').value,id,expected,local.input,local.prior);if(select.value!==expected.id)throw Error('Policy changed; retry');latest={...local,...r,source:'X Layer RPC read',matches:r.output===local.output&&r.state===local.state};el('result').textContent=JSON.stringify(latest,null,2);status(latest.matches?'On-chain output matches local result.':'Mismatch — do not authorize payment.');}catch(e){status('Verification failed: '+e.message);}finally{el('live').disabled=!c||Boolean(c.template);}};
el('copy').onclick=async()=>{try{if(!latest)throw Error('Evaluate a policy first');await navigator.clipboard.writeText(JSON.stringify(latest,null,2));status('Evidence copied.');}catch(e){status(e.message);}};
el('speak').onclick=()=>{if(!latest){status('Evaluate a policy first');return;}if(!('speechSynthesis' in window)){status('Speech output unavailable.');return;}speechSynthesis.cancel();speechSynthesis.speak(new SpeechSynthesisUtterance('Circuit '+latest.rule+'. Output '+latest.output+'. '+latest.source));};
</script></html>`;
const receiptForm = `<section class="rule"><h2>Replay a payment receipt</h2>
<p>Use a trusted policy account and its transaction hash. Replay reads end-of-block contract state.</p>
<form id="receipt-form"><label for="receipt-account">Policy account address</label><input id="receipt-account" required>
<label for="receipt-hash">Transaction hash</label><input id="receipt-hash" required><button>Replay receipt</button></form>
<pre class="proof" id="receipt-result" role="status" aria-live="polite"></pre></section>`;
const receiptScript = `
const receiptParams=new URLSearchParams(location.search);
for(const [name,size] of [['account',40],['hash',64]]){
 const value=receiptParams.get(name);
 if(value&&value.length===size+2&&/^0x[0-9a-f]+$/i.test(value))
  document.getElementById('receipt-'+name).value=value;
}
document.getElementById('receipt-form').onsubmit=async event=>{
 event.preventDefault();
 const button=event.currentTarget.querySelector('button'), result=document.getElementById('receipt-result');
 button.disabled=true;result.textContent='Reading X Layer receipt…';
 try {
  const evidence=await new TapeRpc().replayDecision(document.getElementById('receipt-hash').value.trim(),document.getElementById('receipt-account').value.trim());
  const summary=(evidence.paid?'The account recorded a permitted payment.':'The account recorded a denial.')+
   ' '+(evidence.allMatch?'All recorded vectors reproduced.':'One or more recorded vectors differed.');
  result.textContent=summary+'\\n\\n'+JSON.stringify(evidence,null,2);
 } catch(error) {result.textContent='Replay unavailable: '+error.message;}
 finally {button.disabled=false;}
};`;
const publishedPage = page.replace('/tree/protocol-v2','/tree/main')
  .replace('</main>',receiptForm+'</main>')
  .replace('</script>',receiptScript+'</script>');
mkdirSync(new URL('../frontend/public/protocol/',root),{recursive:true});mkdirSync(new URL('../deweb/',root),{recursive:true});writeFileSync(new URL('../frontend/public/protocol/index.html',root),publishedPage);writeFileSync(new URL('../deweb/index.html',root),publishedPage);
console.log('Generated self-contained protocol laboratory and DeWEB candidate.');
