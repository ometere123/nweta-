#!/usr/bin/env node
// Clean-environment acceptance test for the four @nweta packages, run inside a directory where
// they were installed from npm (or from local tarballs):  node scripts/test-packages.mjs <dir>
// Uses only disposable keystores. Network: X Layer public RPC and the hosted Nweta MCP server.
import {spawnSync,spawn} from 'node:child_process';
import {mkdtempSync,rmSync,writeFileSync,readFileSync,statSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';

const dir=process.argv[2];if(!dir)throw Error('usage: test-packages.mjs <install dir>');
let failed=0;const ok=(name,cond,detail='')=>{console.log((cond?'PASS ':'FAIL ')+name+(cond?'':' :: '+String(detail).slice(0,400)));if(!cond)failed++;};
const bin=n=>join(dir,'node_modules','.bin',n+(process.platform==='win32'?'.cmd':''));
const run=(n,args,env={})=>spawnSync(bin(n),args,{cwd:dir,encoding:'utf8',shell:process.platform==='win32',env:{...process.env,...env},timeout:120000});

// 1. Every SDK entry point imports, with its exports.
const probe=`
const m=['','/catalog','/netlist','/numeric-profiles','/rpc','/registered','/agreement','/intent','/wallet','/x402','/x402-hosted'];
const out={};for(const s of m){const x=await import('@nweta/policy-sdk'+s);out[s||'.']=Object.keys(x).length;}
const {originals}=await import('@nweta/policy-sdk/catalog');const {simulate}=await import('@nweta/policy-sdk/catalog');
const c=originals().find(c=>c.id==='C02');out.sim=simulate(c,{amount:40000000n,cap:50000000n},'0x').output;
const {encodeExecute}=await import('@nweta/policy-sdk/intent');out.enc=encodeExecute({recipient:'0x00000000000000000000000000000000000000c1',amount:'30000',nonce:'7',deadline:'1700000000',task:'0x'+'11'.repeat(32)}).slice(0,10);
const t=await import('@nweta/tools');const o=await import('@nweta/tools/openai');const l=await import('@nweta/tools/langgraph');
out.tools=[Object.keys(t).length,Object.keys(o).length,Object.keys(l).length];
const r=await import('@nweta/policy-sdk/registered');out.live=(await r.evaluateRegistered(39,'0x01','0x00')).nextState;
console.log(JSON.stringify(out));`;
writeFileSync(join(dir,'probe.mjs'),probe);
const p=spawnSync(process.execPath,['probe.mjs'],{cwd:dir,encoding:'utf8',timeout:120000});
let probed={};try{probed=JSON.parse(p.stdout);}catch{}
ok('all 11 SDK entry points import',Object.keys(probed).filter(k=>k.startsWith('.')||k.startsWith('/')).length===11,p.stderr);
ok('local simulation from the installed SDK',probed.sim!==undefined,p.stderr);
ok('payment intent encoding from the installed SDK',probed.enc==='0x77427b49',probed.enc);
ok('tools entry points import (index, openai, langgraph)',Array.isArray(probed.tools)&&probed.tools.every(n=>n>0),p.stderr);
ok('read-only mainnet evaluation of circuit 39 from the installed SDK',probed.live==='0x01',p.stderr);

// 2. Type declarations resolve for every export under NodeNext.
writeFileSync(join(dir,'types.mts'),`import {Nweta,amountUnits} from '@nweta/policy-sdk';
import {inspectAgreement} from '@nweta/policy-sdk/agreement';import {preparePayment} from '@nweta/policy-sdk/intent';
import {evaluateRegistered,REGISTERED} from '@nweta/policy-sdk/registered';import {createKeystore} from '@nweta/policy-sdk/wallet';
import {TapeRpc} from '@nweta/policy-sdk/rpc';import {discoverOffer} from '@nweta/policy-sdk/x402';import {simulate} from '@nweta/policy-sdk/catalog';
import {connectNweta,policyGatedSigner} from '@nweta/tools';import {createPolicyAgent} from '@nweta/tools/openai';import {buildPolicyGraph} from '@nweta/tools/langgraph';
const n:bigint=amountUnits('0.01');const g:number=REGISTERED[43].gateCount;
export {Nweta,inspectAgreement,preparePayment,evaluateRegistered,createKeystore,TapeRpc,discoverOffer,simulate,connectNweta,policyGatedSigner,createPolicyAgent,buildPolicyGraph,n,g};`);
writeFileSync(join(dir,'tsconfig.json'),JSON.stringify({compilerOptions:{module:'NodeNext',moduleResolution:'NodeNext',target:'ES2022',strict:true,noEmit:true,skipLibCheck:false,types:[]},files:['types.mts']}));
const tsc=spawnSync('npx',['-y','-p','typescript@5.9','tsc','-p','.'],{cwd:dir,encoding:'utf8',shell:true,timeout:180000});
ok('TypeScript declarations type-check under NodeNext (strict, skipLibCheck false)',tsc.status===0,tsc.stdout+tsc.stderr);

// 3. The nweta binary.
let r=run('nweta',['circuits']);ok('nweta circuits',r.status===0&&JSON.parse(r.stdout).circuits.root===43,r.stderr);
r=run('nweta',['list']);ok('nweta list (24 primitives)',r.status===0&&JSON.parse(r.stdout).length===24,r.stderr);
writeFileSync(join(dir,'sim.json'),'{"amount":40000000,"cap":50000000}');
r=spawnSync(process.execPath,[join(dir,'node_modules','@nweta','cli','cli.mjs'),'simulate','C02',readFileSync(join(dir,'sim.json'),'utf8')],{cwd:dir,encoding:'utf8'});
ok('nweta simulate C02',r.status===0&&/local simulation/.test(r.stdout),r.stderr);
const ks=mkdtempSync(join(tmpdir(),'nweta-ks-'));
r=run('nweta',['wallet','create','--out',ks],{NWETA_KEYSTORE_PASSWORD:'disposable-test-pass-123'});
let created={};try{created=JSON.parse(r.stdout);}catch{}
ok('nweta wallet create prints only the public address',r.status===0&&/^0x[0-9a-fA-F]{40}$/.test(created.address)&&!/"(privateKey|ciphertext)"/.test(r.stdout),r.stderr);
if(created.keystore){
  r=run('nweta',['wallet','address',created.keystore]);ok('nweta wallet address reads the keystore',r.stdout.trim()===created.address,r.stderr);
  if(process.platform!=='win32')ok('keystore file mode 0600',(statSync(created.keystore).mode&0o777)===0o600);
  r=run('nweta',['balance',created.address]);ok('nweta balance (chain 196, OKB and USDC)',r.status===0&&JSON.parse(r.stdout).chainId===196,r.stderr);
  r=run('nweta',['gas-plan',created.address,'--payments','3']);ok('nweta gas-plan',r.status===0&&Number(JSON.parse(r.stdout).requiredOkb)>0,r.stderr);
}
rmSync(ks,{recursive:true,force:true});
r=run('nweta',['inspect','0x57F319CF056F72F48cF1dbb670F2A3DB007Aa355']);ok('nweta inspect refuses a non-agreement contract',r.status!==0,r.stdout);

// 4. The nweta-mcp stdio server.
const mcp=await new Promise(res=>{const c=spawn(bin('nweta-mcp'),[],{cwd:dir,shell:process.platform==='win32'});let out='';
  c.stdout.on('data',d=>{out+=d;if(out.trim().split('\n').length>=4){c.kill();res(out);}});setTimeout(()=>{c.kill();res(out);},60000);
  c.stdin.write(['{"jsonrpc":"2.0","id":1,"method":"initialize","params":{"protocolVersion":"2025-06-18"}}','{"jsonrpc":"2.0","id":2,"method":"tools/list"}',
    '{"jsonrpc":"2.0","id":3,"method":"tools/call","params":{"name":"evaluate_registered_circuit","arguments":{"id":"39","inputs":"0x01","state":"0x00"}}}',
    '{"jsonrpc":"2.0","id":4,"method":"tools/call","params":{"name":"prepare_payment","arguments":{"account":"0x57F319CF056F72F48cF1dbb670F2A3DB007Aa355","actor":"0x57F319CF056F72F48cF1dbb670F2A3DB007Aa355","amount":"0.01","sign":true}}}'].join('\n')+'\n');});
const lines=mcp.trim().split('\n').map(l=>{try{return JSON.parse(l);}catch{return {};}});
const byId=Object.fromEntries(lines.map(l=>[l.id,l]));
ok('nweta-mcp initialize negotiates 2025-06-18',byId[1]?.result?.protocolVersion==='2025-06-18',mcp);
ok('nweta-mcp lists 8 tools',byId[2]?.result?.tools?.length===8,mcp);
ok('nweta-mcp evaluates circuit 39 on mainnet',/\\"nextState\\":\\"0x01\\"/.test(JSON.stringify(byId[3]?.result)),mcp);
ok('nweta-mcp rejects unexpected arguments (no signing parameters)',byId[4]?.result?.isError===true&&/unexpected sign/.test(byId[4].result.content[0].text),mcp);

// 5. Framework integrations (deterministic) against the hosted MCP server.
const tests=join(dir,'node_modules','@nweta','tools');
writeFileSync(join(dir,'tools.test.mjs'),readFileSync(new URL('../packages/tools/test/tools.test.mjs',import.meta.url),'utf8').replace("'../examples/fixtures.mjs'","'@nweta/tools/examples/fixtures.mjs'"));
const tt=spawnSync(process.execPath,['--test','tools.test.mjs'],{cwd:dir,encoding:'utf8',timeout:300000});
ok('@nweta/tools deterministic framework tests (OpenAI Agents SDK, LangGraph)',tt.status===0,tt.stdout.slice(-1500)+tt.stderr);
console.log(failed?`${failed} check(s) failed`:'all package checks passed');process.exitCode=failed?1:0;void tests;
