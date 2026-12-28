#requires -Version 7.2
[CmdletBinding()]
param([Parameter(Mandatory)][string] $OutputPath)
Set-StrictMode -Version Latest
$ErrorActionPreference='Stop'
$out=(Resolve-Path -LiteralPath $OutputPath).Path
$source=Join-Path $out '原型测试/Liubai'
$script=Get-Content -LiteralPath (Join-Path $PSScriptRoot 'Update.ps1.in') -Raw -Encoding utf8
$manifest=Get-Content -Raw -LiteralPath (Join-Path $source 'Liubai.json')|ConvertFrom-Json
if ($manifest.id -cne 'Liubai' -or $manifest.version -cne 'v0.4.0') { throw 'Expected a v0.4.0 release.' }
foreach ($ext in 'json','dll','pck') {
    $hash=(Get-FileHash -LiteralPath (Join-Path $source ('Liubai.'+$ext)) -Algorithm SHA256).Hash
    $script=$script.Replace(("@@"+$ext.ToUpperInvariant()+"@@"),$hash)
}
if ($script.Contains('@@')) {throw 'Unresolved token.'}
$cmd=@'
@echo off
setlocal
"%SystemRoot%\System32\WindowsPowerShell\v1.0\powershell.exe" -NoLogo -NoProfile -File "%~dpn0.ps1"
set "code=%errorlevel%"
if "%code%"=="0" (echo Update verified.) else (echo Update stopped. Please read the message above.)
pause
exit /b %code%
'@
[IO.File]::WriteAllText((Join-Path $out '更新留白.ps1'),($script.TrimEnd() -replace "\r?\n","`r`n")+"`r`n",[Text.UTF8Encoding]::new($true))
[IO.File]::WriteAllText((Join-Path $out '更新留白.cmd'),($cmd.TrimEnd() -replace "\r?\n","`r`n")+"`r`n",[Text.Encoding]::ASCII)
Write-Output 'BUILT_UPDATER v0.4.0'
