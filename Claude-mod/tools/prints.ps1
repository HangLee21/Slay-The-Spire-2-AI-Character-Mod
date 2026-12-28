#requires -Version 7.2
# Encode the single-file reader's copies at the original pixel dimensions.
# Source PNGs and the native import path stay untouched. No crop or retouch.
[CmdletBinding()]
param([string]$FFmpeg)
Set-StrictMode -Version Latest
$ErrorActionPreference='Stop'
$root=Split-Path -Path $PSScriptRoot -Parent
$cache=Join-Path $root 'web/prints'
$index=Join-Path $cache 'index.json'
$rows=Get-Content -LiteralPath (Join-Path $root 'art/album.json') -Raw -Encoding utf8 | ConvertFrom-Json -AsHashtable
$entries=[ordered]@{hero='hero.png';cup='story/cup.png'}
foreach($row in $rows) {
    $entries[$row.id]=$row.file
    if($row.Contains('alternative')){ $entries[$row.id+'-old']=$row.alternative.file }
}
$emblems=Get-Content -LiteralPath (Join-Path $root 'art/icons.json') -Raw -Encoding utf8 | ConvertFrom-Json -AsHashtable
foreach($emblem in $emblems){
    if($emblem.file -cne "icons/$($emblem.id).png"){throw "Unexpected icon path $($emblem.file)"}
    $entries['icon-'+$emblem.id]=$emblem.file
}
if(!$FFmpeg){
    $ff=Get-Command ffmpeg -ErrorAction SilentlyContinue
    if($ff){$FFmpeg=$ff.Source}
    else{$FFmpeg=python -B -c 'import imageio_ffmpeg; print(imageio_ffmpeg.get_ffmpeg_exe())'}
}
if(!$FFmpeg -or !(Test-Path -LiteralPath $FFmpeg -PathType Leaf)){throw 'Supply an FFmpeg binary with libwebp using -FFmpeg.'}
[void][IO.Directory]::CreateDirectory($cache)
$prior=@{}
if(Test-Path -LiteralPath $index){$prior=Get-Content -LiteralPath $index -Raw -Encoding utf8 | ConvertFrom-Json -AsHashtable}
$rowsOut=[ordered]@{}
foreach($code in $entries.Keys){
    if($code -cnotmatch '^(hero|cup|icon-[A-Z]\d\d|[A-Z]\d\d(-old)?)$'){throw "Unexpected asset key $code"}
    $source=Join-Path $root 'art' $entries[$code]
    $dest=Join-Path $cache "$code.webp"
    $hash=(Get-FileHash -Algorithm SHA256 -LiteralPath $source).Hash
    if(!$prior.Contains($code) -or $prior[$code].source -ne $hash -or
      !(Test-Path -LiteralPath $dest) -or $prior[$code].encoded -ne (Get-FileHash -LiteralPath $dest).Hash){
        & $FFmpeg -nostdin -hide_banner -loglevel error -y -i $source -frames:v 1 -c:v libwebp -quality 91 -compression_level 5 $dest
        if($LASTEXITCODE){throw "WebP encoding failed for $code"}
    }
    $rowsOut[$code]=[ordered]@{source=$hash;encoded=(Get-FileHash -Algorithm SHA256 -LiteralPath $dest).Hash}
}
$rowsOut | ConvertTo-Json -Depth 4 | Set-Content -Encoding utf8 -LiteralPath $index
Write-Output "READER_ART_OK $($rowsOut.Count) images at original resolution"
