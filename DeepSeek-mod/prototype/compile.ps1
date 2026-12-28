#requires -Version 7.2
[CmdletBinding()]
param(
  [Parameter(Mandatory)][string] $GameDir,
  [Parameter(Mandatory)][string] $BaseLibDll,
  [string] $OutputPath = (Join-Path $PSScriptRoot '../dist/DeepSeekFish'),
  [string] $Compiler = ''
)
Set-StrictMode -Version Latest
$ErrorActionPreference = 'Stop'
python -B (Join-Path $PSScriptRoot "generate.py") --check
if ($LASTEXITCODE -ne 0) { throw "Run python -B prototype/generate.py before compiling." }
$game = (Resolve-Path -LiteralPath $GameDir).Path
$managed = Join-Path $game 'data_sts2_windows_x86_64'
$base = (Resolve-Path -LiteralPath $BaseLibDll).Path
$destination = [IO.Path]::GetFullPath($OutputPath)
foreach ($dir in @($game, (Split-Path -Path $base -Parent))) {
    if ($destination.Equals($dir, 'OrdinalIgnoreCase') -or $destination.StartsWith($dir + '\', 'OrdinalIgnoreCase')) {
        throw "Only use a separate build directory, outside the game and BaseLib."
    }
}
if (-not $Compiler) {
    $sdk = dotnet --list-sdks | ForEach-Object {
        if ($_ -match '^(\d+\.\d+\.\d+) \[(.+)\]$' -and [version]$Matches[1] -ge [version]'8.0.100') {
            [pscustomobject]@{Version = [version]$Matches[1]; Directory = Join-Path $Matches[2] $Matches[1]}
        }
    } | Sort-Object Version -Descending | Select-Object -First 1
    if (-not $sdk) { throw 'Install a .NET SDK with C# 12 or later.' }
    $Compiler = Join-Path $sdk.Directory 'Roslyn\bincore\csc.dll'
}
foreach ($dep in @('sts2.dll', '0Harmony.dll', 'GodotSharp.dll', 'System.Private.CoreLib.dll')) {
    if (-not (Test-Path -LiteralPath (Join-Path $managed $dep) -PathType Leaf)) { throw "Missing $dep in $managed" }
}
$files = @($PSScriptRoot, "$PSScriptRoot\Visuals") |
    ForEach-Object { Get-ChildItem -LiteralPath $_ -Filter '*.cs' -File } | Sort-Object FullName
$references = Get-ChildItem -LiteralPath $managed -Filter '*.dll' -File |
    Where-Object {
        try { $null = [Reflection.AssemblyName]::GetAssemblyName($_.FullName); $true }
        catch [System.BadImageFormatException] { $false }
    } | Sort-Object FullName
$temp = Join-Path ([IO.Path]::GetTempPath()) ("DeepSeekFish-build-" + [guid]::NewGuid().ToString("N"))
[void][IO.Directory]::CreateDirectory($temp)
$rsp = Join-Path $temp 'build.rsp'
$dll = Join-Path $temp 'DeepSeekFish.dll'
try {
    $argsList = @(
      '/nologo', '/nostdlib+', '/target:library', '/langversion:12', '/nullable:enable'
      '/deterministic+', '/optimize+', '/utf8output', '/warn:4', '/warnaserror+', ('/out:"' + $dll + '"')
    )
    $argsList += $references | ForEach-Object { '/reference:"' + $_.FullName + '"' }
    $argsList += '/reference:"' + $base + '"'
    $argsList += $files | ForEach-Object { '"' + $_.FullName + '"' }
    [IO.File]::WriteAllLines($rsp, $argsList, [Text.UTF8Encoding]::new($true))
    dotnet $Compiler /noconfig "@$rsp"
    if ($LASTEXITCODE -ne 0) { throw 'Compilation failed.' }
    $name = [Reflection.AssemblyName]::GetAssemblyName($dll)
    if ($name.Name -ne 'DeepSeekFish') { throw "Assembly name mismatch." }
    [void][IO.Directory]::CreateDirectory($destination)
    Copy-Item -LiteralPath $dll -Destination $destination -Force
    Copy-Item -LiteralPath (Join-Path $PSScriptRoot 'DeepSeekFish.json') -Destination $destination -Force
    Write-Output ("{0} | {1} sources | {2} local managed references | {3} bytes" -f $name, $files.Count, ($references.Count+1), (Get-Item -LiteralPath $dll).Length)
}
finally {
    foreach ($file in @($rsp, $dll)) {
        if (Test-Path -LiteralPath $file -PathType Leaf) { Remove-Item -LiteralPath $file -Force }
    }
    if (Test-Path -LiteralPath $temp -PathType Container) { [IO.Directory]::Delete($temp) }
}
