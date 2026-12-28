#requires -Version 7.2
param([string]$Game,[string]$Work)
$ErrorActionPreference='Stop'
$Work=(Resolve-Path -LiteralPath $Work).Path
$Managed=Join-Path $Game 'data_sts2_windows_x86_64'
$compiler=dotnet --list-sdks | ForEach-Object {if ($_ -match '^(\d+\.\d+\.\d+) \[(.+)\]$') {Join-Path $Matches[2] ($Matches[1]+'/Roslyn/bincore/csc.dll')}}|Select-Object -Last 1
$rsp=Join-Path $Work 'check.rsp'
$exe=Join-Path $Work 'Check.dll'
$lines=Get-Content -LiteralPath (Join-Path $Work 'compile.rsp') |Where-Object {$_ -Match '^/reference:'}
$lines+=@('/nologo','/nostdlib+','/langversion:12','/nullable:enable','/target:exe','/optimize+',('/out:"'+$exe+'"'),('"'+(Join-Path $PSScriptRoot 'Check.cs')+'"'))
[IO.File]::WriteAllLines($rsp,$lines,[Text.UTF8Encoding]::new($true))
dotnet $compiler /noconfig "@$rsp"
if ($LASTEXITCODE) { throw 'Check build failed' }
[IO.File]::WriteAllText((Join-Path $Work 'Check.runtimeconfig.json'),'{"runtimeOptions":{"tfm":"net9.0","framework":{"name":"Microsoft.NETCore.App","version":"9.0.0"}}}')
dotnet $exe $Managed $Work
if ($LASTEXITCODE) { throw 'Check failed' }
