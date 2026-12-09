$ErrorActionPreference = "Stop"

$repoRoot = Split-Path -Parent $MyInvocation.MyCommand.Path
$psDir = Join-Path $repoRoot "photoshop-mcp"
$prDir = Join-Path $repoRoot "premiere-pro-mcp"

Write-Host "=== Setting up Adobe Creative MCP (Photoshop + Premiere Pro) ===" -ForegroundColor Cyan

Write-Host "`n[1/4] Building photoshop-mcp..." -ForegroundColor Yellow
Push-Location $psDir
npm install
if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
npm run build
if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
powershell -ExecutionPolicy Bypass -File (Join-Path $psDir "scripts\install-cep.ps1")
Pop-Location

Write-Host "`n[2/4] Building premiere-pro-mcp..." -ForegroundColor Yellow
Push-Location $prDir
npm install
if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
npm run build
if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
powershell -ExecutionPolicy Bypass -File (Join-Path $prDir "scripts\install-cep.ps1")
Pop-Location

Write-Host "`n[3/4] Generating local .mcp.json..." -ForegroundColor Yellow
$psIndex = (Join-Path $psDir "dist\index.js") -replace "\\", "/"
$prIndex = (Join-Path $prDir "dist\index.js") -replace "\\", "/"
$psTemp = (Join-Path $env:TEMP "photoshop-mcp-bridge") -replace "\\", "/"
$prTemp = (Join-Path $env:TEMP "premiere-mcp-bridge") -replace "\\", "/"

New-Item -ItemType Directory -Path $psTemp -Force | Out-Null
New-Item -ItemType Directory -Path $prTemp -Force | Out-Null

$mcpConfig = @{
  mcpServers = @{
    photoshop = @{
      command = "node"
      args = @($psIndex)
      env = @{ PHOTOSHOP_TEMP_DIR = $psTemp }
    }
    "premiere-pro" = @{
      command = "node"
      args = @($prIndex)
      env = @{ PREMIERE_TEMP_DIR = $prTemp }
    }
  }
} | ConvertTo-Json -Depth 5

$mcpOutPath = Join-Path $repoRoot ".mcp.json"
[System.IO.File]::WriteAllText($mcpOutPath, $mcpConfig, (New-Object System.Text.UTF8Encoding($false)))

Write-Host "`n[4/4] Done!" -ForegroundColor Green
Write-Host "Generated: $mcpOutPath"
Write-Host ""
Write-Host "Next steps:"
Write-Host "  1. Restart Adobe Photoshop and open: Window > Extensions (legacy) > Photoshop MCP Bridge"
Write-Host "  2. Restart Adobe Premiere Pro and open: Window > Extensions > MCP Bridge"
Write-Host "  3. Point your AI client (Claude Desktop, Cursor, Windsurf, Claude Code) to .mcp.json"
