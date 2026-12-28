#requires -Version 7.2
# Inspect ECMA-335 metadata. This never loads the mod, BaseLib or the game.
[CmdletBinding()]
param([Parameter(Mandatory)][string] $BuildPath)
Set-StrictMode -Version Latest
$ErrorActionPreference = 'Stop'
$folder = (Resolve-Path -LiteralPath $BuildPath).Path
function Read-LiubaiFile([string]$Path) {
    Get-Content -LiteralPath $Path -Raw -Encoding utf8 | ConvertFrom-Json -AsHashtable -Depth 64
}
function Assert-LiubaiCheck([bool]$Condition, [string]$Failure) {
    if (!$Condition) { throw $Failure }
}
function Get-LiubaiMetadataName($Handle) {
    $row=[System.Reflection.Metadata.Ecma335.MetadataTokens]::GetRowNumber($Handle)
    switch ($Handle.Kind.ToString()) {
        'TypeDefinition' { $target=$reader.GetTypeDefinition([System.Reflection.Metadata.Ecma335.MetadataTokens]::TypeDefinitionHandle($row)) }
        'TypeReference'  { $target=$reader.GetTypeReference([System.Reflection.Metadata.Ecma335.MetadataTokens]::TypeReferenceHandle($row)) }
        default { return '' }
    }
    $reader.GetString($target.Name)
}
function Get-LiubaiAnnotations($Type) {
    $values=@{}
    foreach ($attributeHandle in $Type.GetCustomAttributes()) {
        $attribute=$reader.GetCustomAttribute($attributeHandle)
        if ($attribute.Constructor.Kind.ToString() -ne 'MemberReference') { continue }
        $index=[System.Reflection.Metadata.Ecma335.MetadataTokens]::GetRowNumber($attribute.Constructor)
        $member=$reader.GetMemberReference([System.Reflection.Metadata.Ecma335.MetadataTokens]::MemberReferenceHandle($index))
        $name=(Get-LiubaiMetadataName $member.Parent) -replace 'Attribute$',''
        if ($name -notin 'Pool','CustomID','ModInitializer') { continue }
        $blob=$reader.GetBlobReader($attribute.Value)
        Assert-LiubaiCheck ($blob.ReadUInt16() -eq 1) "Malformed $name"
        $values[$name]=$blob.ReadSerializedString()
    }
    return $values
}
$files = @(Get-ChildItem -LiteralPath $folder -Force)
$diff = Compare-Object -CaseSensitive @('Liubai.json','Liubai.dll','Liubai.pck') @($files.Name)
Assert-LiubaiCheck (($null -eq $diff) -and @($files | Where-Object PSIsContainer).Count -eq 0) 'Expected exactly Liubai.json, Liubai.dll and Liubai.pck'
$manifest=Read-LiubaiFile (Join-Path $folder 'Liubai.json')
Assert-LiubaiCheck ($manifest.id -ceq 'Liubai' -and $manifest.has_pck -and $manifest.has_dll -and $manifest.affects_gameplay) 'Invalid manifest'
Assert-LiubaiCheck ($manifest.dependencies.Count -eq 1 -and $manifest.dependencies[0].id -ceq 'BaseLib') 'Unexpected dependency'
Assert-LiubaiCheck ((Get-FileHash (Join-Path $PSScriptRoot 'Liubai.json')).Hash -ceq (Get-FileHash (Join-Path $folder 'Liubai.json')).Hash) 'Manifest differs from source'
$dll=Join-Path $folder 'Liubai.dll'
$asm=[System.Reflection.AssemblyName]::GetAssemblyName($dll)
Assert-LiubaiCheck ($asm.Name -ceq 'Liubai' -and ('v'+$asm.Version.ToString(3)) -ceq $manifest.version) 'Assembly name/version mismatch'
$data=Join-Path $PSScriptRoot '../design/data'
$cards=Read-LiubaiFile (Join-Path $data 'cards.json')
$items=Read-LiubaiFile (Join-Path $data 'items.json')
$expected=@{
   InkCard=@($cards.id)
   InkRelic=@($items | Where-Object kind -eq '遗物' | ForEach-Object id)
   InkPotion=@($items | Where-Object kind -eq '药水' | ForEach-Object id)
   InkPower=@($cards | Where-Object type -eq '能力' | ForEach-Object {'Aura'+$_.id})
}
$stream=[IO.File]::OpenRead($dll)
try {
    $pe=[System.Reflection.PortableExecutable.PEReader]::new($stream)
    $reader=[System.Reflection.Metadata.PEReaderExtensions]::GetMetadataReader($pe)
    $refs=@(foreach ($h in $reader.AssemblyReferences) { $reader.GetString($reader.GetAssemblyReference($h).Name) })
    foreach ($ref in 'BaseLib','GodotSharp','0Harmony','sts2') {
        Assert-LiubaiCheck ($refs -ccontains $ref) "Missing reference $ref"
    }
    Assert-LiubaiCheck (@($refs | Where-Object {$_ -notmatch '^(System\.|BaseLib$|GodotSharp$|0Harmony$|sts2$)'}).Count -eq 0) 'Unexpected non-framework reference'
    $types=@{}
    $attrs=@{}
    $ifaces=@{}
    foreach ($h in $reader.TypeDefinitions) {
        $type=$reader.GetTypeDefinition($h)
        if ($reader.GetString($type.Namespace) -cne 'Liubai') { continue }
        $id=$reader.GetString($type.Name)
        $types[$id]=Get-LiubaiMetadataName $type.BaseType
        $attrs[$id]=Get-LiubaiAnnotations $type
        $ifaces[$id]=@(foreach ($impl in $type.GetInterfaceImplementations()) {
            Get-LiubaiMetadataName ($reader.GetInterfaceImplementation($impl).Interface)
        })
    }
    $bind=@{LiuBai='CustomCharacterModel'; InkHooks='CustomSingletonModel'; InkCardPool='CustomCardPoolModel'
            InkRelicPool='CustomRelicPoolModel'; InkPotionPool='CustomPotionPoolModel'; AfterTheSpire='CustomEventModel'}
    foreach ($t in $bind.Keys) { Assert-LiubaiCheck ($types[$t] -ceq $bind[$t]) "Wrong model class $t" }
    Assert-LiubaiCheck ($attrs['Entry']['ModInitializer'] -ceq 'Initialize') 'Missing initializer'
    Assert-LiubaiCheck (($ifaces['B04'] -ccontains 'ITranscendenceCard') -and ($ifaces['A02'] -ccontains 'ITomeCard')) 'Ancient interface missing'
    foreach ($category in $expected.Keys) {
        $found=@($types.Keys | Where-Object { $types[$_] -ceq $category })
        $mismatch=Compare-Object -CaseSensitive $expected[$category] $found
        Assert-LiubaiCheck ($null -eq $mismatch) "Unexpected model inventory $category"
        foreach ($id in $found) {
            $key='LIUBAI-'+($id -creplace '^Aura','AURA_')
            if ($category -ne 'InkPower') {
                $pool=$attrs[$id]['Pool']
                if ($id -in 'T01','D01') { Assert-LiubaiCheck ($pool -cmatch '\.TokenCardPool,') 'Token in wrong pool' }
                else { Assert-LiubaiCheck ($pool -ceq ('Liubai.'+$category+'Pool')) "Wrong pool $id $pool" }
            }
            if ($category -in 'InkCard','InkPower' -or $attrs[$id].ContainsKey('CustomID')) {
                Assert-LiubaiCheck ($attrs[$id]['CustomID'] -ceq $key) "Wrong custom ID $id"
            }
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
        $loc[$name]=Read-LiubaiFile (Join-Path $PSScriptRoot "Localization/$locale/$name.json")
    }
    if ($locale -eq 'zhs') { $zhs=$loc }
    else {
        foreach ($n in $loc.Keys) {
            Assert-LiubaiCheck ($null -eq (Compare-Object -CaseSensitive @($zhs[$n].Keys) @($loc[$n].Keys))) "Missing $locale keys in $n"
            foreach ($k in $loc[$n].Keys) {
                $str=$loc[$n][$k]
                Assert-LiubaiCheck (!!$str -and $str -notmatch '[\u3400-\u9fff]') "Untranslated $n.$k"
                $fmt='\{[^{}]+\}'
                $before=([regex]::Matches($zhs[$n][$k],$fmt) | ForEach-Object Value | Sort-Object) -join '|'
                $after=([regex]::Matches($str,$fmt) | ForEach-Object Value | Sort-Object) -join '|'
                Assert-LiubaiCheck ($before -ceq $after) "$n.$k format mismatch"
            }
        }
    }
    foreach ($model in @($cards)+@($items)) {
        $id=$model.id
        $table=if($id[0] -eq 'P'){'potions'}elseif($id[0] -eq 'L'){'relics'}else{'cards'}
        $title=$loc[$table]["LIUBAI-$id.title"]
        Assert-LiubaiCheck (!!$title -and ($locale -ne 'zhs' -or $title -ceq $model.name) -and !!$loc[$table]["LIUBAI-$id.description"]) "$locale $table $id title/description mismatch"
        if ($expected.InkPower -ccontains ("Aura"+$id)) {
            Assert-LiubaiCheck ($loc.powers["LIUBAI-AURA_$id.title"] -ceq $title) "$locale aura $id"
        }
    }
    foreach ($key in 'LIUBAI-AFTER_THE_SPIRE','COLORFUL_PHILOSOPHERS.pages.INITIAL.options.CARD_POOL∴LIUBAI-INK_CARD_POOL') {
        Assert-LiubaiCheck (!!$loc.events["$key.title"]) "Missing $locale $key"
    }
    Assert-LiubaiCheck (!!$loc.characters['LIUBAI-LIU_BAI.title'] -and $loc.ancients.Count -gt 0) "Missing $locale character/ancients"
}
Write-Output "METADATA_OK $($manifest.version) cards=$($expected.InkCard.Count) powers=$($expected.InkPower.Count) relics=$($expected.InkRelic.Count) potions=$($expected.InkPotion.Count) locales=2"
Write-Output 'DLL metadata and source tables only. Run Pack/pack.py --verify-only for PCK content.'
