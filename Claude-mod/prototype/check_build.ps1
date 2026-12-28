#requires -Version 7.2
# Inspect ECMA-335 metadata. This never loads the mod, BaseLib or the game.
[CmdletBinding()]
param([string] $BuildPath=(Join-Path $PSScriptRoot '../dist/ClaudeLady'), [switch]$NativeOnly)
Set-StrictMode -Version Latest
$ErrorActionPreference = 'Stop'
$folder = (Resolve-Path -LiteralPath $BuildPath).Path
function Read-ClaudeLadyFile([string]$Path) {
    Get-Content -LiteralPath $Path -Raw -Encoding utf8 | ConvertFrom-Json -AsHashtable -Depth 64
}
function Assert-ClaudeLadyCheck([bool]$Condition, [string]$Failure) {
    if (!$Condition) { throw $Failure }
}
function Get-ClaudeLadyMetadataName($Handle) {
    $row=[System.Reflection.Metadata.Ecma335.MetadataTokens]::GetRowNumber($Handle)
    switch ($Handle.Kind.ToString()) {
        'TypeDefinition' { $target=$reader.GetTypeDefinition([System.Reflection.Metadata.Ecma335.MetadataTokens]::TypeDefinitionHandle($row)) }
        'TypeReference'  { $target=$reader.GetTypeReference([System.Reflection.Metadata.Ecma335.MetadataTokens]::TypeReferenceHandle($row)) }
        default { return '' }
    }
    $reader.GetString($target.Name)
}
function Get-ClaudeLadyAnnotations($Type) {
    $values=@{}
    foreach ($attributeHandle in $Type.GetCustomAttributes()) {
        $attribute=$reader.GetCustomAttribute($attributeHandle)
        if ($attribute.Constructor.Kind.ToString() -ne 'MemberReference') { continue }
        $index=[System.Reflection.Metadata.Ecma335.MetadataTokens]::GetRowNumber($attribute.Constructor)
        $member=$reader.GetMemberReference([System.Reflection.Metadata.Ecma335.MetadataTokens]::MemberReferenceHandle($index))
        $name=(Get-ClaudeLadyMetadataName $member.Parent) -replace 'Attribute$',''
        if ($name -notin 'Pool','CustomID','ModInitializer') { continue }
        $blob=$reader.GetBlobReader($attribute.Value)
        Assert-ClaudeLadyCheck ($blob.ReadUInt16() -eq 1) "Malformed $name"
        $values[$name]=$blob.ReadSerializedString()
    }
    return $values
}
if (!$NativeOnly) {
$files = @(Get-ChildItem -LiteralPath $folder -Force)
$diff = Compare-Object -CaseSensitive @('ClaudeLady.json','ClaudeLady.dll','ClaudeLady.pck') @($files.Name)
Assert-ClaudeLadyCheck (($null -eq $diff) -and @($files | Where-Object PSIsContainer).Count -eq 0) 'Expected exactly ClaudeLady.json, ClaudeLady.dll and ClaudeLady.pck'
}
$manifest=Read-ClaudeLadyFile (Join-Path $folder 'ClaudeLady.json')
Assert-ClaudeLadyCheck ($manifest.id -ceq 'ClaudeLady' -and $manifest.has_pck -and $manifest.has_dll -and $manifest.affects_gameplay) 'Invalid manifest'
Assert-ClaudeLadyCheck ($manifest.dependencies.Count -eq 1 -and $manifest.dependencies[0].id -ceq 'BaseLib') 'Unexpected dependency'
Assert-ClaudeLadyCheck ((Get-FileHash (Join-Path $PSScriptRoot 'ClaudeLady.json')).Hash -ceq (Get-FileHash (Join-Path $folder 'ClaudeLady.json')).Hash) 'Manifest differs from source'
$dll=Join-Path $folder 'ClaudeLady.dll'
$asm=[System.Reflection.AssemblyName]::GetAssemblyName($dll)
Assert-ClaudeLadyCheck ($asm.Name -ceq 'ClaudeLady' -and ('v'+$asm.Version.ToString(3)) -ceq $manifest.version) 'Assembly name/version mismatch'
$data=Join-Path $PSScriptRoot '../design'
$cards=Read-ClaudeLadyFile (Join-Path $data 'cards.json')
$items=Read-ClaudeLadyFile (Join-Path $data 'items.json')
$expected=@{
   LadyCard=@($cards.id)+@('D01')
   LadyRelic=@($items | Where-Object type -eq '遗物' | ForEach-Object id)
   LadyPotion=@($items | Where-Object type -eq '药水' | ForEach-Object id)
   LadyPower=@($cards | Where-Object type -eq '能力' | ForEach-Object {'Aura'+$_.id}) + @('AuraR13')
}
$stream=[IO.File]::OpenRead($dll)
try {
    $pe=[System.Reflection.PortableExecutable.PEReader]::new($stream)
    $reader=[System.Reflection.Metadata.PEReaderExtensions]::GetMetadataReader($pe)
    $refs=@(foreach ($h in $reader.AssemblyReferences) { $reader.GetString($reader.GetAssemblyReference($h).Name) })
    foreach ($ref in 'BaseLib','GodotSharp','0Harmony','sts2') {
        Assert-ClaudeLadyCheck ($refs -ccontains $ref) "Missing reference $ref"
    }
    Assert-ClaudeLadyCheck (@($refs | Where-Object {$_ -notmatch '^(System\.|BaseLib$|GodotSharp$|0Harmony$|sts2$)'}).Count -eq 0) 'Unexpected non-framework reference'
    $types=@{}
    $attrs=@{}

    foreach ($h in $reader.TypeDefinitions) {
        $type=$reader.GetTypeDefinition($h)
        if ($reader.GetString($type.Namespace) -cne 'ClaudeLady') { continue }
        $id=$reader.GetString($type.Name)
        $types[$id]=Get-ClaudeLadyMetadataName $type.BaseType
        $attrs[$id]=Get-ClaudeLadyAnnotations $type
    }
    $bind=@{LadyClaude='CustomCharacterModel'; LadyHooks='CustomSingletonModel'; LadyCardPool='CustomCardPoolModel'
            LadyRelicPool='CustomRelicPoolModel'; LadyPotionPool='CustomPotionPoolModel'}
    foreach ($t in $bind.Keys) { Assert-ClaudeLadyCheck ($types[$t] -ceq $bind[$t]) "Wrong model class $t" }
    Assert-ClaudeLadyCheck ($attrs['Entry']['ModInitializer'] -ceq 'Initialize') 'Missing initializer'
    foreach ($id in @('LadyClaude','LadyCardPool','LadyRelicPool','LadyPotionPool')) {
        $key='CLAUDELADY-'+($id -creplace '^Lady','LADY_' -creplace 'Pool$','_POOL').ToUpperInvariant()
        Assert-ClaudeLadyCheck ($attrs[$id]['CustomID'] -ceq $key) "Wrong character or pool ID $id"
    }
    foreach ($category in $expected.Keys) {
        $found=@($types.Keys | Where-Object { $types[$_] -ceq $category })
        $mismatch=Compare-Object -CaseSensitive $expected[$category] $found
        Assert-ClaudeLadyCheck ($null -eq $mismatch) "Unexpected model inventory $category"
        foreach ($id in $found) {
            $key='CLAUDELADY-'+($id -creplace '^Aura','AURA_')
            if ($category -ne 'LadyPower') {
                $pool=$attrs[$id]['Pool']
                $expectedPool = if ($id -cin 'T01','D01') { 'MegaCrit.Sts2.Core.Models.CardPools.TokenCardPool' } else { 'ClaudeLady.'+$category+'Pool' }
                Assert-ClaudeLadyCheck (($pool -split ',')[0] -ceq $expectedPool) "Wrong pool $id $pool"
            }
            Assert-ClaudeLadyCheck ($attrs[$id]['CustomID'] -ceq $key) "Wrong custom ID $id"
        }
    }
}
finally {
    if ($null -ne $pe) { $pe.Dispose() }
    $stream.Dispose()
}
foreach ($locale in 'zhs','eng') {
    $loc=@{}
    foreach ($name in 'events','cards','characters','relics','potions','powers','ancients') {
        $loc[$name]=Read-ClaudeLadyFile (Join-Path $PSScriptRoot "Localization/$locale/$name.json")
    }
    if ($locale -eq 'zhs') { $zhs=$loc }
    else {
        foreach ($n in $loc.Keys) {
            Assert-ClaudeLadyCheck ($null -eq (Compare-Object -CaseSensitive @($zhs[$n].Keys) @($loc[$n].Keys))) "Missing $locale keys in $n"
            foreach ($k in $loc[$n].Keys) {
                $str=$loc[$n][$k]
                Assert-ClaudeLadyCheck (!!$str -and $str -notmatch '[\u3400-\u9fff]') "Untranslated $n.$k"
                $fmt='\{[^{}]+\}'
                $before=([regex]::Matches($zhs[$n][$k],$fmt) | ForEach-Object Value | Sort-Object) -join '|'
                $after=([regex]::Matches($str,$fmt) | ForEach-Object Value | Sort-Object) -join '|'
                Assert-ClaudeLadyCheck ($before -ceq $after) "$n.$k format mismatch"
            }
        }
    }
    foreach ($model in @($cards)+@($items)) {
        $id=$model.id
        $table=if($id[0] -eq 'P'){'potions'}elseif($id[0] -eq 'L'){'relics'}else{'cards'}
        $title=$loc[$table]["CLAUDELADY-$id.title"]
        Assert-ClaudeLadyCheck (!!$title -and ($locale -ne 'zhs' -or $title -ceq $model.name) -and !!$loc[$table]["CLAUDELADY-$id.description"]) "$locale $table $id title/description mismatch"
        if ($expected.LadyPower -ccontains ("Aura"+$id)) {
            Assert-ClaudeLadyCheck ($loc.powers["CLAUDELADY-AURA_$id.title"] -ceq $title) "$locale aura $id"
        }
    }
    foreach ($key in 'COLORFUL_PHILOSOPHERS.pages.INITIAL.options.CARD_POOL∴CLAUDELADY-LADY_CARD_POOL') {
        Assert-ClaudeLadyCheck (!!$loc.events["$key.title"]) "Missing $locale $key"
    }
    Assert-ClaudeLadyCheck (!!$loc.cards['CLAUDELADY-D01.title'] -and !!$loc.cards['CLAUDELADY-D01.description'] -and
        !$loc.cards.ContainsKey('CLAUDELADY-D02.title')) "Wrong invitation roster in $locale"
    Assert-ClaudeLadyCheck (!!$loc.characters['CLAUDELADY-LADY_CLAUDE.title'] -and $loc.ancients.Count -gt 0) "Missing $locale character/ancients"
}
Write-Output "METADATA_OK $($manifest.version) cards=$($expected.LadyCard.Count) powers=$($expected.LadyPower.Count) relics=$($expected.LadyRelic.Count) potions=$($expected.LadyPotion.Count) locales=2"
Write-Output 'DLL metadata and bilingual tables only. Check PCK with the asset packer.'
