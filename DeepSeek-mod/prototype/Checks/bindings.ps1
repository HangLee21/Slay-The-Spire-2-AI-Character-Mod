#requires -Version 7.2
# Verify the actual Harmony attributes and postfix parameter bindings against
# installed references in a metadata-only context. Does not start or patch the game.
[CmdletBinding()]
param(
    [Parameter(Mandatory)][string]$GameDir,
    [Parameter(Mandatory)][string]$BaseLibDll,
    [string]$BuildPath=(Join-Path $PSScriptRoot '../../dist/DeepSeekFish')
)
Set-StrictMode -Version Latest
$ErrorActionPreference='Stop'
$library=dotnet --list-sdks | ForEach-Object {
    if($_ -match '^(\d+\.\d+\.\d+) \[(.+)\]$') {
        $dll=Join-Path $Matches[2] $Matches[1] 'System.Reflection.MetadataLoadContext.dll'
        if(Test-Path -LiteralPath $dll){$dll}
    }
} | Select-Object -Last 1
if(!$library){ throw 'Install a .NET SDK with System.Reflection.MetadataLoadContext.' }
Add-Type -LiteralPath $library
$managed=Join-Path $GameDir 'data_sts2_windows_x86_64'
$mod=(Resolve-Path -LiteralPath (Join-Path $BuildPath 'DeepSeekFish.dll')).Path
$references=@(Get-ChildItem -LiteralPath $managed -File -Filter '*.dll' | ForEach-Object FullName)
$resolve=[Reflection.PathAssemblyResolver]::new([string[]]($references+@($mod,(Resolve-Path -LiteralPath $BaseLibDll).Path)))
$ctx=[Reflection.MetadataLoadContext]::new($resolve,'System.Private.CoreLib')
try {
    $asm=$ctx.LoadFromAssemblyPath($mod)
    $chromatic=$asm.GetType('DeepSeekFish.Chromatic',$true)
    $patches=@($chromatic.CustomAttributes | Where-Object { $_.AttributeType.FullName -eq 'HarmonyLib.HarmonyPatch' })
    if ($patches.Count -ne 1) { throw 'Expected a single chromatic patch' }
    $argsForPatch=$patches[0].ConstructorArguments
    $getter=$argsForPatch[0].Value.GetMethod(('get_'+$argsForPatch[1].Value),[Reflection.BindingFlags]'Public,NonPublic,Static,DeclaredOnly')
    $post=$chromatic.GetMethod('Postfix',[Reflection.BindingFlags]'Static,NonPublic')
    if (!$getter -or $getter.GetParameters().Length -ne 0 -or
        !$getter.ReturnType.MakeByRefType().Equals($post.GetParameters()[0].ParameterType)) {
        throw 'ColorfulPhilosophers pool getter does not match the postfix'
    }
    Write-Output "BINDING_OK Chromatic $($getter.DeclaringType.Name).$($getter.Name)"
    $types=@($asm.GetTypes() | Where-Object { !$_.IsAbstract -and $_.Namespace -ceq 'DeepSeekFish' })
    $counts=@{FishCard=93; FishPower=20; MenuCard=4; FishRelic=10; FishPotion=3; FishEvent=3; CustomCharacterModel=1}
    $ids=@{}
    foreach($group in $counts.Keys) {
        $rows=@($types | Where-Object { $_.BaseType.Name -ceq $group })
        if($rows.Count -ne $counts[$group]) { throw "Model count mismatch $group" }
        foreach($type in $rows){
            $attrs=@($type.CustomAttributes | Where-Object { $_.AttributeType.Name -match '^CustomID(Attribute)?$' })
            if($attrs.Count -ne 1){ throw "Missing ID $type" }
            $id=$attrs[0].ConstructorArguments[0].Value
            if(!$id.StartsWith('DEEPSEEKFISH-') -or $ids.ContainsKey($id)){ throw "Invalid or duplicate ID $id" }
            $ids[$id]=$true
            if(!$type.GetConstructor([Type[]]@())) {throw "No parameterless constructor $type"}
            if($group -in 'FishCard','FishPotion','FishRelic','MenuCard') {
                $pool=@($type.CustomAttributes | Where-Object { $_.AttributeType.Name -match '^Pool(Attribute)?$' })
                if($pool.Count -ne 1){ throw "Missing pool $id" }
                $wanted=if($type.Name -eq 'T01' -or $group -eq 'MenuCard'){'TokenCardPool'}else{$group+'Pool'}
                if($pool[0].ConstructorArguments[0].Value.Name -cne $wanted){throw "Wrong pool $id"}
            }
        }
    }
    if(!($asm.GetType('DeepSeekFish.Entry',$true).CustomAttributes|Where-Object {$_.AttributeType.Name -match '^ModInitializer'})){throw 'Missing mod entry'}
    Write-Output "MODELS_OK $($ids.Count) IDs, constructors and pools"
} finally { $ctx.Dispose() }
