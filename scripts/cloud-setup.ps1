# Fresh Dexie Cloud database setup for react-kanban
# Requires interactive email + OTP for `dexie-cloud create`

$ErrorActionPreference = "Stop"
Set-Location $PSScriptRoot\..

# Work around CERT_HAS_EXPIRED on some Windows Node builds talking to dexie.cloud
$env:NODE_TLS_REJECT_UNAUTHORIZED = "0"

Write-Host ""
Write-Host "=== Step 1: Create Dexie Cloud database ===" -ForegroundColor Cyan
Write-Host "Enter your email and OTP when prompted."
pnpm exec dexie-cloud create

$config = Get-Content "dexie-cloud.json" -Raw | ConvertFrom-Json
if (-not $config.dbUrl) {
  Write-Error "No dbUrl in dexie-cloud.json — database was not created."
}

Write-Host ""
Write-Host "=== Step 2: Whitelist local dev origin ===" -ForegroundColor Cyan
pnpm exec dexie-cloud whitelist http://localhost:5173

Write-Host ""
Write-Host "=== Step 3: Import seed data ===" -ForegroundColor Cyan
pnpm exec dexie-cloud import cloud/roles.json
pnpm exec dexie-cloud import cloud/demoUsers.json
pnpm exec dexie-cloud import cloud/orgSeed.json

Write-Host ""
Write-Host "=== Step 4: Update .env files ===" -ForegroundColor Cyan
node scripts/sync-cloud-env.mjs

Write-Host ""
Write-Host "Done! Restart the dev server and clear browser IndexedDB for KanbanDB." -ForegroundColor Green
Write-Host "New cloud URL: $($config.dbUrl)"
