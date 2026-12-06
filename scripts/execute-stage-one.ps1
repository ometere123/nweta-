# Owner-run Stage 1 execution. Signs only the four approved transactions in
# docs/xlayer-stage-one.json with the owner's encrypted Foundry keystore.
# The keystore password is typed by the owner at cast's own prompt.
# Every submitted hash is appended to docs/stage-one-submissions.log before
# waiting for its receipt. Any unexpected state stops the run; never rerun
# blindly - run `node protocol/verify-stage-one.mjs` to reconcile first.
# -StartAt resumes after a verified partial run; Preflight still requires the
# live confirmed and pending nonce to equal that transaction's approved nonce.
param([string]$Account = 'nweta-xlayer-mainnet', [switch]$DryRun, [ValidateRange(1,4)][int]$StartAt = 1)
$ErrorActionPreference = 'Stop'
$PSNativeCommandUseErrorActionPreference = $true
Set-Location (Join-Path $PSScriptRoot '..')

$rpc = 'https://rpc.xlayer.tech'
$approvedCommit = 'da58c2ca8d294d8d623caf8fd042f2722e6ae7f7'
$ceilingWei = [System.Numerics.BigInteger]::Parse('5559938200000000')
$log = 'docs/stage-one-submissions.log'
$oracle = '0x420000000000000000000000000000000000000F'

function Big($text) { [System.Numerics.BigInteger]::Parse((($text -split '\s+')[0]).Trim()) }
function HexBig($hex) { [System.Numerics.BigInteger]::Parse('0' + $hex.Substring(2), 'AllowHexSpecifier') }
function Call { (cast call @args --rpc-url $rpc).Trim() }

# The record must be the approved one, byte for byte.
git merge-base --is-ancestor $approvedCommit HEAD
if ((git show "${approvedCommit}:docs/xlayer-stage-one.json" | Out-String) -ne (git show 'HEAD:docs/xlayer-stage-one.json' | Out-String)) { throw 'Stage 1 record differs from the approved commit' }
git diff --quiet HEAD -- docs/xlayer-stage-one.json
if ($LASTEXITCODE -ne 0) { throw 'Working-copy Stage 1 record has local edits' }
$record = git show "${approvedCommit}:docs/xlayer-stage-one.json" | Out-String | ConvertFrom-Json
$owner = $record.deployer
$cpu = '0x57F319CF056F72F48cF1dbb670F2A3DB007Aa355'
$tokens = '0x8e71FC45ff47E5a7bA1ad2960793ebAdD2739D9e'

$sumMax = [System.Numerics.BigInteger]::Zero
foreach ($t in $record.transactions) { $sumMax += [System.Numerics.BigInteger]::Parse($t.maximumWei) }
if ($sumMax -ne $ceilingWei) { throw 'Record maximum differs from approved ceiling' }

function Preflight([int]$index) {
    if ((cast chain-id --rpc-url $rpc).Trim() -ne '196') { throw 'Wrong chain' }
    $tx = $record.transactions[$index].unsignedTransaction
    $expectedNonce = HexBig $tx.nonce
    if ((Big (cast nonce $owner --rpc-url $rpc)) -ne $expectedNonce -or (Big (cast nonce $owner --block pending --rpc-url $rpc)) -ne $expectedNonce) { throw "Nonce is not $expectedNonce" }
    foreach ($a in $record.attestation) {
        if ((cast keccak (cast code $a.target --rpc-url $rpc)).Trim() -ne $a.deploymentHash) { throw "$($a.kind) code changed" }
        if ($a.beacon -and (cast keccak (cast code $a.beacon --rpc-url $rpc)).Trim() -ne $a.beaconHash) { throw "$($a.kind) beacon changed" }
        if ((cast keccak (cast code $a.implementation --rpc-url $rpc)).Trim() -ne $a.implementationHash) { throw "$($a.kind) implementation changed" }
    }
    if ((Call $tokens 'mintPrice()(uint256)') -notmatch '^100000000000000\b' -or (Call $tokens 'protocolFee()(uint256)') -notmatch '^660000000000000\b' -or
        (Call $cpu 'TAPEOUT_FEE()(uint256)') -notmatch '^1300000000000000\b') { throw 'TapeOut fees changed' }
    $gas = HexBig $tx.gas
    if ((Big (Call $oracle 'getL1FeeUpperBound(uint256)(uint256)' ((($tx.data.Length - 2) / 2) + 256))) -ne 0 -or
        (Big (Call $oracle 'getOperatorFee(uint256)(uint256)' $gas)) -ne 0) { throw 'L1 or operator fee is nonzero' }
    if ((Big (cast gas-price --rpc-url $rpc)) -gt (HexBig $tx.maxFeePerGas)) { throw 'Gas price exceeds the approved cap' }
    $remaining = [System.Numerics.BigInteger]::Zero
    for ($i = $index; $i -lt 4; $i++) { $remaining += [System.Numerics.BigInteger]::Parse($record.transactions[$i].maximumWei) }
    if ((Big (cast balance $owner --rpc-url $rpc)) -le $remaining) { throw 'Balance does not cover the remaining approved maximum' }
    $estimate = Big (cast estimate $tx.to $tx.data --from $owner --value (HexBig $tx.value) --rpc-url $rpc)
    if ($estimate -gt $gas) { throw "Estimate $estimate exceeds the approved gas limit $gas" }
    return $tx
}

$expectedNand = @(21, 21, 15, 6)
$expectedLatch = @(0, 1, 1, 0)
if ($DryRun) { $null = Preflight ($StartAt - 1); Write-Host "Dry run: preflight for transaction $StartAt passed. Nothing was signed."; return }
for ($index = $StartAt - 1; $index -lt 4; $index++) {
    $tx = Preflight $index
    $label = $record.transactions[$index].label
    Write-Host "`n[$($index + 1)/4] $label  nonce $(HexBig $tx.nonce)  value $(HexBig $tx.value) wei  gas limit $(HexBig $tx.gas)"
    Write-Host 'Enter the keystore password at the cast prompt to sign this exact transaction.'
    $out = (cast send $tx.to $tx.data --account $Account --from $owner --chain 196 --rpc-url $rpc `
        --nonce (HexBig $tx.nonce) --value (HexBig $tx.value) --gas-limit (HexBig $tx.gas) `
        --gas-price (HexBig $tx.maxFeePerGas) --priority-gas-price (HexBig $tx.maxPriorityFeePerGas) --async) | Out-String
    $found = @([regex]::Matches($out, '0x[0-9a-fA-F]{64}') | ForEach-Object Value)
    if ($found.Count -ne 1) { throw "Unexpected submission output: $out" }
    $hash = $found[0]
    Add-Content $log "$(Get-Date -Format o) nonce=$(HexBig $tx.nonce) label=$label hash=$hash"
    Write-Host "Submitted $hash (recorded in $log)"
    $receipt = cast receipt $hash --rpc-url $rpc --confirmations 2 --json | ConvertFrom-Json
    if ($receipt.status -ne '0x1' -or $receipt.from.ToLower() -ne $owner.ToLower() -or $receipt.to.ToLower() -ne $tx.to.ToLower()) { throw "Receipt check failed for $hash" }
    Add-Content $log "$(Get-Date -Format o) confirmed hash=$hash block=$(HexBig $receipt.blockNumber) gasUsed=$(HexBig $receipt.gasUsed) effectiveGasPrice=$(HexBig $receipt.effectiveGasPrice)"
    $nand = Big (Call $tokens 'balanceOf(address,uint256)(uint256)' $owner 0)
    $latch = Big (Call $tokens 'balanceOf(address,uint256)(uint256)' $owner 1)
    if ($nand -ne $expectedNand[$index] -or $latch -ne $expectedLatch[$index]) { throw "Inventory after $label is $nand NAND / $latch LATCH" }
    Write-Host "Confirmed in block $(HexBig $receipt.blockNumber). Inventory $nand NAND, $latch LATCH."
}
Write-Host "`nStage 1 submitted and confirmed. Run: node protocol/verify-stage-one.mjs"
