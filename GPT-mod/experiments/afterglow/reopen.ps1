# Validate the public ZIP itself. All writes stay in a new scratch directory.
[CmdletBinding()]
param(
    [Parameter(Mandatory)][string]$Folder,
    [Parameter(Mandatory)][string]$Work,
    [Parameter(Mandatory)][string]$Prototype,
    [Parameter(Mandatory)][string]$Godot,
    [Parameter(Mandatory)][string]$GodotConsole,
    [string]$TrackPath,
    [ValidateSet('d3d12','vulkan')][string]$SampleDriver='d3d12'
)
$ErrorActionPreference = 'Stop'
$root = (Resolve-Path -LiteralPath $Folder).Path
$workRoot = (Resolve-Path -LiteralPath $Work).Path
$zip = Join-Path $root '留白-v0.3.9-照影试用.zip'
$report = Get-Content -LiteralPath "$root/离线检查.json" -Raw -Encoding utf8 | ConvertFrom-Json -AsHashtable
if ($report.version -cne 'v0.3.9' -or (Get-FileHash -LiteralPath $zip).Hash -ne $report.archive_sha256){throw 'Archive mismatch'}
$files = @('Liubai/Liubai.json','Liubai/Liubai.dll','Liubai/Liubai.pck')
$archive = [System.IO.Compression.ZipFile]::OpenRead($zip)
try {
    if ($archive.Entries.Count -ne 3 -or (Compare-Object -CaseSensitive -ReferenceObject $files -DifferenceObject @($archive.Entries.FullName))){
        throw 'Unexpected trial entries'
    }
} finally { $archive.Dispose() }
$unpacked = Join-Path $workRoot ('verified-'+[guid]::NewGuid().ToString('N'))
if (!$TrackPath) { $TrackPath = Join-Path ((Get-Content "$workRoot/motion.log" -First 1) -replace '^Scratch ','') 'tracks.json' }
$TrackPath = (Resolve-Path -LiteralPath $TrackPath).Path
Expand-Archive -LiteralPath $zip -DestinationPath $unpacked
foreach ($name in $files) {
    if ((Get-FileHash -LiteralPath "$unpacked/$name").Hash -ne $report.files[$name]){throw "Bad entry $name"}
    if ((Get-FileHash -LiteralPath "$workRoot/release/$name").Hash -ne $report.files[$name]){throw "Stale control $name"}
}
$build = Join-Path $unpacked 'Liubai'
& "$Prototype/check_build.ps1" -BuildPath $build *> "$unpacked/binary.log"
if (!(Select-String -LiteralPath "$unpacked/binary.log" -Pattern 'METADATA_OK v0.3.9' -Quiet)){throw 'Binary mismatch'}
python -B "$Prototype/Pack/pack.py" --godot $GodotConsole --output $build --verify-only *> "$unpacked/mount.log"
if ($LASTEXITCODE -or !(Select-String -LiteralPath "$unpacked/mount.log" -Pattern 'LIUBAI_VERIFY_OK textures=296' -Quiet)){throw 'PCK validation failed'}
$proof = 56,185,230,373,480,541,617,726,847,989,1130,1241,1345,1430,1499
& "$PSScriptRoot/rehearse.ps1" -Godot $Godot -Build $build -Work $unpacked -Prototype $Prototype -TrackPath $TrackPath -CheckOnly -SampleFrames $proof -SampleDriver $SampleDriver -ControlPack "$workRoot/release/Liubai/Liubai.pck"
foreach ($frame in $proof) {
    $leaf = 'stage-{0:D3}.png' -f $frame
    $original = Get-FileHash -LiteralPath "$unpacked/frames/unpackedControl/$leaf"
    $fresh = Get-FileHash -LiteralPath "$unpacked/frames/remount/$leaf"
    if ($original.Hash -ne $fresh.Hash){throw "Different remounted frame $frame"}
}
python -B "$PSScriptRoot/compare_capture.py" "$workRoot" "$unpacked" "$zip" "$SampleDriver"
if ($LASTEXITCODE) {throw 'Remount or comparison to original capture failed'}
"REOPEN_OK v0.3.9 $($proof.Length) identical control frames on $SampleDriver"
"Scratch $unpacked"
