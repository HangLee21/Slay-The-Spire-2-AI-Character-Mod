param([string]$match,[string]$member='.',[switch]$List,[switch]$Enums)
Add-Type -LiteralPath 'C:\Program Files\dotnet\sdk\8.0.300\System.Reflection.MetadataLoadContext.dll'
$managed='E:\SteamLibrary\steamapps\common\Slay the Spire 2\data_sts2_windows_x86_64'
$base='E:\SteamLibrary\steamapps\workshop\content\2868840\3737335127\BaseLib\BaseLib.dll'
$ctx=[Reflection.MetadataLoadContext]::new([Reflection.PathAssemblyResolver]::new([string[]](@(Get-ChildItem $managed -Filter *.dll |ForEach-Object FullName)+$base)),'System.Private.CoreLib')
foreach($path in "$managed/sts2.dll",$base){
 $a=$ctx.LoadFromAssemblyPath($path)
 foreach($t in $a.GetTypes()){
 if($t.Name -notmatch $match -or $t.Name.StartsWith('<')){continue}
 "$($t.FullName) : $($t.BaseType.Name)"
 if($List){continue}
 if($t.IsEnum){$t.GetEnumNames() -join ' ';continue}
 foreach($m in $t.GetMembers(62)){
 if($m.Name -notmatch $member -or $m.Name -match '^(get_|set_|<)'){continue}
 if($m.MemberType -in 'Method','Constructor'){
 $p=($m.GetParameters()|ForEach-Object {($_.ParameterType.ToString() -replace '(?:\w+\.)+','')+' '+$_.Name+$(if($_.IsOptional){'?'})}) -join ','
 "$(if($m.IsPublic){'+'}elseif($m.IsFamily){'#'}else{'-'})$(if($m.IsVirtual){'v'})$(if($m.IsStatic){'s'}) $($m.ReturnType.Name) $($m.Name)($p)"
 }elseif($m.MemberType -eq 'Property'){"$($m.PropertyType.Name) $($m.Name) $(if($m.GetMethod.IsVirtual){'v'})$(if($m.SetMethod){'='})"}
 }
 }
}
$ctx.Dispose()
