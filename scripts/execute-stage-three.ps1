# Owner-run d8 Stage 3 execution. NOT AUTHORIZED until the owner approves an exact
# record at an exact commit and docs/stage-three-approval.json names both
# ({commit, record, recordSha256, maximumWei}).
#
# All checks live in protocol/stage-three.mjs, which this wrapper only invokes:
#  - binding: approved commit is an ancestor of HEAD; executor, Stage 2 helpers, frozen
#    contract sources, freeze and record are byte-identical to it and clean;
#  - reconciliation from chain state before every step; a lost response is found by
#    nonce, never resubmitted; a pending mempool transaction stops the run;
#  - preflight: nonce, live attestation, circuits 38-43 bytes and vectors, creation data
#    rebuilt from frozen bytecode and CREATE-predicted children, dependencies deployed and
#    verify() passing, oracle fees zero, base fee under cap, balance >= remaining maximum,
#    estimate <= gas limit;
#  - postcheck: creation fields, status, address equals prediction, cost <= row maximum,
#    descriptor verify(), and for the account its roles, terms and d8 binding;
#  - the account row is a template and is refused until regenerated with owner roles.
# The keystore password is typed by the owner at cast's own prompt.
#
# The record must be named explicitly, for example:
#   powershell -File scripts/execute-stage-three.ps1 -Record docs/xlayer-stage-three-account.json
# The template docs/xlayer-stage-three.json is refused.
param([string]$Account = 'nweta-xlayer-mainnet', [Parameter(Mandatory = $true)][string]$Record)
$ErrorActionPreference = 'Stop'
Set-Location (Join-Path $PSScriptRoot '..')
if ((Split-Path $Record -Leaf) -eq 'xlayer-stage-three.json') { throw 'Refusing the template record. Pass -Record docs/xlayer-stage-three-account.json' }
if (-not (Test-Path $Record)) { throw "Record not found: $Record" }
if ($env:NWETA_STAGE_RPC) { throw 'Unset NWETA_STAGE_RPC for mainnet execution' }
node protocol/stage-three.mjs execute --record $Record --account $Account
if ($LASTEXITCODE -ne 0) { throw 'Stage 3 stopped. Run: node protocol/stage-three.mjs reconcile' }
node protocol/stage-three.mjs verify --record $Record --out docs/stage-three-verification.json
