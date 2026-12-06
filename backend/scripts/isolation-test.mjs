#!/usr/bin/env node
// Two-user persistence and isolation test against the configured Supabase project.
// Runs the real Worker locally (wrangler dev) with an ephemeral ES256 verification key
// generated here, so two synthetic subjects can be authenticated. The private key never
// leaves this process. Test rows are removed at the end through the API's own delete paths.
import {spawn} from 'node:child_process';
import {generateKeyPairSync,randomUUID} from 'node:crypto';
import {SignJWT,importPKCS8} from 'jose';
import {readFileSync,writeFileSync,rmSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {mkdtempSync} from 'node:fs';
import {join} from 'node:path';
import {tmpdir} from 'node:os';

const {publicKey,privateKey}=generateKeyPairSync('ec',{namedCurve:'P-256'});
const spki=publicKey.export({type:'spki',format:'pem'}).toString().trim().replace(/\n/g,'\\n');
const pkcs8=privateKey.export({type:'pkcs8',format:'pem'}).toString();
const AUD='nweta-isolation-test',PORT=8799,BASE=`http://127.0.0.1:${PORT}`;
const run=randomUUID().slice(0,8);
// Wrangler loads .dev.vars.<env> instead of .dev.vars for --env; write a temporary one
// (git-ignored, removed in finally) carrying only the database lines plus the test key.
const backend=fileURLToPath(new URL('..',import.meta.url));const tmpDir=mkdtempSync(join(tmpdir(),'nweta-iso-'));const devVars=join(backend,'.dev.vars'),tmpVars=join(tmpDir,'.dev.vars');
writeFileSync(join(tmpDir,'wrangler.json'),JSON.stringify({name:'nweta-isolation',main:join(backend,'src','index.ts'),compatibility_date:'2025-10-01',compatibility_flags:['nodejs_compat'],vars:{ALLOWED_ORIGIN:'http://localhost:3000',CHAIN_ID:'196',LIVE_ENABLED:'false',MAX_BODY_BYTES:'1000000'}}));
const keep=readFileSync(devVars,'utf8').split(/\r?\n/).filter(l=>/^(SUPABASE_URL|SUPABASE_SERVICE_ROLE_KEY)=/.test(l));
writeFileSync(tmpVars,[...keep,`PRIVY_APP_ID=${AUD}`,`PRIVY_VERIFICATION_KEY="${spki}"`].join('\n')+'\n');
const proc=spawn(process.execPath,[fileURLToPath(new URL('../node_modules/wrangler/bin/wrangler.js',import.meta.url)),'dev','--config',join(tmpDir,'wrangler.json'),'--port',String(PORT)],{cwd:tmpDir,stdio:['ignore','pipe','pipe']});
let ready=false;proc.stdout.on('data',d=>{if(/Ready on/.test(d))ready=true});proc.stderr.on('data',()=>{});
const key=await importPKCS8(pkcs8,'ES256');
const token=sub=>new SignJWT({}).setProtectedHeader({alg:'ES256'}).setIssuer('privy.io').setAudience(AUD).setSubject(sub).setIssuedAt().setExpirationTime('10m').sign(key);
let last='';const results=[];const check=(name,ok,detail='')=>{results.push({name,ok});console.log(`${ok?'PASS':'FAIL'} ${name}${detail?` (${detail})`:''}${ok?'':` [last: ${last}]`}`)};
try{
  for(let i=0;i<120&&!ready;i++)await new Promise(r=>setTimeout(r,1000));
  if(!ready)throw Error('wrangler dev did not start');
  const A=await token(`did:privy:isolation-a-${run}`),B=await token(`did:privy:isolation-b-${run}`);
  const call=async(t,method,path,body)=>{const r=await fetch(BASE+path,{method,headers:{'content-type':'application/json',...(t?{authorization:`Bearer ${t}`}:{}),origin:'http://localhost:3000'},body:body?JSON.stringify(body):undefined});let j=null;try{j=await r.json()}catch{}last=`${method} ${path} -> ${r.status} ${JSON.stringify(j).slice(0,200)}`;return {status:r.status,body:j}};
  check('no token is rejected',(await call(null,'GET','/v1/profile')).status===401);
  check('foreign-audience token is rejected',(await call(await new SignJWT({}).setProtectedHeader({alg:'ES256'}).setIssuer('privy.io').setAudience('other').setSubject('x1').setIssuedAt().setExpirationTime('5m').sign(key),'GET','/v1/profile')).status===401);
  // Profiles
  check('A saves profile',(await call(A,'PATCH','/v1/profile',{display_name:'Isolation A',currency:'USD',language:'en',large_text:false,audio:false})).status===200);
  const pa=await call(A,'GET','/v1/profile');check('A profile persists',pa.body?.profile?.display_name==='Isolation A');
  const pb=await call(B,'GET','/v1/profile');check('B cannot see A profile',pb.status===200&&pb.body.profile===null);
  // Contacts
  const addr='0x00000000000000000000000000000000000c0a01';
  check('A saves contact',(await call(A,'POST','/v1/contacts',{name:'Test payee',address:addr})).status===201);
  check('A contact persists',(await call(A,'GET','/v1/contacts')).body?.contacts?.some(c=>c.address===addr));
  check('B sees no A contacts',(await call(B,'GET','/v1/contacts')).body?.contacts?.length===0);
  await call(B,'DELETE',`/v1/contacts/${addr}`);
  check('B delete leaves A contact intact',(await call(A,'GET','/v1/contacts')).body?.contacts?.some(c=>c.address===addr));
  // Agreement drafts
  const terms={kind:'agent',agent:'0x0000000000000000000000000000000000000a02',approver:'0x0000000000000000000000000000000000000a03',recipient:'0x0000000000000000000000000000000000009a01',task:'isolation test',budget:'1000000',cap:'200000',reserve:'100000',approvalThreshold:'100000',allowance:'300000',starts:'1800000000',ends:'1800086400'};
  const d=await call(A,'POST','/v1/agreements/drafts',{title:'Isolation draft',terms});
  check('A saves draft',d.status===201,`status ${d.status}${d.status!==201?' '+JSON.stringify(d.body):''}`);
  const id=d.body?.id;
  check('A draft persists',(await call(A,'GET','/v1/agreements/drafts')).body?.drafts?.some(x=>x.id===id));
  check('B sees no A drafts',(await call(B,'GET','/v1/agreements/drafts')).body?.drafts?.length===0);
  check('B cannot overwrite A draft',(await call(B,'POST','/v1/agreements/drafts',{id,title:'hijack',terms})).status===404);
  await call(B,'DELETE',`/v1/agreements/drafts/${id}`);
  const after=(await call(A,'GET','/v1/agreements/drafts')).body?.drafts?.find(x=>x.id===id);
  check('B delete leaves A draft intact',after?.title==='Isolation draft');
  // Proof storage (read path over decision_index)
  const pr=await call(null,'GET','/v1/proof/decisions');check('Proof explorer storage reachable',pr.status===200);
  // Cleanup through the API
  await call(A,'DELETE',`/v1/agreements/drafts/${id}`);await call(A,'DELETE',`/v1/contacts/${addr}`);
  check('cleanup: draft removed',!(await call(A,'GET','/v1/agreements/drafts')).body?.drafts?.some(x=>x.id===id));
  check('cleanup: contact removed',(await call(A,'GET','/v1/contacts')).body?.contacts?.length===0);
  console.log(JSON.stringify({run,subjects:[`isolation-a-${run}`,`isolation-b-${run}`],passed:results.filter(r=>r.ok).length,total:results.length}));
}finally{proc.kill();if(process.platform==='win32')spawn('taskkill',['/pid',String(proc.pid),'/T','/F']);await new Promise(r=>setTimeout(r,2000));try{rmSync(tmpDir,{recursive:true,force:true})}catch{}}
process.exit(results.every(r=>r.ok)?0:1);
