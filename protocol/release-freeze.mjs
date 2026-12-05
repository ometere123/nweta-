// Frozen d8 release artifacts. Run after `forge build` (CI runs it after forge test).
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';

const root=new URL('../',import.meta.url);
// Text is hashed with LF line endings so Windows checkouts match CI.
const sha=path=>createHash('sha256').update(readFileSync(new URL(path,root),'utf8').replace(/\r\n/g,'\n')).digest('hex');
const artifact=name=>JSON.parse(readFileSync(new URL(`contracts/out/${name}.sol/${name}.json`,root)));
const keccakNote='sha256 of the hex string without 0x';
const code=hexString=>createHash('sha256').update(hexString.replace(/^0x/,'')).digest('hex');
const modular=JSON.parse(readFileSync(new URL('docs/modular-shared.json',root)));
const contracts=Object.fromEntries(['PolicyCircuit','NwetaPolicyAccount'].map(name=>{
  const a=artifact(name);
  return [name,{creationSha256:code(a.bytecode.object),runtimeSha256:code(a.deployedBytecode.object),
    sourceSha256:sha(`contracts/src/${name}.sol`)}];
}));
console.log(JSON.stringify({
  release:'d8',
  fallback:'flat (docs/flagship-shared.json)',
  architecture:{nand:modular.publication.nand,latch:1,registrations:modular.publication.circuits,
    comparatorNand:157,sumBlockNand:modular.circuits.sumBlock.localNand,rootRefs:modular.rootTemplate.refs,
    evaluatorGasCap:3000000,verifyGasCap:2500000,maxRefDepth:4,maxChildren:8},
  netlists:Object.fromEntries([...Object.entries(modular.circuits),['root',modular.rootTemplate]]
    .map(([key,c])=>[key,{shape:[c.nIn,c.nOut,c.nState,c.gateCount],localNand:c.localNand,netlistSha256:c.netlistSha256}])),
  contracts,bytecodeHashing:keccakNote,
  files:Object.fromEntries(['docs/modular-shared.json','docs/flagship-shared.json','frontend/lib/shared-account-bytecode.json',
    'contracts/foundry.toml','contracts/script/DeployPolicy.s.sol','protocol/rpc.mjs','protocol/sdk.mjs'].map(file=>[file,sha(file)])),
},null,2));
