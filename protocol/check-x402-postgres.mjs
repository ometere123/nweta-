// Run against a disposable local PostgreSQL cluster after applying migration 0003.
import assert from 'node:assert/strict';
import {execFile} from 'node:child_process';
import {promisify} from 'node:util';
import {randomBytes} from 'node:crypto';

const port=process.argv[2];
if(!/^\d{4,5}$/.test(port??''))throw Error('Provide the local PostgreSQL test port');
const psql=process.env.NWETA_PSQL??'psql';
const run=async sql=>(await promisify(execFile)(psql,['-X','-h','127.0.0.1','-p',port,'-U','postgres',
  '-d','postgres','-v','ON_ERROR_STOP=1','-Atq','-c',sql])).stdout.trim();
const token=()=> '0x'+randomBytes(32).toString('hex');
const a=token(),b=token(),expired=token(),tx=token(),other=token();
const rows=[a,b,expired].map(challenge=>`('${challenge}','https://seller.example/v1/x402/report',
  '0x'||repeat('1',40),'0x'||repeat('2',40),'0x'||repeat('3',40),200000,123,
  now() ${challenge===expired?'-':'+'} interval '1 hour')`);
await run(`set role service_role; insert into public.x402_purchases
  (challenge,resource,account,actor,recipient,amount,quote_block,expires_at) values ${rows.join(',')}`);
const bind=(challenge,hash)=>run(`set role service_role; select public.bind_x402_purchase('${challenge}','${hash}')`);
const result=await Promise.all([bind(a,tx),bind(b,tx)]);
assert.deepEqual([...result].sort(),['f','t']);
const winner=result[0]==='t'?a:b;
assert.deepEqual(await Promise.all([bind(winner,tx),bind(winner,other)]),['t','f']);
assert.equal(await bind(expired,other),'f');
await assert.rejects(run(`set role authenticated; select public.bind_x402_purchase('${winner}','${tx}')`),/permission denied/);
await assert.rejects(run(`set role service_role; update public.x402_purchases set transaction_hash=null`),/permission denied/);
console.log('PostgreSQL confirmed cross-challenge exclusivity, idempotence, expiry and role restrictions.');
