#requires -Version 7.2
# Verify the actual Harmony attributes and prefix parameter bindings against
# installed references in a metadata-only context. Does not start or patch the game.
[CmdletBinding()]
param(
    [Parameter(Mandatory)][string]$GameDir,
    [Parameter(Mandatory)][string]$BaseLibDll,
    [string]$BuildPath=(Join-Path $PSScriptRoot '../../dist/ClaudeLady')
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
$mod=(Resolve-Path -LiteralPath (Join-Path $BuildPath 'ClaudeLady.dll')).Path
$references=@(Get-ChildItem -LiteralPath $managed -File -Filter '*.dll' | ForEach-Object FullName)
$resolve=[Reflection.PathAssemblyResolver]::new([string[]]($references+@($mod,(Resolve-Path -LiteralPath $BaseLibDll).Path)))
$ctx=[Reflection.MetadataLoadContext]::new($resolve,'System.Private.CoreLib')
try {
    $asm=$ctx.LoadFromAssemblyPath($mod)
    if ($asm.GetReferencedAssemblies().Name -contains 'Liubai') { throw 'Unexpected Liubai dependency' }
    $targetClass=$asm.GetType('ClaudeLady.WindowTarget',$true)
    $targetField=$targetClass.GetField('WanyinInviteLiubai')
    if (!$targetField.IsStatic -or $targetField.CustomAttributes.AttributeType.FullName -notcontains 'BaseLib.Patches.Content.CustomEnumAttribute') {
        throw 'Missing invitation enum attribute'
    }
    $targetPatch=$targetClass.CustomAttributes | Where-Object {$_.AttributeType.FullName -eq 'HarmonyLib.HarmonyPatch'}
    $db=$targetPatch.ConstructorArguments[0].Value
    $init=$db.GetMethod($targetPatch.ConstructorArguments[1].Value)
    $attr=$targetField.CustomAttributes | Where-Object {$_.AttributeType.Name -eq 'CustomEnumAttribute'}
    $lib=$attr.AttributeType.Assembly
    $registration=$lib.GetType('BaseLib.Patches.Features.CustomTargetType',$true).GetMethods() | Where-Object {
        $_.Name -eq 'RegisterSingleTargetType' -and $_.GetParameters()[1].ParameterType.GetGenericArguments().Length -eq 3
    }
    $argsForFilter=$registration.GetParameters()[1].ParameterType.GetGenericArguments()
    $test=$targetClass.GetMethod('Accepts',[Reflection.BindingFlags]'Static,NonPublic')
    if (!$init.IsStatic -or !$registration.IsStatic -or $registration.GetParameters()[0].ParameterType -ne $targetField.FieldType -or
        $test.GetParameters()[0].ParameterType -ne $argsForFilter[0] -or $test.GetParameters()[1].ParameterType -ne $argsForFilter[1] -or
        $test.ReturnType -ne $argsForFilter[2] -or $asm.GetType('ClaudeLady.D02')) { throw 'Unexpected invitation bindings' }
    Write-Output 'BINDING_OK independent D01 targeting, no D02 or Liubai assembly reference'
    $chromatic=$asm.GetType('ClaudeLady.Chromatic',$true)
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
    foreach ($id in 'ReturnDamage','ReturnDebuff','ReturnDebuffStacks') {
        $type=$asm.GetType("ClaudeLady.$id",$true)
        $patch=@($type.CustomAttributes | Where-Object { $_.AttributeType.FullName -eq 'HarmonyLib.HarmonyPatch' })
        if($patch.Count -ne 1){throw "Expected a patch on $id"}
        $parts=$patch[0].ConstructorArguments
        $owner=$parts[0].Value
        $name=$parts[1].Value
        $types=[Type[]]@($parts[2].Value | ForEach-Object Value)
        $command=$owner.GetMethod($name,$types)
        if(!$command -or !$command.IsStatic){throw "Unknown command $owner.$name"}
        $prefix=$type.GetMethod('Prefix',[Reflection.BindingFlags]'Static, NonPublic')
        if(!($prefix.CustomAttributes | Where-Object { $_.AttributeType.FullName -eq 'HarmonyLib.HarmonyPrefix' })){
            throw "Missing prefix on $id"
        }
        foreach($arg in $prefix.GetParameters()){
            $expected=if($arg.Name -ceq '__result'){$command.ReturnType}
                else{($command.GetParameters() | Where-Object Name -CEQ $arg.Name).ParameterType}
            $actual=$arg.ParameterType
            if($actual.IsByRef){$actual=$actual.GetElementType()}
            if(!$actual.Equals($expected)){throw "Mismatched $id.$($arg.Name) [$actual] expected [$expected]"}
        }
        Write-Output "BINDING_OK $id $($owner.Name).$name $($types.Length) parameters"
    }
} finally { $ctx.Dispose() }
