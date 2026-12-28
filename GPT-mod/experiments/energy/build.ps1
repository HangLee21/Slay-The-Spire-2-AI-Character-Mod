#requires -Version 7.2
[CmdletBinding()]
param(
 [Parameter(Mandatory)][string]$GameDir,
 [Parameter(Mandatory)][string]$BaseLibDll,
 [Parameter(Mandatory)][string]$Godot,
 [switch]$PublishTrial
)
$ErrorActionPreference='Stop'
$env:PYTHONUTF8='1'
$env:DOTNET_PROCESSOR_COUNT=3
$env:DOTNET_NOLOGO='1'
$energy=$PSScriptRoot
$game=(Resolve-Path -LiteralPath $GameDir).Path
$baseDll=(Resolve-Path -LiteralPath $BaseLibDll).Path
$gBin=(Resolve-Path -LiteralPath $Godot).Path
$staging=python -B "$energy/stage.py"
$staging|ForEach-Object {Write-Host $_}
if($LASTEXITCODE -or $staging[-1] -notmatch '^STAGE_OK (.+)$'){throw 'Failed to prepare the candidate.'}
$eStage=(Resolve-Path -LiteralPath $Matches[1]).Path
if(!(Split-Path -Leaf $eStage).Equals('GPT-mod') -or !(Split-Path -Leaf (Split-Path -LiteralPath $eStage)).StartsWith('liubai-fist-')){throw 'Unexpected output path'}
$eProto=Join-Path $eStage 'prototype'
$testPack=Join-Path (Split-Path -LiteralPath $eStage) 'publish/Liubai'
$proof=Join-Path (Split-Path -LiteralPath $eStage) 'proof'
New-Item -Path $proof -ItemType Directory -Force |Out-Null
function Invoke-CandidateCheck([string]$Name, [scriptblock]$Action) {
    $log=Join-Path $proof "$Name.log"
    & $Action *> $log
    if($LASTEXITCODE -ne 0) { Write-Output "$Name EXIT CODE $LASTEXITCODE"; Get-Content $log -Tail 12| ForEach-Object {$_.Substring(0,[math]::Min(145,$_.Length))};exit 1}
    Write-Output "$Name OK"
    Get-Content $log -Tail 2|ForEach-Object {$_.Substring(0,[math]::Min(128,$_.Length))}
}
Invoke-CandidateCheck "design" {python -B "$eStage/design/check_design.py"}
Invoke-CandidateCheck "art" {python -B "$eStage/design/art/check_art.py" --all}
Invoke-CandidateCheck "engine" {node "$energy/engine/test.cjs"}
Invoke-CandidateCheck "paired" {node "$energy/web/compare.cjs"}
$env:LIU_STRESS='1024'
Invoke-CandidateCheck "regress" {node "$energy/engine/regress.cjs"}
Invoke-CandidateCheck "game" {dotnet run --project "$eProto/Checks/Checks.csproj" --configuration Release}
Invoke-CandidateCheck "cross" {node "$eProto/Checks/compare.cjs"}
Invoke-CandidateCheck "rounds" {node "$eProto/Checks/compare_lines.cjs"}
Invoke-CandidateCheck "cues" {dotnet run --project "$eProto/CueChecks/CueChecks.csproj" --configuration Release}
Invoke-CandidateCheck "letter" {dotnet run --project "$eProto/LetterChecks/LetterChecks.csproj" --configuration Release}
Invoke-CandidateCheck "portraits" {dotnet run --project "$eProto/PortraitChecks/PortraitChecks.csproj" --configuration Release}

& "$eProto/compile.ps1" -GameDir "$game" -BaseLibDll "$baseDll" -OutputPath "$testPack" *> "$proof/compile.log"; if ($LASTEXITCODE) {Get-Content "$proof/compile.log" -Tail 7; exit 1}
Get-Content "$proof/compile.log" -Tail 4
python -B "$eProto/Pack/pack.py" --godot "$gBin" --output "$testPack" *> "$proof/pack.log"; if ($LASTEXITCODE) {Get-Content "$proof/pack.log" -Tail 7; exit 1}
Get-Content "$proof/pack.log" -Tail 4
python -B "$eProto/Pack/pack.py" --godot "$gBin" --output "$testPack" --verify-only *> "$proof/mount.log"; if ($LASTEXITCODE) {Get-Content "$proof/mount.log" -Tail 7; exit 1}
Get-Content "$proof/mount.log" -Tail 3
(Get-FileHash "$testPack/Liubai.dll").Hash
& "$eProto/check_build.ps1" -BuildPath "$testPack" *> "$proof/binary.log"; if ($LASTEXITCODE) {Get-Content "$proof/binary.log" -Tail 7; exit 1}
Get-Content "$proof/binary.log" -Tail 5

if($PublishTrial) {
 Invoke-CandidateCheck "web" {node "$energy/web/ship.cjs"}
 Invoke-CandidateCheck "bundle" {python -B "$energy/publish.py" (Split-Path -LiteralPath $eStage)}
}
Write-Output "VERIFIED $testPack"

