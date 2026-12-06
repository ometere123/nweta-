#!/usr/bin/env node
// Vendor the tested circuit engine into the frontend so Library simulation and netlist
// export run the exact same code as the SDK. Byte-identical copies; checked by `--check`.
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
const files=['netlist.mjs','catalog.mjs','agreement.mjs'];
const out=new URL('../frontend/lib/engine/',import.meta.url);mkdirSync(out,{recursive:true});
const check=process.argv.includes('--check');
for(const f of files){
  const src=readFileSync(new URL(f,import.meta.url),'utf8');
  if(check){if(readFileSync(new URL(f,out),'utf8')!==src)throw Error(`frontend/lib/engine/${f} is out of date; run node protocol/build-library.mjs`);}
  else writeFileSync(new URL(f,out),src);
}
console.log(check?'Library engine copies match protocol/.':'Vendored circuit engine into frontend/lib/engine.');
