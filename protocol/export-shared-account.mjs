import {readFileSync} from 'node:fs';

const artifact=JSON.parse(readFileSync(new URL('../contracts/out/NwetaPolicyAccount.sol/NwetaPolicyAccount.json',import.meta.url)));
const {object:runtime,immutableReferences}=artifact.deployedBytecode;
console.log(JSON.stringify({creation:artifact.bytecode.object,runtime,
  immutableRanges:Object.values(immutableReferences).flat().sort((a,b)=>a.start-b.start)}));
