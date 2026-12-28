#requires -Version 7.2
# Exchanges are restricted to the exact prior build for the requested step.
[CmdletBinding()]
param(
    [Parameter(Mandatory)][string] $GameDir,
    [Parameter(Mandatory)][string] $BaseLibDll,
    [switch] $VerifyOnly,
    [switch] $UpgradeFrom032,
    [switch] $UpgradeFrom033,
    [switch] $UpgradeFrom034
)
Set-StrictMode -Version Latest
$ErrorActionPreference = 'Stop'
$game = (Get-Item -LiteralPath $GameDir).FullName
$mods = Get-Item -LiteralPath (Join-Path $game 'mods')
if (!$mods.PSIsContainer -or $mods.LinkType) { throw "Expected a normal local mods directory." }
$target = Join-Path $mods.FullName 'ClaudeLady'
$dist = (Get-Item -LiteralPath (Join-Path $PSScriptRoot '..\dist\ClaudeLady')).FullName
$names = @('ClaudeLady.dll','ClaudeLady.pck','ClaudeLady.json')
function Read-LadyManifest([string] $Path) {
    Get-Content -LiteralPath $Path -Raw -Encoding utf8 | ConvertFrom-Json
}
function Assert-LadyCopy([string] $Folder) {
    $items = @(Get-ChildItem -LiteralPath $Folder -Force)
    if ((Get-Item -LiteralPath $Folder).LinkType -or $items.Count -ne 3) { throw "Unexpected directory $Folder" }
    foreach ($item in $items) {
        if ($item.LinkType -or $item.PSIsContainer -or $item.Name -cnotin $names) { throw "Unexpected file $item" }
        $hash = (Get-FileHash -LiteralPath $item.FullName -Algorithm SHA256).Hash
        if ($hash -cne $expected[$item.Name]) { throw "Different file at $($item.FullName). No replacement attempted." }
    }
}
function Assert-LadyGameClosed {
    if (Get-Process -Name 'SlayTheSpire2','sts2' -ErrorAction SilentlyContinue) { throw "Close the game before installation." }
}
$release = Read-LadyManifest (Join-Path $game 'release_info.json')
$manifest = Read-LadyManifest (Join-Path $dist 'ClaudeLady.json')
$base = Get-Item -LiteralPath $BaseLibDll
$lib = Read-LadyManifest (Join-Path $base.DirectoryName 'BaseLib.json')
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
Assert-LadyCopy $dist
$upgrades = @($UpgradeFrom032, $UpgradeFrom033, $UpgradeFrom034) | Where-Object { $_.IsPresent }
if (@($upgrades).Count -gt 1) { throw 'Choose one prior build.' }
$upgrade = $upgrades -and !$VerifyOnly -and (Test-Path -LiteralPath $target)
$nextVersion = 'v0.3.3'
$backupName = 'ClaudeLady-before-balance-v0.3.2'
$prior = @{
    'ClaudeLady.dll'='0640ED0DBBE1D76EF608380D37015C2C7F32F09814E71A879B48EE72F476D579'
    'ClaudeLady.json'='C798258CF965B3707B9BEC8B8B6C5094FBECE1D7EE3407D5EF0197AE069F0CA3'
    'ClaudeLady.pck'='3814A8A3AA6BA4EDA9AD666CEBC0245DA3A6D4DC9078E54BF068462EDD986B92'
}
if ($UpgradeFrom033) {
    $nextVersion = 'v0.3.4'
    $backupName = 'ClaudeLady-before-art-v0.3.3'
    $prior = @{
        'ClaudeLady.dll'='9ED86A4575E372EF02BDC3A7A139B2C30897B6848BBBBA44F6C7BD4511E4F7B4'
        'ClaudeLady.json'='C91E96CCCC332E8CA310C701BFB1AE344DE81F37BCB9BE73A580C2C8976C2670'
        'ClaudeLady.pck'='3814A8A3AA6BA4EDA9AD666CEBC0245DA3A6D4DC9078E54BF068462EDD986B92'
    }
}
if ($UpgradeFrom034) {
    $nextVersion = 'v0.3.5'
    $backupName = 'ClaudeLady-before-nightingale-v0.3.4'
    $prior = @{
        'ClaudeLady.dll'='F5CEEEC6C32DAAE3BE3653FA068ACB19138CA65E39A67985076472F8C9786609'
        'ClaudeLady.json'='53333E81F21CE92D943F5AEC5E2FEFF58698CB7A4E3390DAFDD60ACCDF8F0EBE'
        'ClaudeLady.pck'='30CAF756FB81B57967F826AD5DF2CFBF1E14197C4CB5356539BAC91C74DEFBF2'
    }
}
function Assert-LadyOriginal {
    $expected = $prior
    Assert-LadyCopy $target
}
if ($upgrade) {
    if ($manifest.version -cne $nextVersion) { throw "This upgrade is only for $nextVersion." }
    Assert-LadyOriginal
}
if ($upgrade -or !(Test-Path -LiteralPath $target)) {
    if ($VerifyOnly) { throw 'ClaudeLady is not installed.' }
    Assert-LadyGameClosed
    # Prepare outside mod discovery. Publish the entire directory with a no-overwrite rename.
    $stage = Join-Path $game ('.ClaudeLady-staging-' + [Guid]::NewGuid().ToString('N'))
    if ([IO.Path]::GetDirectoryName($stage) -ne $game -or [IO.Path]::GetDirectoryName($target) -ne $mods.FullName -or
        [IO.Path]::GetFileName($target) -cne 'ClaudeLady') { throw 'Unexpected install path.' }
    $created = New-Item -Path $stage -ItemType Directory
    if ($created.FullName -ne $stage -or $created.LinkType) { throw 'Unexpected stage.' }
    foreach ($name in $names) { [IO.File]::Copy((Join-Path $dist $name),(Join-Path $stage $name),$false) }
    Assert-LadyCopy $stage
    Assert-LadyGameClosed
    if ($upgrade) {
        $out = Get-Item -LiteralPath (Join-Path $PSScriptRoot '../output')
        $backup = Join-Path $out.FullName $backupName
        if ($out.LinkType -or $out.Parent.FullName -ne (Get-Item -LiteralPath $PSScriptRoot).Parent.FullName -or
            [IO.Path]::GetDirectoryName($backup) -ne $out.FullName -or (Test-Path -LiteralPath $backup) -or
            [IO.Path]::GetPathRoot($backup) -ne [IO.Path]::GetPathRoot($target)) { throw 'Invalid or occupied backup path' }
        Assert-LadyOriginal
        Assert-LadyGameClosed
        [IO.Directory]::Move($target,$backup)
        try {
            [IO.Directory]::Move($stage,$target)
        } catch {
            if (!(Test-Path -LiteralPath $target)) { [IO.Directory]::Move($backup,$target) }
            throw
        }
        Write-Output "ORIGINAL_PRESERVED $backup"
    } else {
        [IO.Directory]::Move($stage,$target)
    }
}
Assert-LadyCopy $target
foreach ($name in $names) { Write-Output "$name $($expected[$name])" }
Write-Output "INSTALL_VERIFIED $target $($manifest.version) | game $($release.version) | BaseLib $($lib.version)"
