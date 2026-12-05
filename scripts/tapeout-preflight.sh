#!/usr/bin/env bash
# Read-only candidate checks. No cast send, no keystore, no transaction signing.
set -euo pipefail
RPC_URL="${RPC_URL:-https://rpc.xlayer.tech}"
FACTORY="0x1f09DAeFA827f02CBb40967cc91b259763760761"
PROCESSOR="${PROCESSOR:-0x57F319CF056F72F48cF1dbb670F2A3DB007Aa355}"
DEPLOYER="${DEPLOYER:-}"
CIRCUIT_ID="${CIRCUIT_ID:-}"
NL="0x00000005000005000000040000060000000200000300000008000008000000070000090000000a00000a"
call() { cast call "$@" --rpc-url "$RPC_URL"; }
die() { printf '%s\n' "$*" >&2; exit 1; }
command -v cast >/dev/null || die "Foundry cast is required."
[[ "$(cast chain-id --rpc-url "$RPC_URL")" == "196" ]] || die "Wrong chain."
[[ "$(cast code "$PROCESSOR" --rpc-url "$RPC_URL")" != "0x" ]] || die "Processor has no code."
[[ "$(call "$FACTORY" 'isCPU(address)(bool)' "$PROCESSOR")" == "true" ]] || die "Not registered by the TapeOut factory."
transistors="$(call "$PROCESSOR" 'transistors()(address)')"
[[ "$(call "$transistors" 'circuits()(address)' | tr '[:upper:]' '[:lower:]')" == "$(printf '%s' "$PROCESSOR" | tr '[:upper:]' '[:lower:]')" ]] || die "Transistor/processor mismatch."
printf 'Registered processor: %s\nTransistors: %s\n' "$PROCESSOR" "$transistors"
printf 'Processor name: '; call "$PROCESSOR" 'name()(string)'
printf 'Supply cap: '; call "$transistors" 'supplyCap()(uint256)'
printf 'Total minted: '; call "$transistors" 'minted()(uint256)'
printf 'Mint price (raw): '; call "$transistors" 'mintPrice()(uint256)'
printf 'Protocol fee (raw): '; call "$transistors" 'protocolFee()(uint256)'
printf 'Tapeout fee (raw): '; call "$PROCESSOR" 'TAPEOUT_FEE()(uint256)'
printf 'Latest circuit counter: '; call "$PROCESSOR" 'nextId()(uint256)'
printf 'Fee denomination MUST be verified against current deployed implementation. Raw values are not necessarily OKB.\n'
if [[ -n "$DEPLOYER" ]]; then
  printf 'Public deployer NAND balance: '; call "$transistors" 'balanceOf(address,uint256)(uint256)' "$DEPLOYER" 0
  printf 'Public deployer native balance: '; cast balance "$DEPLOYER" --rpc-url "$RPC_URL"
fi
if [[ -n "$CIRCUIT_ID" ]]; then
  [[ "$CIRCUIT_ID" =~ ^[0-9]+$ ]] || die "Invalid circuit ID."
  info="$(call "$PROCESSOR" 'circuitInfo(uint256)(uint32,uint32,uint32,uint32)' "$CIRCUIT_ID" | awk '{print $1}' | paste -sd ' ' -)"
  [[ "$info" == "4 1 0 6" ]] || die "Circuit shape mismatch: $info"
  actual="$(call "$PROCESSOR" 'netlist(uint256)(bytes)' "$CIRCUIT_ID")"
  [[ "$actual" == "$NL" ]] || die "Circuit bytes mismatch."
  for i in $(seq 0 15); do
    bits="$(printf '0x%02x' "$i")"
    expected="0x00"
    if [[ "$i" == 3 || "$i" == 11 || "$i" == 15 ]]; then expected="0x01"; fi
    actual="$(call "$PROCESSOR" 'eval(uint256,bytes)(bytes)' "$CIRCUIT_ID" "$bits")"
    [[ "$actual" == "$expected" ]] || die "Vector $bits mismatch: $actual != $expected"
    printf '%s -> %s PASS\n' "$bits" "$actual"
  done
  printf 'Exact circuit shape, netlist and all 16 vectors verified. Read-only evidence only.\n'
else
  printf 'No circuit ID supplied. This is processor discovery, not evidence of registered Nweta circuit.\n'
fi
