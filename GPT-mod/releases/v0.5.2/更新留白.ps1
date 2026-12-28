#requires -Version 5.1
<#
单次本机更新。关游戏后双击同名 CMD。支持从已核对的 v0.2.0、v0.2.1、v0.3.0、v0.3.1、v0.3.2、v0.3.3、v0.4.0、v0.5.0 或 v0.5.1 更新到双结正式版。
-CheckOnly 只核对版本和文件。-RehearseFrom 只在新建的隔离目录中演练，参数为上版的 Liubai 文件夹。
#>
[CmdletBinding(DefaultParameterSetName='Install')]
param(
    [Parameter(ParameterSetName='Check')][switch] $CheckOnly,
    [Parameter(Mandatory=$true,ParameterSetName='Practice')][string] $RehearseFrom
)
Set-StrictMode -Version Latest
$ErrorActionPreference = 'Stop'
# Windows PowerShell started from a different edition can inherit its module path.
if (-not (Get-Command -Name Get-FileHash -ErrorAction SilentlyContinue)) {
    Import-Module -Name (Join-Path $PSHOME 'Modules\Microsoft.PowerShell.Utility\Microsoft.PowerShell.Utility.psd1') -Force
}
Add-Type -AssemblyName System.IO.Compression
Add-Type -AssemblyName System.IO.Compression.FileSystem

$v020 = @{
    'Liubai.json'='1089CDAFB915020647713D889BE881FDB8FD84DFD546EC29BDBE86105CE08D48'
    'Liubai.dll'='D07A77C03B43A24BAD192888E0D40D724839659B78FCFAA1890068E0293E45B2'
    'Liubai.pck'='FC9C5BC4B4DB822659019C4847942F5DF4AAE47FB17CEBE0315B64D762272108'
}
$v021 = @{
    'Liubai.json'='804DDF317F6595340BC0435DE1E7D3D96112AF1E69673267ECD927B53D06DC8C'
    'Liubai.dll'='4343F73CAF0232C58C69BC8B275C5A63F22C3DF204E2C1E78F0C628B94B3ABB3'
    'Liubai.pck'='38BBAB168F48D5A8387A8374824B982155E8F6AC4554016B9C36807F7E1D0254'
}
$v030 = @{
    'Liubai.json'='6D04A1AE86E6D9DAA549331B7099DF006ED49A707B020D14B259777F6D9BE59C'
    'Liubai.dll'='58C40858C00A8F47E9E1A2E00233FB3E98D7F5817FFCBB91A79ABBA949B7573B'
    'Liubai.pck'='A4BF0DB701CA05AF01EA899F3F677B35A942431EC7C13F23C0FE24101DBE6520'
}
$v031 = @{
    'Liubai.json'='54F87121D512ADC2C7BDF62CA66AB88439940E3491FB1A8AA2D564154235DBBE'
    'Liubai.dll'='6AA91E898DB9CF24A9F33E2957CFF02409105910C80E9235EDE343F3ECCC522C'
    'Liubai.pck'='24CF56F6B652EB6E0AF76D333723543509274EA3ED651EC277FF9AA63C014B24'
}
$v032 = @{
    'Liubai.json'='2355E9087976A73B0E8B8CFEF80BCB4432EF1E421C634EBECC81754034F9177C'
    'Liubai.dll'='80957DED213D51E895EE28262239F70BB0FA6C9AB3C50CEBB8558967BB8F957B'
    'Liubai.pck'='86AF15CDE98A1BC7CFC454C6ED121EE6BD78718701A09FB911E5A6A262DD2718'
}
$v033 = @{
 'Liubai.json'='8C96878FDCD0EB632B3EBE35FC63B662F9BC63E8D333C4B3772F6C1C6E5494A9'
 'Liubai.dll'='C281033EEBBA416B68597B27D396E12814732D9972F851D51A5A359A3B1554FC'
 'Liubai.pck'='FF7000AFD53C6A5F2EA164166F9EEB233D4FFABC57675A42ED6A2232FD028FFE'
}
$v040 = @{
    'Liubai.json'='0C9E841CB12D22FAAF3F24ED70E0F65C640ECC2787A4A8D0D0597B454185FB20'
    'Liubai.dll'='E89AD1419B12FB52B888DA65A0EAE9FDF2D2C70875EBEBA202805931988ADFBF'
    'Liubai.pck'='2A6F28F319D010A4633DB2BEAE36FD6E167A503CA056157B0866D38BF4A60849'
}
$v051 = @{
    'Liubai.dll'='DF6C0A7EDD7C650C01A9ABE88EFF1854E3778F97710712257A5C58A7C2D33CD1'
    'Liubai.pck'='83688FD993F711F86654C32FC8F0F2450D625017781DDCCD9A7DE83291FE5FAB'
    'Liubai.json'='9983A7A863A975946F4AB93CDA6EE8F410A3DF51EA4601F54D68FC689F71DE1F'
}
$v050 = @{
    'Liubai.json'='66F2964D3D3CC1AC2A62C384B10B6EE2744D9A5B8A292C49E5D7B4718E34ED4C'
    'Liubai.dll'='DF6C0A7EDD7C650C01A9ABE88EFF1854E3778F97710712257A5C58A7C2D33CD1'
    'Liubai.pck'='FB49B6FB1514755E6612CBA660249A35CFF07DBE02B635BFC0BFB032A957D723'
}
$next = @{
    'Liubai.json'='E187BC313D6B1D8F699F008FC4BB251262089DE74FBA44C351514C9D05ACD654'
    'Liubai.dll'='DF6C0A7EDD7C650C01A9ABE88EFF1854E3778F97710712257A5C58A7C2D33CD1'
    'Liubai.pck'='CC9DC189881AF17911FCD94DE49A6F5728E3059C38B962F558E051F19D117D82'
}
$files = @('Liubai.pck','Liubai.dll','Liubai.json')
$bundle = Join-Path $PSScriptRoot '联机版\Liubai'
$practice = $PSCmdlet.ParameterSetName -eq 'Practice'

function Assert-PlainPath([string] $Path) {
    $entry = Get-Item -LiteralPath $Path -Force
    if ($entry.Attributes -band [IO.FileAttributes]::ReparsePoint) { throw "此路径为链接，已停止更新。$Path" }
}
function Get-Digest([string] $Path) {
    Assert-PlainPath $Path
    return (Get-FileHash -LiteralPath $Path -Algorithm SHA256).Hash
}
function Assert-Set([string] $Dir, [hashtable] $Expected, [switch] $AllowFlag) {
    Assert-PlainPath $Dir
    # The optional local stop flag is never replaced or packaged.
    $entries = @(Get-ChildItem -LiteralPath $Dir -Force)
    if ($AllowFlag) {
        foreach ($item in $entries) {
            if ($item.Name -eq 'disable-ailment-portraits.txt') {
                Assert-PlainPath $item.FullName
                if ($item.PSIsContainer -or $item.Length -ne 0) { throw "停用标记应是普通空文件。" }
            }
        }
        $entries = @($entries | Where-Object { $_.Name -ne 'disable-ailment-portraits.txt' })
    }
    if ($entries.Count -ne 3) { throw "文件夹内容有变动。$Dir" }
    foreach ($name in $files) {
        if ((Get-Digest (Join-Path $Dir $name)) -ne $Expected[$name]) { throw "文件校验失败，已停止。$name" }
    }
}
function Get-PriorSet([string] $Dir) {
    $manifestHash=Get-Digest (Join-Path $Dir 'Liubai.json')
    foreach ($known in @($v051, $v050, $v040, $v033, $v032, $v031, $v030, $v021, $v020)) {
        if ($manifestHash -eq $known['Liubai.json']) {
            Assert-Set $Dir $known -AllowFlag
            return $known
        }
    }
    throw '仅支持目录中三个文件与本机原始 v0.2.0、v0.2.1、v0.3.0、v0.3.1、v0.3.2、v0.3.3、v0.4.0、v0.5.0 或 v0.5.1 完全相同的版本。'
}
function Assert-Closed {
    if (-not $practice -and (Get-Process -Name SlayTheSpire2 -ErrorAction SilentlyContinue)) {
        throw '游戏还在运行。请先正常保存并完全退出，随后再打开更新留白。'
    }
}
function Get-SaveList([string] $Dir) {
    Assert-PlainPath $Dir
    $result = @{}
    $pending = New-Object 'System.Collections.Generic.Queue[string]'
    $pending.Enqueue($Dir)
    while ($pending.Count -gt 0) {
        $here = $pending.Dequeue()
        foreach ($child in Get-ChildItem -LiteralPath $here -Force) {
            if ($child.Attributes -band [IO.FileAttributes]::ReparsePoint) { throw '存档树含有链接。' }
            if ($child.PSIsContainer) {
                $pending.Enqueue($child.FullName)
            } else {
                $key = $child.FullName.Substring($Dir.Length+1).Replace('\','/')
                $result.Add($key,(Get-FileHash -LiteralPath $child.FullName -Algorithm SHA256).Hash)
            }
        }
    }
    if (-not $result.ContainsKey('settings.save') -or -not $result.ContainsKey('modded/profile2/saves/progress.save')) {
        throw '存档位置与首次测试不符。'
    }
    return $result
}
function Assert-Saves([string] $Dir, [hashtable] $Expected) {
    $state = Get-SaveList $Dir
    if ($state.Count -ne $Expected.Count) { throw '存档数量发生变化。' }
    foreach ($name in $Expected.Keys) {
        if ($state[$name] -ne $Expected[$name]) { throw '存档已变化，请等待同步结束。' }
    }
}
function Write-Snapshot([string] $Dir, [string] $Folder, [hashtable] $List) {
    $path = Join-Path $Folder 'SteamSaves.zip'
    $writer = [IO.Compression.ZipFile]::Open($path,[IO.Compression.ZipArchiveMode]::Create)
    try {
        foreach ($key in $List.Keys) {
            $null = [IO.Compression.ZipFileExtensions]::CreateEntryFromFile(
                $writer,(Join-Path $Dir $key),$key,[IO.Compression.CompressionLevel]::Fastest)
        }
    } finally { $writer.Dispose() }
    $reader = [IO.Compression.ZipFile]::OpenRead($path)
    try {
        if ($reader.Entries.Count -ne $List.Count) { throw '备份条目数不符。' }
        foreach ($entry in $reader.Entries) {
            $stream = $entry.Open()
            try { $hash = (Get-FileHash -InputStream $stream -Algorithm SHA256).Hash }
            finally { $stream.Dispose() }
            if ($hash -ne $List[$entry.FullName]) { throw '存档压缩包回读校验失败。' }
        }
    } finally { $reader.Dispose() }
    $List | ConvertTo-Json -Depth 3 | Set-Content -LiteralPath (Join-Path $Folder 'checksums.json') -Encoding UTF8
    ((Get-Digest $path)+'  SteamSaves.zip') | Set-Content -LiteralPath ($path+'.sha256') -Encoding ASCII
}
function New-UniqueDir([string] $Parent, [string] $Prefix) {
    $path = Join-Path $Parent ($Prefix+'-'+(Get-Date -Format 'yyyyMMdd-HHmmss')+'-'+[Guid]::NewGuid().ToString('N').Substring(0,8))
    return (New-Item -ItemType Directory -Path $path -ErrorAction Stop).FullName
}

if (-not $CheckOnly) { Assert-Closed }
Assert-Set $bundle $next
if ($practice) {
    $old = Get-PriorSet $RehearseFrom
    $root = New-UniqueDir ([IO.Path]::GetTempPath()) 'Liubai-Rehearsal'
    $target = (New-Item -ItemType Directory -Path (Join-Path $root 'mods\Liubai')).FullName
    foreach ($name in $files) { [IO.File]::Copy((Join-Path $RehearseFrom $name),(Join-Path $target $name)) }
    $account = (New-Item -ItemType Directory -Path (Join-Path $root 'example')).FullName
    $sample = (New-Item -ItemType Directory -Path (Join-Path $account 'modded\profile2\saves')).FullName
    [IO.File]::WriteAllText((Join-Path $account 'settings.save'),'{"test":true}')
    [IO.File]::WriteAllText((Join-Path $sample 'progress.save'),'{"practice":1}')
    [IO.File]::WriteAllText((Join-Path $sample 'current_run.save'),'{"do_not_modify":true}')
    $archives = $root
    $stagingHome = $root
} else {
    $game = 'E:\SteamLibrary\steamapps\common\Slay the Spire 2'
    $lib = 'E:\SteamLibrary\steamapps\workshop\content\2868840\3737335127\BaseLib\BaseLib.json'
    if ((Get-Content -Raw -LiteralPath (Join-Path $game 'release_info.json')|ConvertFrom-Json).version -ne 'v0.115.0' -or
        (Get-Content -Raw -LiteralPath $lib|ConvertFrom-Json).version -ne 'v3.4.10') { throw '当前游戏或 BaseLib 版本已变化，请重新核对。' }
    Assert-PlainPath (Join-Path $game 'mods')
    $target = Join-Path $game 'mods\Liubai'
    $steam = Join-Path $env:APPDATA 'SlayTheSpire2\steam'
    $players = @(Get-ChildItem -LiteralPath $steam -Directory | Where-Object {Test-Path -LiteralPath (Join-Path $_.FullName 'modded\profile2\saves\progress.save')})
    if ($players.Count -ne 1) { throw '未能唯一确认本机测试档，已停止。' }
    $account = $players[0].FullName
    $archives = 'E:\Liubai\Backups'
    $stagingHome = $PSScriptRoot
}
if ((Get-Digest (Join-Path $target 'Liubai.json')) -eq $next['Liubai.json']) {
    Assert-Set $target $next -AllowFlag
    Write-Output 'ALREADY_CURRENT 双结正式版 v0.5.2 的三个文件已全部就位。'
    return
}
$old = Get-PriorSet $target
if ($CheckOnly) {
    Write-Output 'UPDATE_CHECK_OK 三个旧文件与三个新文件匹配，未更改任何文件。'
    return
}
if ([IO.Path]::GetPathRoot($target) -ne [IO.Path]::GetPathRoot($stagingHome)) { throw '本机更新请在 E 盘原目录运行。' }
Assert-Closed
$previous = Get-SaveList $account
$folder = New-UniqueDir $archives 'Before-Liubai-0.5.2'
Write-Output ("BACKUP_AT "+$folder)
Write-Snapshot $account $folder $previous
$oldDir = (New-Item -ItemType Directory -Path (Join-Path $folder 'Liubai')).FullName
foreach ($name in $files) {
    [IO.File]::Copy((Join-Path $target $name),(Join-Path $oldDir $name))
    ($old[$name]+'  Liubai/'+$name) | Add-Content -LiteralPath (Join-Path $folder 'previous-mod.sha256') -Encoding ASCII
}
Assert-Set $oldDir $old
Write-Output ("BACKUP_OK "+$previous.Count+' 个档案文件与上版留白校验通过。')
$stage = New-UniqueDir $stagingHome 'Liubai-Staging'
foreach ($name in $files) { [IO.File]::Copy((Join-Path $bundle $name),(Join-Path $stage $name)) }
Assert-Set $stage $next
Assert-Set $target $old -AllowFlag
Assert-Saves $account $previous
Assert-Closed
$swapped = @()
try {
    foreach ($name in $files) {
        $destination = Join-Path $target $name
        if ((Get-Digest $destination) -ne $old[$name]) { throw '旧文件已变化。' }
        Assert-Closed
        [IO.File]::Replace((Join-Path $stage $name),$destination,[System.Management.Automation.Language.NullString]::Value)
        $swapped += $name
    }
    Assert-Set $target $next -AllowFlag
} catch {
    $failure = $_
    foreach ($name in $swapped) {
        Assert-Closed
        $destination = Join-Path $target $name
        if ((Get-Digest $destination) -ne $next[$name]) { throw '目标已变化，未强制回退，请核对备份。' }
        $copy = Join-Path $stage ($name+'.rollback')
        [IO.File]::Copy((Join-Path $oldDir $name),$copy)
        [IO.File]::Replace($copy,$destination,[System.Management.Automation.Language.NullString]::Value)
    }
    Assert-Set $target $old -AllowFlag
    throw $failure
}
[IO.Directory]::Delete($stage,$false)
Assert-Saves $account $previous
if ($practice) { Write-Output 'REHEARSAL_OK 隔离演练结束，没有接触游戏目录。' }
else { Write-Output 'INSTALLED_OK 双结正式版 v0.5.2 已安装，更新前后存档一致。' }
