#requires -Version 7.2
# No game, network, NuGet feeds or user profile settings are needed.
[CmdletBinding()]
param()
Set-StrictMode -Version Latest
$ErrorActionPreference = 'Stop'
$previous = $env:APPDATA
try {
    $env:APPDATA = Join-Path ([IO.Path]::GetTempPath()) 'ClaudeLady-local-tests'
    [void][IO.Directory]::CreateDirectory($env:APPDATA)
    python -B (Join-Path $PSScriptRoot '../generate.py') --check
    if ($LASTEXITCODE) { throw 'Stale source or localization' }
    dotnet run --project (Join-Path $PSScriptRoot 'Checks.csproj') --configuration Release
    if ($LASTEXITCODE) { throw 'Native rules check failed' }
    node (Join-Path $PSScriptRoot 'compare.cjs')
    if ($LASTEXITCODE) { throw 'Browser comparison failed' }
}
finally { $env:APPDATA = $previous }
