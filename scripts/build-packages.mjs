#!/usr/bin/env node
// Assembles the four @nweta npm packages from the reviewed protocol sources.
//   node scripts/build-packages.mjs          build packages/*/ (generated .mjs are gitignored)
//   node scripts/build-packages.mjs --check  fail if a generated file differs from its source
// The SDK ships protocol modules byte-for-byte (including the frozen sdk.mjs and rpc.mjs). The CLI
// and MCP server ship the same sources with relative imports rewritten to @nweta/policy-sdk.
import {readFileSync,writeFileSync,existsSync,copyFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {dirname,join} from 'node:path';
import {fileURLToPath} from 'node:url';

const root=join(dirname(fileURLToPath(import.meta.url)),'..');
const p=(...x)=>join(root,...x);
const check=process.argv.includes('--check');
const SDK_MODULES=['sdk','catalog','netlist','numeric-profiles','rpc','x402','x402-hosted','agreement','wallet','intent','registered'];
let drift=0;
function put(target,content){
  if(check){const cur=existsSync(target)?readFileSync(target):null;if(!cur||!cur.equals(Buffer.from(content))){console.error('differs: '+target);drift++;}return;}
  writeFileSync(target,content);
}
const rewrite=src=>src.replace(/from '\.\/([a-z0-9-]+)\.mjs'/g,(_,m)=>{
  if(!SDK_MODULES.includes(m))throw Error('CLI/MCP import outside the SDK: '+m);
  return `from '@nweta/policy-sdk/${m}'`;});

// Normalise to LF so archives are identical on every platform (Git may check out CRLF on Windows).
const lf=file=>readFileSync(file,'utf8').replace(/\r\n/g,'\n');
for(const m of SDK_MODULES)put(p('packages','policy-sdk',m+'.mjs'),lf(p('protocol',m+'.mjs')));
put(p('packages','cli','cli.mjs'),rewrite(lf(p('protocol','cli.mjs'))));
put(p('packages','mcp','mcp.mjs'),rewrite(lf(p('protocol','mcp.mjs'))));
for(const dir of ['policy-sdk','cli','mcp','tools','signer'])put(p('packages',dir,'LICENSE'),lf(p('LICENSE')));

// The frozen modules must stay byte-identical to the release-freeze record.
const freeze=JSON.parse(readFileSync(p('docs','release-freeze.json'),'utf8'));
const frozen=JSON.stringify(freeze).match(/"protocol\/(sdk|rpc)\.mjs":\s*"([0-9a-f]{64})"/g)??[];
for(const entry of frozen){const [,m,hash]=entry.match(/protocol\/(sdk|rpc)\.mjs":\s*"([0-9a-f]{64})/);
  const bytes=readFileSync(p('protocol',m+'.mjs'),'utf8').replace(/\r\n/g,'\n');
  if(createHash('sha256').update(bytes).digest('hex')!==hash)throw Error(`protocol/${m}.mjs differs from the release freeze`);}
if(check&&drift){console.error(drift+' generated file(s) out of date; run node scripts/build-packages.mjs');process.exit(1);}
console.log(check?'packages up to date':'built packages/policy-sdk, cli, mcp, tools');
