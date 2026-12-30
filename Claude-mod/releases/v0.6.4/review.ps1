#requires -Version 7.2
param(
    [ValidateSet('layer','proof')][string]$Mode = 'proof',
    [Parameter(Mandatory)][string]$Engine,
    [string]$PackagePath=(Join-Path $PSScriptRoot 'build/ClaudeLady/ClaudeLady.pck')
)
$ErrorActionPreference='Stop'
$Engine=[IO.Path]::GetFullPath($Engine)
$work=Join-Path $PSScriptRoot 'build/view'
$dest=Join-Path $PSScriptRoot 'build/proof'
$source=(Get-Item -LiteralPath $PackagePath).FullName
$script=Join-Path $PSScriptRoot 'checks/terrace.gd'
if (-not (Test-Path -LiteralPath $source -PathType Leaf)) {throw 'Build the PCK first'}
foreach($p in @($work,$dest,(Join-Path $work 'home'),(Join-Path $work 'roam'),(Join-Path $work 'local'))){
    New-Item -ItemType Directory -Force -Path $p | Out-Null
}
$launch=$work
$runner='res://check.gd'
$logName="$Mode.log"
Copy-Item -LiteralPath $script -Destination (Join-Path $work 'check.gd')
@"
config_version=5
[application]
config/name="GalleryReview"
[rendering]
renderer/rendering_method="gl_compatibility"
environment/defaults/default_clear_color=Color(0.18,0.13,0.19,1)
[threading]
worker_pool/max_threads=2
"@ | Set-Content -LiteralPath (Join-Path $work 'project.godot') -Encoding utf8NoBOM
$settings = @{
    LADY_PROOF_DIR = $dest
    LADY_PROOF_PCK = $source
    SCENE_ROOT = $PSScriptRoot
    VIEW_TAG = $Mode
    USERPROFILE=Join-Path $work 'home'
    HOME=Join-Path $work 'home'
    APPDATA=Join-Path $work 'roam'
    LOCALAPPDATA=Join-Path $work 'local'
    TEMP=$work
    TMP=$work
}
$log="$Mode.log"
$flags=@('--display-driver','windows','--audio-driver','Dummy','--rendering-method','gl_compatibility',
    '--rendering-driver','opengl3_angle','--single-window','--resolution','1280x720','--minimized',
    '--disable-render-loop','--max-fps','90','--quit-after','5500','--path','.','--log-file',$logName,'--script',$runner)
$saved = @{}
try {
    foreach($name in $settings.Keys){
        $saved[$name] = [Environment]::GetEnvironmentVariable($name,'Process')
        [Environment]::SetEnvironmentVariable($name,$settings[$name],'Process')
    }
    $test=Start-Process -FilePath $Engine -ArgumentList $flags -WorkingDirectory $launch -WindowStyle Hidden -Wait -PassThru
} finally {
    foreach($name in $saved.Keys){
        [Environment]::SetEnvironmentVariable($name,$saved[$name],'Process')
    }
}
$report=Get-Content -LiteralPath (Join-Path $work $log) -Raw
Write-Output $report
if ($test.ExitCode -ne 0 -or $report -notmatch 'TERRACE_VIEW_OK' -or $report -match 'ERROR:|SHADER ERROR|SCRIPT ERROR'){throw 'Native preview failed'}
