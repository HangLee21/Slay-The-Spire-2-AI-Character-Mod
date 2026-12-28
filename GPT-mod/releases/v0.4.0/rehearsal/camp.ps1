[CmdletBinding()]
param([string]$Godot,[string]$Pack,[string]$Work,[string]$FFmpeg,[string]$Out,[switch]$Overlay)
$ErrorActionPreference='Stop'
if(Test-Path $Work){throw 'New rehearsal folder required'}
$studio="$Work/studio"
$frames="$Work/frames"
New-Item -ItemType Directory $studio,$frames|Out-Null
Copy-Item "$PSScriptRoot/camp_reel.gd" -Destination $studio
$extra=if($Overlay){"$PSScriptRoot/scenes"}else{'-'}
$mode=if($Overlay){'proof'}else{'movie'}
$names=@('--audio-driver','Dummy','--position','-18000,-18000','--resolution','128x72','--rendering-method','mobile','--rendering-driver','vulkan','--disable-vsync','--path',('"'+$studio+'"'),'--log-file',('"'+$Work+'/camp.log"'),'--script','res://camp_reel.gd','--quit-after','1200','--',('"'+$Pack+'"'),('"'+$extra+'"'),('"'+$frames+'"'),$mode)
$p=Start-Process -FilePath $Godot -WindowStyle Hidden -WorkingDirectory $studio -ArgumentList $names -RedirectStandardOutput "$Work/out.log" -RedirectStandardError "$Work/err.log" -PassThru -Wait
if($p.ExitCode -or (Select-String 'ERROR|SCRIPT ERROR' -Path "$Work/err.log" -Quiet) -or !(Select-String '^CAMP_OK' -Path "$Work/out.log" -Quiet)){Get-Content "$Work/err.log" -First 12;Get-Content "$Work/out.log" -Tail 3;throw 'Camp rehearsal'}
Get-Content "$Work/out.log" -Tail 1
if(!$Overlay){
    & $FFmpeg -nostdin -v error -threads 3 -framerate 60 -i "$frames/camp-%03d.png" -an -pix_fmt yuv420p -c:v libx264 -threads 3 -crf 15 -preset veryfast -g 30 -movflags +faststart -n "$Out/篝火小憩.mp4"
    if($LASTEXITCODE){throw 'Camp encoding'}
    $check=& $FFmpeg -v error -xerror -nostdin -threads 2 -i "$Out/篝火小憩.mp4" -progress pipe:1 -nostats -f null -
    if($LASTEXITCODE -or !($check -contains 'frame=384') -or !($check -contains 'progress=end')){throw 'Camp movie incomplete'}
    Copy-Item "$frames/camp-240.png" -Destination "$Out/篝火小憩.png"
}
