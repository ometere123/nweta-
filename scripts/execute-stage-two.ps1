# Owner-run d8 Stage 2 execution. NOT AUTHORIZED until the owner approves an
# exact record at an exact commit and docs/stage-two-approval.json names both
# ({commit, record, recordSha256, maximumWei}).
#
# All checks live in protocol/stage-two.mjs, which this wrapper only invokes:
#  - binding: the approved commit is an ancestor of HEAD; the executor, verifier,
#    circuit builders, freeze and record are byte-identical to it and clean;
#  - reconciliation before every step from chain state (journal hashes are hints);
#    a lost response is found by nonce, never resubmitted;
#  - preflight: nonce, live beacon/implementation pointers and code hashes,
#    factory binding, fees, frozen netlists, C07/C08 ownership, bytes and vectors,
#    holdings, processor counter, calldata rebuilt from confirmed IDs, oracle fees,
#    gas price, balance >= remaining maximum, estimate <= limit;
#  - postcheck: transaction fields, status, effective price, L1 fee, cost, holdings,
#    and for registrations the ID, ownership, exact bytes and vectors;
#  - an unexpected ID stops the run; `regenerate` writes the remainder from
#    actual IDs with the same gas limits and caps, for renewed approval.
# The keystore password is typed by the owner at cast's own prompt.
param([string]$Account = 'nweta-xlayer-mainnet', [string]$Record = 'docs/xlayer-stage-two.json')
$ErrorActionPreference = 'Stop'
Set-Location (Join-Path $PSScriptRoot '..')
if ($env:NWETA_STAGE_RPC) { throw 'Unset NWETA_STAGE_RPC for mainnet execution' }
node protocol/stage-two.mjs execute --record $Record --account $Account
if ($LASTEXITCODE -ne 0) { throw 'Stage 2 stopped. Run: node protocol/stage-two.mjs reconcile' }
node protocol/verify-stage-two.mjs --record $Record
