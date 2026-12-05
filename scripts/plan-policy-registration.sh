#!/usr/bin/env bash
# Read-only cost plan and unsigned calldata. Never broadcasts. Review live denomination.
set -euo pipefail
RPC_URL="${RPC_URL:-https://rpc.xlayer.tech}"
PROCESSOR="${PROCESSOR:-0x57F319CF056F72F48cF1dbb670F2A3DB007Aa355}"
DEPLOYER="${DEPLOYER:?public deployer address required}"
FILE="${1:?generated circuit JSON required}"
command -v cast >/dev/null
[[ "$(cast chain-id --rpc-url "$RPC_URL")" == "196" ]] || exit 1
PROCESSOR="$PROCESSOR" DEPLOYER="$DEPLOYER" bash scripts/tapeout-preflight.sh
T="$(cast call "$PROCESSOR" 'transistors()(address)' --rpc-url "$RPC_URL")"
PRICE="$(cast call "$T" 'mintPrice()(uint256)' --rpc-url "$RPC_URL" | awk '{print $1}')"
FEE="$(cast call "$T" 'protocolFee()(uint256)' --rpc-url "$RPC_URL" | awk '{print $1}')"
TAPE="$(cast call "$PROCESSOR" 'TAPEOUT_FEE()(uint256)' --rpc-url "$RPC_URL" | awk '{print $1}')"
NAND="$(cast call "$T" 'balanceOf(address,uint256)(uint256)' "$DEPLOYER" 0 --rpc-url "$RPC_URL" | awk '{print $1}')"
LATCH="$(cast call "$T" 'balanceOf(address,uint256)(uint256)' "$DEPLOYER" 1 --rpc-url "$RPC_URL" | awk '{print $1}')"
node --input-type=module - "$FILE" "$PROCESSOR" "$T" "$PRICE" "$FEE" "$TAPE" "$NAND" "$LATCH" <<'JS'
import {readFileSync} from 'node:fs';
const [file,cpu,trans,price,fee,tape,nand,latch]=process.argv.slice(2);
const c=JSON.parse(readFileSync(file,'utf8'));
const p=BigInt(price),f=BigInt(fee),t=BigInt(tape),tx=[];
for(const [id,count,have] of [[0,c.topLevelNand,nand],[1,c.topLevelLatch,latch]]){
 const needed=BigInt(count)-BigInt(have);
 if(needed>0n)tx.push({target:trans,signature:'mint(uint256,uint256)',args:[id,needed.toString()],valueWei:(needed*p+f).toString()});
}
tx.push({target:cpu,signature:'tapeout(bytes,uint32,uint32)',args:[c.netlist,c.nIn,c.nOut],valueWei:t.toString()});
console.log(JSON.stringify({circuit:c.id,transactions:tx,totalRawValue:tx.reduce((s,x)=>s+BigInt(x.valueWei),0n).toString(),warning:'Assumes reviewed native fee ABI; verify current fee denomination, capacity, REF dependencies, gas and fork rehearsal before approval. No signature or broadcast.'},null,2));
JS
