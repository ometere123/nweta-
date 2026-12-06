# Nweta x402 buyer token: create once, never display, keep out of the user-wide environment.
#   create : refuses if the Worker already has X402_BUYER_TOKEN or the local file exists; otherwise
#            generates 32 random bytes, stores them in the Worker secret and in a file readable only
#            by the current Windows user (%LOCALAPPDATA%\Nweta\x402-buyer.token).
#   run    : starts one buyer process (for example the MCP server) with NWETA_X402_BUYER_TOKEN set
#            for that process only: .\scripts\x402-buyer-token.ps1 run npx @nweta/mcp
# Requires owner approval of x402 activation before 'create' is run.
param([Parameter(Mandatory)][ValidateSet('create','run')][string]$Mode, [Parameter(ValueFromRemainingArguments)][string[]]$Command)
$ErrorActionPreference = 'Stop'
$dir = Join-Path $env:LOCALAPPDATA 'Nweta'; $file = Join-Path $dir 'x402-buyer.token'

if ($Mode -eq 'create') {
  if (Test-Path $file) { throw "A buyer token file already exists at $file; not overwriting." }
  Push-Location (Join-Path $PSScriptRoot '..\backend')
  try {
    $names = (npx wrangler secret list --env production --format json | ConvertFrom-Json).name
    if ($names -contains 'X402_BUYER_TOKEN') { throw 'The Worker already has X402_BUYER_TOKEN; not overwriting.' }
    New-Item -ItemType Directory -Force $dir | Out-Null
    $bytes = [byte[]]::new(32); [Security.Cryptography.RandomNumberGenerator]::Fill($bytes)
    $token = [Convert]::ToHexString($bytes).ToLower()
    [IO.File]::WriteAllText($file, $token)
    icacls $file /inheritance:r /grant:r "$($env:USERNAME):(R,W)" | Out-Null
    $token | npx wrangler secret put X402_BUYER_TOKEN --env production | Out-Null
    Remove-Variable token, bytes
    Write-Host "Created. Worker secret X402_BUYER_TOKEN set; local copy restricted to $env:USERNAME at $file."
  } finally { Pop-Location }
} else {
  if (-not (Test-Path $file)) { throw "No buyer token at $file. Run 'create' first." }
  if (-not $Command) { throw 'Give the buyer command to run.' }
  $env:NWETA_X402_BUYER_TOKEN = [IO.File]::ReadAllText($file).Trim()
  try { & $Command[0] @($Command | Select-Object -Skip 1) } finally { Remove-Item Env:NWETA_X402_BUYER_TOKEN }
}
