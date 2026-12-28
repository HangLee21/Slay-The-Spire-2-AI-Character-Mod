#requires -Version 7.2
param([string] $Game,[string] $Work)
$ErrorActionPreference='Stop'
$managed=Join-Path $Game 'data_sts2_windows_x86_64'
$sdk=dotnet --list-sdks | ForEach-Object {
    if ($_ -match '^(\d+\.\d+\.\d+) \[(.+)\]$' -and [version]$Matches[1] -ge [version]'8.0.100') {
        [PSCustomObject]@{Version=[version]$Matches[1]; Path=Join-Path $Matches[2] $Matches[1]}
    }
} | Sort-Object Version -Descending | Select-Object -First 1
if(!$sdk){throw 'Need .NET SDK 8 or newer'}
$compiler=Join-Path $sdk.Path 'Roslyn/bincore/csc.dll'
$refs=Get-ChildItem -LiteralPath $managed -Filter *.dll -File|Where-Object {
    try { $null=[Reflection.AssemblyName]::GetAssemblyName($_.FullName); $true } catch [System.BadImageFormatException] { $false }
} | Sort-Object FullName
$dest=Join-Path $Work 'mods/SilentBrush/SilentBrush.dll'
$argsList=@('/nologo','/nostdlib+','/langversion:12','/nullable:enable','/target:library','/deterministic+','/optimize+','/utf8output','/warn:4','/warnaserror+',('/out:"'+$dest+'"'))
$argsList+=$refs|ForEach-Object {'/reference:"'+$_.FullName+'"'}
$argsList+='"'+(Join-Path $PSScriptRoot 'SilentBrush.cs')+'"'
$argsList+='"'+(Join-Path $Work 'Routes.cs')+'"'
$rsp=Join-Path $Work 'compile.rsp'
[IO.File]::WriteAllLines($rsp,$argsList,[Text.UTF8Encoding]::new($true))
dotnet $compiler /noconfig "@$rsp"
if($LASTEXITCODE -ne 0 -or ([Reflection.AssemblyName]::GetAssemblyName($dest)).Name -ne 'SilentBrush'){throw 'Compilation failed'}
Write-Output 'COMPILE_OK SilentBrush.dll'
