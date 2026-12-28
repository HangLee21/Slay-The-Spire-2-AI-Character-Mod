# Offline rehearsals from two finished PCKs. No Steam launch or installation.
[CmdletBinding()]
param(
    [Parameter(Mandatory)][string]$Godot,
    [Parameter(Mandatory)][string]$Build,
    [Parameter(Mandatory)][string]$Work,
    [Parameter(Mandatory)][string]$Prototype,
    [string]$TrackPath,
    [string]$Previous,
    [string]$FFmpeg,
    [switch]$CheckOnly
)
$ErrorActionPreference = 'Stop'
$action = $PSScriptRoot
$wrk = [IO.Path]::GetFullPath($Work)
$fr = Join-Path $wrk 'frames'
$empty = Join-Path $wrk 'movie-studio'
$gRender = (Resolve-Path -LiteralPath $Godot).Path
$pProto = (Resolve-Path -LiteralPath $Prototype).Path
$newpack = (Resolve-Path -LiteralPath (Join-Path $Build 'Liubai.pck')).Path
if ((Get-Content (Join-Path $Build 'Liubai.json') -Raw | ConvertFrom-Json).version -ne 'v0.3.8') { throw 'Expected the v0.3.8 trial.' }
if (!(Test-Path -LiteralPath (Join-Path $pProto 'MotionChecks/rig.gd'))) { throw 'Missing motion harness.' }
if (!$TrackPath) { $TrackPath = Join-Path ((Get-Content "$wrk/motion.log" -First 1) -replace '^Scratch ','') 'tracks.json' }
$tracks = (Resolve-Path -LiteralPath $TrackPath).Path
if (!$CheckOnly) {
    if (!$FFmpeg -or !$Previous) { throw 'Supply the previous build directory and ffmpeg, or choose -CheckOnly.' }
    $ff = (Resolve-Path -LiteralPath $FFmpeg).Path
    $origPck = (Resolve-Path -LiteralPath (Join-Path $Previous 'Liubai.pck')).Path
    if ((Get-Content (Join-Path $Previous 'Liubai.json') -Raw | ConvertFrom-Json).version -ne 'v0.3.7') { throw 'Expected the v0.3.7 baseline.' }
    foreach ($path in @('release.mp4', 'earlier.mp4')) {
        if (Test-Path -LiteralPath (Join-Path $wrk $path)) { throw 'Use a new work folder for film output.' }
    }
}
New-Item -ItemType Directory -Force -Path $empty | Out-Null
if (Test-Path -LiteralPath "$empty/project.godot") { throw 'Use an empty Godot project folder inside Work.' }
@'
config_version=5
[application]
config/name="Liubai - Moonwake rehearsal"
config/features=PackedStringArray("4.5", "Mobile")
boot_splash/show_image=false
[display]
window/size/viewport_width=128
window/size/viewport_height=72
window/size/initial_position_type=0
window/size/initial_position=Vector2i(-18000,-18000)
[rendering]
renderer/rendering_method="mobile"
environment/defaults/default_clear_color=Color(0.1, 0.065, 0.17, 1)
'@ | Set-Content -LiteralPath "$empty/project.godot" -Encoding utf8NoBOM
function Start-RiverTrial([string]$Name,[string]$Mode='sample',[string]$Pack,[string]$Overlay='-',[string]$Driver='d3d12'){
$place=Join-Path $fr $Name
$log=Join-Path $wrk ("render-"+$Name+"-"+$Mode)
$sceneHome=$empty
New-Item -ItemType Directory -Path $place -Force|Out-Null
Copy-Item -LiteralPath "$action/preview.gd","$pProto/MotionChecks/rig.gd" -Destination $sceneHome -Force
Get-ChildItem -LiteralPath $action -Filter 'demo_*.gd'|ForEach-Object {Copy-Item -LiteralPath $_.FullName -Destination $sceneHome -Force}
$method=if($Driver -eq 'd3d12'){'mobile'}else{'gl_compatibility'}
$names=@('--audio-driver','Dummy','--position','-18000,-18000','--resolution','128x72','--rendering-method',$method,'--rendering-driver',$Driver,'--disable-vsync','--path',('"' + $sceneHome + '"'),'--log-file',('"' + $log + '.log"'),'--script','res://preview.gd','--quit-after','1300','--',('"'+$Pack+'"'),('"'+$tracks+'"'),$Mode,('"'+$place+'"'),('"'+$Overlay+'"'))
if($Mode -in @('check','stress')){ $names=@('--headless','--path',('"'+$sceneHome+'"'),'--script','res://preview.gd','--quit-after','6','--',('"'+$Pack+'"'),('"'+$tracks+'"'),$Mode,('"'+$place+'"'),('"'+$Overlay+'"')) }
$p=Start-Process -FilePath $gRender -WindowStyle Hidden -WorkingDirectory $sceneHome -ArgumentList $names -RedirectStandardOutput ($log+'-stdout.log') -RedirectStandardError ($log+'-stderr.log') -PassThru -Wait
$errLog=Get-Content -LiteralPath ($log+'-stderr.log') -ErrorAction SilentlyContinue |Select-String -Pattern '^ERROR:|^SCRIPT ERROR:|^PREVIEW_FAILURE|^Failed'| Select-Object -First 4
if(($p.ExitCode -ne 0) -or $errLog -or -not (Select-String -LiteralPath ($log+'-stdout.log') -Pattern 'TIDE_OK' -Quiet)){Get-Content -LiteralPath ($log+'-stderr.log') -First 14;Get-Content ($log+'-stdout.log') -First 4;throw "Render $Name $Mode failed"}
Get-Content ($log+'-stdout.log') -Tail 1
}
function Start-RiverFilm([string]$name,[string]$pack){
 $portSelection=[System.Net.Sockets.TcpListener]::new([System.Net.IPAddress]::Loopback,0)
 $portSelection.Start()
 $env:LIUBAI_RECORD_PORT=$portSelection.LocalEndpoint.Port.ToString()
 $portSelection.Stop()
 $stream="tcp://127.0.0.1:"+$env:LIUBAI_RECORD_PORT+"?listen=1&listen_timeout=20000"
 $dest=Join-Path $wrk ($name+'.mp4')
 $encoder=Start-Process -FilePath $ff -WorkingDirectory $empty -PassThru -WindowStyle Hidden -RedirectStandardOutput "$wrk/encoder-$name.out" -RedirectStandardError "$wrk/encoder-$name.log" -ArgumentList @('-hide_banner','-loglevel','error','-nostdin','-f','rawvideo','-pixel_format','rgb24','-video_size','1280x720','-framerate','60','-i',$stream,'-frames:v','780','-c:v','libx264','-threads','4','-pix_fmt','yuv420p','-an','-crf','14','-preset','veryfast','-movflags','+faststart','-n',('"'+$dest+'"'))
 try {Start-RiverTrial $name 'film' $pack '-'} finally {
   if (-not $encoder.WaitForExit(40000)){throw 'Encoder did not complete.'}
   if($encoder.ExitCode -ne 0){Get-Content "$wrk/encoder-$name.log" -Tail 8;throw 'Encoder failed'}
 }
 & $ff -hide_banner -loglevel info -i "$dest" -an -f null - *> "$wrk/movie-$name.log"
 if($LASTEXITCODE -ne 0 -or !(Select-String -LiteralPath "$wrk/movie-$name.log" -Pattern 'frame=\s*780\s' -Quiet)) {Get-Content "$wrk/movie-$name.log" -Tail 8; throw 'Bad video'}
 Get-Content "$wrk/movie-$name.log" | Select-String -Pattern "Duration|Video: h264|frame=\s*780" |ForEach-Object {$_.Line.Substring(0,[math]::Min(154,$_.Line.Length))}
}

Start-RiverTrial release stress $newpack
Get-Content "$wrk/render-release-stress-stdout.log" -Tail 3
if (!$CheckOnly) {
    $before=$env:LIUBAI_RECORD_PORT
    try {
        Start-RiverFilm release $newpack
        Start-RiverTrial release proof $newpack
        Start-RiverFilm earlier $origPck
        Start-RiverTrial protected protected $newpack
        Start-RiverTrial gl sample $newpack '-' opengl3
        Start-RiverTrial confirm proof $newpack
        $was=$env:LIUBAI_PROOF_FRAMES
        try {
            $env:LIUBAI_PROOF_FRAMES='355,364,378,390,505,513,521,528,537'
            Start-RiverTrial crowd crowd $newpack
            $env:LIUBAI_PROOF_FRAMES='75,378,513,651,670,690'
            Start-RiverTrial wide wide $newpack
            Start-RiverTrial classic classic $newpack
            $env:LIUBAI_PROOF_FRAMES='38,41,45,66,72,75,76,85,98,111,376,514,518,670,677,692'
            Start-RiverTrial detail draft $newpack
            $env:LIUBAI_PROOF_FRAMES='65,220,378,513,666'
            Start-RiverTrial baseline draft $origPck
        } finally { $env:LIUBAI_PROOF_FRAMES=$was }
        python -B "$action/check_frames.py" "$wrk" "$ff"
        if ($LASTEXITCODE) { throw 'The repeated renders diverged.' }
    } finally { $env:LIUBAI_RECORD_PORT=$before }
}
