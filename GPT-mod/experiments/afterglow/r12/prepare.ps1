# Rebuild the same trial with just the four landscape changes, without
# writing into the first trial, its recording directory or the Steam folder.
[CmdletBinding()]
param(
    [Parameter(Mandatory)][string]$MoonwakeSource,
    [Parameter(Mandatory)][string]$MoonwakeBuild,
    [Parameter(Mandatory)][string]$Work,
    [Parameter(Mandatory)][string]$GameDir,
    [Parameter(Mandatory)][string]$BaseLibDll,
    [Parameter(Mandatory)][string]$GodotConsole
)
$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
$source = [IO.Path]::GetFullPath($Work) + '-source'
if ((Test-Path -LiteralPath $Work) -or (Test-Path -LiteralPath $source)){throw 'Use a fresh work directory'}
New-Item -ItemType Directory -Path $source | Out-Null
foreach ($n in 'scenes','art','visuals','checks','inventory.gd','stage.py','verify_source.py','prepare.ps1') {
    Copy-Item -LiteralPath "$root/$n" -Destination $source -Recurse
}
foreach ($n in 'combat.gd','place_shore.gd','place_dragon.gd','ink_place.gdshader','scenery.gd','camp.tscn','nightlight.gd','nightlight.gdshader') {
    $file=if (Test-Path "$PSScriptRoot/scenes/$n"){"$PSScriptRoot/scenes/$n"}else{"$root/r11/scenes/$n"}
    Copy-Item -LiteralPath $file -Destination "$source/scenes" -Force
}
$stage=Get-Content -LiteralPath "$source/stage.py" -Raw
$filter="if f.suffix in ('.gd','.gdshader'):"
if (!$stage.Contains($filter)){throw 'Stage scene filter changed'}
$stage.Replace($filter,"if f.suffix in ('.gd','.gdshader') or f.name=='camp.tscn':")|Set-Content -LiteralPath "$source/stage.py" -Encoding utf8NoBOM
& "$source/prepare.ps1" @PSBoundParameters

