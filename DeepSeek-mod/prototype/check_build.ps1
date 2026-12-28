#requires -Version 7.2
[CmdletBinding()]
param([string]$BuildPath=(Join-Path $PSScriptRoot '../dist/DeepSeekFish'))
Set-StrictMode -Version Latest
$ErrorActionPreference='Stop'
$files=@(Get-ChildItem -LiteralPath $BuildPath -Force)
if(Compare-Object @('DeepSeekFish.json','DeepSeekFish.dll','DeepSeekFish.pck') $files.Name -CaseSensitive){throw 'Unexpected release contents'}
$manifest=Get-Content -LiteralPath (Join-Path $BuildPath DeepSeekFish.json) -Raw | ConvertFrom-Json
$dll=[Reflection.AssemblyName]::GetAssemblyName((Join-Path $BuildPath DeepSeekFish.dll))
if($manifest.id -cne $dll.Name -or !$manifest.has_pck -or !$manifest.has_dll -or !$manifest.affects_gameplay -or
    $manifest.dependencies[0].id -cne 'BaseLib' -or $dll.Version.ToString(3) -cne $manifest.version.TrimStart('v')) { throw 'Manifest and DLL disagree' }
$stream=[IO.File]::OpenRead((Join-Path $BuildPath DeepSeekFish.pck))
try {
    if ($stream.Length -lt 1024 -or [IO.BinaryReader]::new($stream).ReadUInt32() -ne 0x43504447) {throw 'Bad PCK signature'}
} finally {$stream.Dispose()}
Write-Output "BUILD_OK $($dll.FullName)"
