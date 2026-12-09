$ErrorActionPreference = "Stop"

$scriptDir = Split-Path -Parent $MyInvocation.MyCommand.Path
$projectRoot = Split-Path -Parent $scriptDir
$sourceCep = Join-Path $projectRoot "cep-plugin"
$cepExtensionsDir = Join-Path $env:APPDATA "Adobe\CEP\extensions"
$targetCep = Join-Path $cepExtensionsDir "PhotoshopMCPBridgeCEP"

if (-not (Test-Path $sourceCep)) {
    throw "Source cep-plugin directory not found: $sourceCep"
}

if (-not (Test-Path $cepExtensionsDir)) {
    New-Item -ItemType Directory -Path $cepExtensionsDir -Force | Out-Null
}

if (Test-Path $targetCep) {
    Remove-Item -Path $targetCep -Recurse -Force
}

Copy-Item -Path $sourceCep -Destination $targetCep -Recurse -Force
Write-Host "Installed Photoshop CEP plugin to: $targetCep"

# Enable PlayerDebugMode for CSXS versions 9 through 16
foreach ($ver in 9..16) {
    $regPath = "HKCU:\Software\Adobe\CSXS.$ver"
    if (-not (Test-Path $regPath)) {
        New-Item -Path $regPath -Force | Out-Null
    }
    Set-ItemProperty -Path $regPath -Name "PlayerDebugMode" -Value "1" -Type String
}

Write-Host "Enabled CSXS PlayerDebugMode (CSXS.9 - CSXS.16)"
Write-Host "Restart Adobe Photoshop, then open Window > Extensions > Photoshop MCP Bridge."
