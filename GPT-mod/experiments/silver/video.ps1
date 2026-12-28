param([Parameter(Mandatory)][string] $Frames,[Parameter(Mandatory)][string] $Encoder,[Parameter(Mandatory)][string] $Share)
$ErrorActionPreference='Stop'
$Frames=(Resolve-Path -LiteralPath $Frames).Path
$Share=(Resolve-Path -LiteralPath $Share).Path
if ((Split-Path -Leaf $Share) -ne '银结双相') {throw 'Preview location'}
$clip=Join-Path $Share '结饰'
$sequence=Join-Path $Frames 'motion'
if ((Get-ChildItem -LiteralPath $sequence -Filter '*.png' -File|Measure-Object).Count -ne 816) {throw 'Incomplete sequence'}
$pathMask=Join-Path $sequence '%04d.png'
Copy-Item -LiteralPath (Join-Path $sequence '0000.png') -Destination (Join-Path $clip '起笔.png')
function Write-LiubaiFilm([int]$start,[int]$count,[string]$dest,[bool]$useVp){
    $names=@('-hide_banner','-nostdin','-y','-loglevel','error','-framerate','60','-start_number',"$start",'-i',$pathMask,'-frames:v',"$count",'-an','-pix_fmt','yuv420p','-threads','4')
    if ($useVp){$names+=@('-c:v','libvpx-vp9','-row-mt','1','-threads','4','-tile-columns','1','-speed','6','-crf','20','-b:v','0','-g','12')}
    else {$names+=@('-c:v','libx264','-threads','4','-preset','fast','-crf','15','-g','12','-movflags','+faststart')}
    & $Encoder @names $dest
    if($LASTEXITCODE){throw "Could not encode $dest"}
    Write-Output "$(Split-Path -Leaf $dest) $((Get-Item -LiteralPath $dest).Length)"
}
Write-LiubaiFilm 0 816 (Join-Path $Share '银结双相.mp4') $false
$i=0
foreach($pair in 'cc','ww','cw','wc'){
    Write-LiubaiFilm $i 204 (Join-Path $clip "$pair.webm") $true
    $i+=204
}
