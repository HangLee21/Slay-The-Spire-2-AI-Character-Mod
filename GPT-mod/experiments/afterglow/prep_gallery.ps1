param(
    [Parameter(Mandatory)][string]$Work,
    [Parameter(Mandatory)][string]$Godot,
    [Parameter(Mandatory)][string]$FFmpeg
)
$ErrorActionPreference = "Stop"
$root = (Resolve-Path -LiteralPath $Work).Path
$scene = Join-Path $root 'movie-studio'
$chunks = Join-Path $root 'clips'
$pck = Join-Path $root 'release/Liubai/Liubai.pck'
if (!(Test-Path -LiteralPath "$scene/project.godot") -or !(Test-Path -LiteralPath $pck)){
    throw 'Build the trial pack and run rehearse.ps1 first.'
}
if (Test-Path -LiteralPath "$chunks/00.mp4"){
    throw 'These clips already exist. Use a clean work directory for a new recording.'
}
Copy-Item -LiteralPath "$PSScriptRoot/medals.gd" -Destination $scene -Force
& $Godot --headless --path $scene --script res://medals.gd --quit-after 5 -- $pck "$root/icons"
if ($LASTEXITCODE -or @(Get-ChildItem "$root/icons/*.png").Count -ne 19){throw 'Failed to read trial power icons'}
New-Item -ItemType Directory -Path $chunks -Force | Out-Null
# Retain B-frame decode times. Shifting them would add a 2-frame offset on seeks.
& $FFmpeg -nostdin -loglevel error -n -i "$root/archive.mp4" -map 0:v:0 -c copy -avoid_negative_ts disabled -f segment -segment_format mp4 -segment_time 4 -segment_time_delta 0.008 -reset_timestamps 1 -segment_format_options 'movflags=+faststart' "$chunks/%02d.mp4"
if ($LASTEXITCODE -or @(Get-ChildItem "$chunks/*.mp4").Count -ne 28){throw 'Splitting the gallery failed'}
"GALLERY_OK 19 power icons, 28 video clips"
