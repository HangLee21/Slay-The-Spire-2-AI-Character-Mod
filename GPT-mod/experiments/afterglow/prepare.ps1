# Rebuild the independent trial without editing the source tree, installed mod or saves.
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
$env:PYTHONUTF8 = '1'
$src = (Resolve-Path -LiteralPath $MoonwakeSource).Path
$pack = (Resolve-Path -LiteralPath $MoonwakeBuild).Path
$gBin = (Resolve-Path -LiteralPath $GodotConsole).Path
$z = [IO.Path]::GetFullPath($Work)
$verSrc = $PSScriptRoot
$mod = Join-Path $z 'GPT-mod'
$trial = Join-Path $mod 'prototype'
$cpack = Join-Path $z 'release/Liubai'
$clean = Join-Path $z 'clean'
if (Test-Path -LiteralPath $z) { throw 'Choose an unused working directory.' }
foreach ($file in @("$src/prototype/Liubai.json","$pack/Liubai.json")) {
    if ((Get-Content -LiteralPath $file -Raw | ConvertFrom-Json).version -ne 'v0.3.8') {throw 'Expected Moonwake 0.3.8'}
}
if (!(Test-Path -LiteralPath "$pack/Liubai.pck")){throw 'Previous build missing'}
New-Item -ItemType Directory -Path $clean -Force | Out-Null
@'
config_version=5
[application]
config/name="Afterglow inventory"
config/features=PackedStringArray("4.5")
'@ | Set-Content -LiteralPath "$clean/project.godot" -Encoding utf8NoBOM

function Confirm-AfterglowResult([string]$Name) {
    if ($LASTEXITCODE) {
        if (Test-Path -LiteralPath "$z/$Name.log") {Get-Content -LiteralPath "$z/$Name.log" -Tail 9}
        throw "Stage failed $Name"
    }
    if (Test-Path -LiteralPath "$z/$Name.log") {Get-Content -LiteralPath "$z/$Name.log" -Tail 1}
}
python -B "$verSrc/stage.py" "$src" "$mod" new
Confirm-AfterglowResult 'stage'
# The code fixtures read staged sources directly. Import textures once, after compilation.
foreach ($name in 'Checks','PortraitChecks','CueChecks') {
    dotnet run --project "$trial/$name/$name.csproj" -c Release *> "$z/test-$name.log"
    Confirm-AfterglowResult "test-$name"
}
foreach ($name in 'compare','compare_lines') {
    node "$trial/Checks/$name.cjs" *> "$z/test-$name.log"
    Confirm-AfterglowResult "test-$name"
}
& "$trial/compile.ps1" -GameDir $GameDir -BaseLibDll $BaseLibDll -OutputPath $cpack *> "$z/compile.log"
if (!(Test-Path -LiteralPath "$cpack/Liubai.dll")){throw 'Compilation failed'}
python -B "$trial/Pack/pack.py" --godot $gBin --output $cpack *> "$z/pack.log"
Confirm-AfterglowResult 'pack'
python -B "$trial/Pack/pack.py" --godot $gBin --output $cpack --verify-only *> "$z/mount.log"
Confirm-AfterglowResult 'mount'
& "$trial/check_build.ps1" -BuildPath $cpack *> "$z/binary.log"
if (!(Select-String -LiteralPath "$z/binary.log" -Pattern 'METADATA_OK v0.3.9' -Quiet)){throw 'Unexpected dll'}
python -B "$trial/MotionChecks/check.py" --godot $gBin --pck "$cpack/Liubai.pck" --negative-controls *> "$z/motion.log"
Confirm-AfterglowResult 'motion'
Copy-Item -LiteralPath "$verSrc/inventory.gd" -Destination $clean
& $gBin --headless --path $clean --script res://inventory.gd --quit-after 6 -- "$cpack/Liubai.pck" "$z/v039.json" v039
Confirm-AfterglowResult 'inventory'
& $gBin --headless --path $clean --script res://inventory.gd --quit-after 6 -- "$pack/Liubai.pck" "$z/v038.json" v038
Confirm-AfterglowResult 'previous inventory'
python -B "$verSrc/verify_source.py" "$src" "$z"
Confirm-AfterglowResult 'source'
"READY $cpack"
