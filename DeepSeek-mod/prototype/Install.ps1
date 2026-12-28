#requires -Version 7.2
# First local installation. Existing installations are compared, never overwritten.
[CmdletBinding()]
param(
    [Parameter(Mandatory)][string] $GameDir,
    [Parameter(Mandatory)][string] $BaseLibDll,
    [switch] $VerifyOnly
)
Set-StrictMode -Version Latest
$ErrorActionPreference = 'Stop'
$game = (Get-Item -LiteralPath $GameDir).FullName
$mods = Get-Item -LiteralPath (Join-Path $game 'mods')
if (!$mods.PSIsContainer -or $mods.LinkType) { throw "Expected a normal local mods directory." }
$target = Join-Path $mods.FullName 'DeepSeekFish'
$dist = (Get-Item -LiteralPath (Join-Path $PSScriptRoot '..\dist\DeepSeekFish')).FullName
$names = @('DeepSeekFish.dll','DeepSeekFish.pck','DeepSeekFish.json')
function Read-FishManifest([string] $Path) {
    Get-Content -LiteralPath $Path -Raw -Encoding utf8 | ConvertFrom-Json
}
function Assert-FishCopy([string] $Folder) {
    $items = @(Get-ChildItem -LiteralPath $Folder -Force)
    if ((Get-Item -LiteralPath $Folder).LinkType -or $items.Count -ne 3) { throw "Unexpected directory $Folder" }
    foreach ($item in $items) {
        if ($item.LinkType -or $item.PSIsContainer -or $item.Name -cnotin $names) { throw "Unexpected file $item" }
        $hash = (Get-FileHash -LiteralPath $item.FullName -Algorithm SHA256).Hash
        if ($hash -cne $expected[$item.Name]) { throw "Different file at $($item.FullName). No replacement attempted." }
    }
}
function Assert-FishGameClosed {
    if (Get-Process -Name 'SlayTheSpire2' -ErrorAction SilentlyContinue) { throw "Close the game before installation." }
}
$release = Read-FishManifest (Join-Path $game 'release_info.json')
$manifest = Read-FishManifest (Join-Path $dist 'DeepSeekFish.json')
$base = Get-Item -LiteralPath $BaseLibDll
$lib = Read-FishManifest (Join-Path $base.DirectoryName 'BaseLib.json')
if ($base.Name -ine 'BaseLib.dll' -or $lib.id -cne 'BaseLib' -or
    !(Test-Path -LiteralPath (Join-Path $base.DirectoryName 'BaseLib.pck') -PathType Leaf) -or
    !(Test-Path -LiteralPath (Join-Path $game 'SlayTheSpire2.exe') -PathType Leaf)) { throw 'Missing game or BaseLib.' }
if ([version]$release.version.TrimStart('v') -lt [version]$manifest.min_game_version -or
    [version]$lib.version.TrimStart('v') -lt [version]$manifest.dependencies[0].min_version) { throw "Unsupported references." }
& "$PSScriptRoot/check_build.ps1" -BuildPath $dist
& "$PSScriptRoot/Checks/bindings.ps1" -GameDir $game -BaseLibDll $base.FullName -BuildPath $dist
$expected = @{}
foreach ($name in $names) {
    $expected[$name] = (Get-FileHash -LiteralPath (Join-Path $dist $name) -Algorithm SHA256).Hash
}
Assert-FishCopy $dist
if (!(Test-Path -LiteralPath $target)) {
    if ($VerifyOnly) { throw 'DeepSeekFish is not installed.' }
    Assert-FishGameClosed
    # Prepare outside mod discovery. Publish the entire directory with a no-overwrite rename.
    $stage = Join-Path $game ('.DeepSeekFish-staging-' + [Guid]::NewGuid().ToString('N'))
    if ([IO.Path]::GetDirectoryName($stage) -ne $game -or [IO.Path]::GetDirectoryName($target) -ne $mods.FullName -or
        [IO.Path]::GetFileName($target) -cne 'DeepSeekFish') { throw 'Unexpected install path.' }
    $created = New-Item -Path $stage -ItemType Directory
    if ($created.FullName -ne $stage -or $created.LinkType) { throw 'Unexpected stage.' }
    foreach ($name in $names) { [IO.File]::Copy((Join-Path $dist $name),(Join-Path $stage $name),$false) }
    Assert-FishCopy $stage
    Assert-FishGameClosed
    [IO.Directory]::Move($stage,$target)
}
Assert-FishCopy $target
foreach ($name in $names) { Write-Output "$name $($expected[$name])" }
Write-Output "INSTALL_VERIFIED $target $($manifest.version) | game $($release.version) | BaseLib $($lib.version)"
