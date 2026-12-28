param([string]$FFmpeg,[string]$Previous,[string]$Current,[string]$Output)
$ErrorActionPreference='Stop'
if (Test-Path -LiteralPath $Output){ throw "Output already exists" }
& $FFmpeg -v error -xerror -nostdin -threads 2 -i $Previous -threads 2 -i $Current -filter_complex "[0:v]pad=iw+8:ih:0:0:color=0x211e2c[left];[left][1:v]hstack=inputs=2:shortest=1[pair]" -map "[pair]" -an -c:v libx264 -preset veryfast -threads 3 -crf 15 -g 30 -pix_fmt yuv420p -movflags +faststart -n $Output
if ($LASTEXITCODE){throw 'Comparison video failed'}
$check=& $FFmpeg -hide_banner -nostdin -v error -xerror -threads 2 -i $Output -progress pipe:1 -nostats -f null -
if ($LASTEXITCODE -or !($check -contains 'frame=720') -or !($check -contains 'progress=end')){throw 'Incomplete comparison video'}
Write-Output 'PAIR_OK frames=720'
