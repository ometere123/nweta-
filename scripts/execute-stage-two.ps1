# Owner-run d8 Stage 2 execution. NOT AUTHORIZED until the owner separately
# approves docs/xlayer-stage-two.json at an exact commit and sets $approvedCommit.
# Hardened after the Stage 1 interruption:
#  - an INTENT line is journaled before signing, so a lost hash is detectable;
#  - exactly one 0x-hash must appear in cast's output (whitespace/blank lines ignored);
#  - the hash is journaled before any receipt wait; a receipt timeout journals
#    UNKNOWN and stops - never resubmit, reconcile by nonce first;
#  - -StartAt resumes only when the live confirmed and pending nonce equal the
#    approved nonce and every earlier step is journaled as confirmed;
#  - receipt-dependent registrations require the confirmed IDs to equal the
#    predicted IDs embedded in the approved calldata, and the processor counter
#    to show no intervening registration.
param([string]$Account = 'nweta-xlayer-mainnet', [switch]$DryRun, [ValidateRange(1,5)][int]$StartAt = 1)
$ErrorActionPreference = 'Stop'
$PSNativeCommandUseErrorActionPreference = $true
Set-Location (Join-Path $PSScriptRoot '..')

$approvedCommit = ''   # Set only after explicit owner approval of the exact record.
if (-not $approvedCommit -and -not $DryRun) { throw 'Stage 2 is not approved. Only -DryRun is available.' }
$rpc = 'https://rpc.xlayer.tech'
$log = 'docs/stage-two-submissions.log'
$oracle = '0x420000000000000000000000000000000000000F'
$cpu = '0x57F319CF056F72F48cF1dbb670F2A3DB007Aa355'
$tokens = '0x8e71FC45ff47E5a7bA1ad2960793ebAdD2739D9e'
$tapedOut = '0xc11215e417669c143c8a07aeb778034c0a0a85ebdf305d64a629b19a7a9ce031'

function Big($text) { [System.Numerics.BigInteger]::Parse((($text -split '\s+')[0]).Trim()) }
function HexBig($hex) { [System.Numerics.BigInteger]::Parse('0' + $hex.Substring(2), 'AllowHexSpecifier') }
function Call { (cast call @args --rpc-url $rpc | Out-String).Trim() }
function Journal($text) { Add-Content $log "$(Get-Date -Format o) $text" }
function OneHash($out) {
    $found = @([regex]::Matches(($out | Out-String), '0x[0-9a-fA-F]{64}') | ForEach-Object Value | Select-Object -Unique)
    if ($found.Count -ne 1) { throw "Expected exactly one transaction hash, got: $out" }
    return $found[0]
}

if ($approvedCommit) {
    git merge-base --is-ancestor $approvedCommit HEAD
    if ((git show "${approvedCommit}:docs/xlayer-stage-two.json" | Out-String) -ne (git show 'HEAD:docs/xlayer-stage-two.json' | Out-String)) { throw 'Stage 2 record differs from the approved commit' }
    git diff --quiet HEAD -- docs/xlayer-stage-two.json
    if ($LASTEXITCODE -ne 0) { throw 'Working-copy Stage 2 record has local edits' }
}
$record = Get-Content docs/xlayer-stage-two.json -Raw | ConvertFrom-Json
$owner = $record.deployer
$ceiling = [System.Numerics.BigInteger]::Parse($record.maximumWei)
$sumMax = [System.Numerics.BigInteger]::Zero
foreach ($t in $record.transactions) { $sumMax += [System.Numerics.BigInteger]::Parse($t.maximumWei) }
if ($sumMax -ne $ceiling) { throw 'Record maximum is inconsistent' }

function Preflight([int]$index) {
    if ((cast chain-id --rpc-url $rpc).Trim() -ne '196') { throw 'Wrong chain' }
    $row = $record.transactions[$index]; $tx = $row.unsignedTransaction
    $n = HexBig $tx.nonce
    if ((Big (cast nonce $owner --rpc-url $rpc)) -ne $n -or (Big (cast nonce $owner --block pending --rpc-url $rpc)) -ne $n) { throw "Nonce is not $n" }
    foreach ($a in $record.attestation) {
        if ((cast keccak (cast code $a.target --rpc-url $rpc)).Trim() -ne $a.deploymentHash) { throw "$($a.kind) code changed" }
        if ($a.beacon -and (cast keccak (cast code $a.beacon --rpc-url $rpc)).Trim() -ne $a.beaconHash) { throw "$($a.kind) beacon changed" }
        if ((cast keccak (cast code $a.implementation --rpc-url $rpc)).Trim() -ne $a.implementationHash) { throw "$($a.kind) implementation changed" }
    }
    if ((Call $tokens 'mintPrice()(uint256)') -notmatch '^100000000000000\b' -or (Call $tokens 'protocolFee()(uint256)') -notmatch '^660000000000000\b' -or
        (Call $cpu 'TAPEOUT_FEE()(uint256)') -notmatch '^1300000000000000\b') { throw 'TapeOut fees changed' }
    foreach ($id in 38, 39) { if ((Call $cpu 'ownerOf(uint256)(address)' $id).ToLower() -ne $owner.ToLower()) { throw "Circuit $id ownership changed" } }
    if ($row.predictedMainnetId) {
        # No foreign registration may have taken the predicted ID.
        if ((Big (Call $cpu 'nextId()(uint256)')) + 1 -ne [System.Numerics.BigInteger]::Parse($row.predictedMainnetId)) { throw "Processor counter no longer predicts ID $($row.predictedMainnetId); calldata must be re-proposed" }
        foreach ($dep in @($row.receiptDependent.PSObject.Properties)) {
            if ($dep -and (Call $cpu 'ownerOf(uint256)(address)' $dep.Value).ToLower() -ne $owner.ToLower()) { throw "Dependency $($dep.Name)=$($dep.Value) not owned" }
        }
    }
    $gas = HexBig $tx.gas
    if ((Big (Call $oracle 'getL1FeeUpperBound(uint256)(uint256)' ((($tx.data.Length - 2) / 2) + 256))) -ne 0 -or
        (Big (Call $oracle 'getOperatorFee(uint256)(uint256)' $gas)) -ne 0) { throw 'L1 or operator fee is nonzero' }
    if ((Big (cast gas-price --rpc-url $rpc)) -gt (HexBig $tx.maxFeePerGas)) { throw 'Gas price exceeds the approved cap' }
    $remaining = [System.Numerics.BigInteger]::Zero
    for ($i = $index; $i -lt $record.transactions.Count; $i++) { $remaining += [System.Numerics.BigInteger]::Parse($record.transactions[$i].maximumWei) }
    if ((Big (cast balance $owner --rpc-url $rpc)) -le $remaining) { throw 'Balance does not cover the remaining approved maximum' }
    $estimate = Big (cast estimate $tx.to $tx.data --from $owner --value (HexBig $tx.value) --rpc-url $rpc)
    if ($estimate -gt $gas) { throw "Estimate $estimate exceeds the approved gas limit $gas" }
    return $tx
}

$count = $record.transactions.Count
if ($DryRun) { $null = Preflight ($StartAt - 1); Write-Host "Dry run: preflight for transaction $StartAt passed. Nothing was signed."; return }
if ($StartAt -gt 1) {
    $journal = if (Test-Path $log) { Get-Content $log -Raw } else { '' }
    for ($i = 0; $i -lt $StartAt - 1; $i++) {
        if ($journal -notmatch "confirmed label=$([regex]::Escape($record.transactions[$i].label)) ") { throw "Step $($i + 1) is not journaled as confirmed; reconcile first" }
    }
}
for ($index = $StartAt - 1; $index -lt $count; $index++) {
    $row = $record.transactions[$index]
    $tx = Preflight $index
    $n = HexBig $tx.nonce
    Write-Host "`n[$($index + 1)/$count] $($row.label)  nonce $n  value $(HexBig $tx.value) wei  gas limit $(HexBig $tx.gas)"
    Journal "intent nonce=$n label=$($row.label)"
    $out = cast send $tx.to $tx.data --account $Account --from $owner --chain 196 --rpc-url $rpc `
        --nonce $n --value (HexBig $tx.value) --gas-limit (HexBig $tx.gas) `
        --gas-price (HexBig $tx.maxFeePerGas) --priority-gas-price (HexBig $tx.maxPriorityFeePerGas) --async
    $hash = OneHash $out
    Journal "submitted nonce=$n label=$($row.label) hash=$hash"
    Write-Host "Submitted $hash (journaled)"
    try { $receipt = cast receipt $hash --rpc-url $rpc --confirmations 2 --json | ConvertFrom-Json }
    catch { Journal "UNKNOWN nonce=$n hash=$hash - receipt wait failed; reconcile, never resubmit"; throw }
    if ($receipt.status -ne '0x1' -or $receipt.from.ToLower() -ne $owner.ToLower() -or $receipt.to.ToLower() -ne $tx.to.ToLower()) { Journal "FAILED hash=$hash"; throw "Receipt check failed for $hash" }
    if ($row.predictedMainnetId) {
        $events = @($receipt.logs | Where-Object { $_.address.ToLower() -eq $cpu.ToLower() -and $_.topics[0] -eq $tapedOut })
        if ($events.Count -ne 1) { throw 'Expected one TapedOut event' }
        $id = [string](HexBig $events[0].topics[1])
        if ($id -ne $row.predictedMainnetId) { Journal "MISMATCH hash=$hash id=$id expected=$($row.predictedMainnetId)"; throw "Circuit ID $id differs from predicted $($row.predictedMainnetId); later calldata is invalid - stop and re-propose" }
        if ((Call $cpu 'ownerOf(uint256)(address)' $id).ToLower() -ne $owner.ToLower()) { throw "Circuit $id not owned" }
        Journal "confirmed label=$($row.label) hash=$hash block=$(HexBig $receipt.blockNumber) gasUsed=$(HexBig $receipt.gasUsed) circuitId=$id"
    } else {
        Journal "confirmed label=$($row.label) hash=$hash block=$(HexBig $receipt.blockNumber) gasUsed=$(HexBig $receipt.gasUsed)"
    }
    Write-Host "Confirmed in block $(HexBig $receipt.blockNumber)."
}
$nand = Big (Call $tokens 'balanceOf(address,uint256)(uint256)' $owner 0)
$latch = Big (Call $tokens 'balanceOf(address,uint256)(uint256)' $owner 1)
if ($nand -ne 6 -or $latch -ne 0) { throw "Final inventory is $nand NAND / $latch LATCH" }
Write-Host "`nStage 2 confirmed. Inventory 6 NAND, 0 LATCH."
