[CmdletBinding()]
param(
    [Parameter(Mandatory)][string]$Previous,
    [Parameter(Mandatory)][string]$Build,
    [Parameter(Mandatory)][string]$Work,
    [Parameter(Mandatory)][string]$Output,
    [Parameter(Mandatory)][string]$Godot,
    [Parameter(Mandatory)][string]$FFmpeg,
    [Parameter(Mandatory)][string]$ExpandedFilm
)
# R11 baseline and R12 are separate workspaces. ExpandedFilm is the 720-frame
# dragon test of the intermediate, full S pose, in R11 recorder order.
$ErrorActionPreference='Stop'
$action=$PSScriptRoot
$verSrc=Split-Path -Parent $action
$rev=Join-Path $verSrc 'r11'
$wrk=[IO.Path]::GetFullPath($Work)
$fr="$wrk/frames"
$empty="$wrk/movie-studio"
$ff=(Resolve-Path -LiteralPath $FFmpeg).Path
$gRender=(Resolve-Path -LiteralPath $Godot).Path
$dest12=[IO.Path]::GetFullPath($Output)
$build12=(Resolve-Path -LiteralPath $Build).Path
$rbuild=(Resolve-Path -LiteralPath $Previous).Path
$ov="$action/scenes"
$pck="$rbuild/release/Liubai/Liubai.pck"
$pack12="$build12/release/Liubai/Liubai.pck"
$pProto="$rbuild/GPT-mod/prototype"
$tracks=Join-Path ((Get-Content "$rbuild/motion.log" -First 1) -replace '^Scratch ','') 'tracks.json'
if (Test-Path -LiteralPath $wrk){throw 'Use a fresh work folder'}
New-Item -ItemType Directory -Path $empty,$dest12 -Force|Out-Null
$common=(Get-Content "$verSrc/rehearse.ps1" -Raw).Replace("`r`n","`n")
$section=$common.IndexOf('function Start-RiverTrial')
$project=$common.Substring($common.IndexOf("@'`nconfig_version=5"),$section-$common.IndexOf("@'`nconfig_version=5"))
. ([scriptblock]::Create($project))
$fn=$common.Substring($section,$common.IndexOf('Start-RiverTrial release stress')-$section)
$office="$wrk/Proof"
function Start-DawnShot([string]$mode){
& "$rev/record.ps1" -BuildWork $build12 -FilmWork $office -PreviousWork $rbuild -Godot $gRender -FFmpeg $ff -Task $mode
}

Start-DawnShot test
Start-DawnShot interrupt
Start-DawnShot album
& "$rev/duet.ps1" $ff $ExpandedFilm "$office/album/archive.mp4" "$dest12/白龙身姿对照.mp4"
$fn=$fn.Replace("'6720'","'720'").Replace("($"+'name'+" -eq 'archive')","("+ '$name'+" -like 'archive*')").Replace(" $"+'pack'+" '-'} finally"," $"+'pack'+" $"+'overlay12'+" vulkan} finally")
. ([scriptblock]::Create($fn))

$overlay12='-'
Start-RiverFilm archiveBefore $pck
Start-RiverFilm archiveDawn $pack12
& "$rev/duet.ps1" $ff "$wrk/archiveBefore.mp4" "$wrk/archiveDawn.mp4" "$dest12/长夜与长城对照.mp4"
& {
$probe="$wrk/Silence";$empty="$probe/movie-studio";New-Item -ItemType Directory $empty -Force|Out-Null
Copy-Item "$wrk/movie-studio/project.godot" $empty -Force;Copy-Item "$action/demo_stage.gd" $probe -Force
$src12=Get-Content "$action/preview.gd" -Raw
$src12=$src12.Replace('[10,8,20]','[16]').Replace('const VISIT:=240','const VISIT:=720').Replace('if f in [89,157]:','if f in []:').Replace('if f==218:rig.cue_scenery(0)','if f==693:rig.cue_scenery(0)').Replace('if f==6:rig.cue_scenery(MASKS[index])','if f==6:rig.cue_scenery(MASKS[index])' + [environment]::NewLine +'            if f==388:rig.cue_scenery(MASKS[20])').Replace('var save:bool=f==79 or (f in [106,174])','var save:bool=f in [79,133,185,240,335,385,486,559,662]').Replace('var tag:int=index+(100 if f==106 else (200 if f==174 else 0))','var tag:int=f').Replace('body.scale=Vector2.ONE*(1.315 if index==20 else 1.55)','body.scale=Vector2.ONE*1.485').Replace('body.position=Vector2(316.,555.) if index==20 else Vector2(384.,604.)','body.position=Vector2(365.,595.)')
$src12|Set-Content "$probe/preview.gd" -Encoding utf8NoBOM
$action=$probe
$fn=$fn.Replace("'6720'","'720'").Replace("($"+'name'+" -eq 'archive')","("+ '$name'+" -like 'archive*')").Replace(" $"+'pack'+" '-'} finally"," $"+'pack'+" $"+'overlay12'+" vulkan} finally")
. ([scriptblock]::Create($fn))

$overlay12=$ov
Start-RiverFilm archiveCalm $pck
Copy-Item "$wrk/archiveCalm.mp4" "$dest12/云中十二秒.mp4"

}
& {
$probe="$wrk/spine";$empty="$probe/movie-studio"; New-Item -ItemType Directory $empty -Force|Out-Null
Copy-Item "$wrk/movie-studio/project.godot" $empty -Force;Copy-Item "$action/demo_stage.gd" $probe -Force
$scene=Get-Content "$action/preview.gd" -Raw
$test=@'
func check_veil() -> void:
    build_stage()
    var scene=rig.get_node("InkLandscape")
    var worst_width:=0.
    var peak:=0.
    var locations:={}
    var folds:=0
    var facing:=1000.
    var f_total:=0
    for bits in [65536,198400]:
        scene.clear_landscape()
        trigger("Idle")
        run_for(.2,1./60.)
        rig.cue_scenery(bits)
        for f in 780:
            if f==441:play_card("B01","Attack",1,1)
            if f==562:play_card("B02","Guard",1,2)
            tick(1./60.)
            if f<9:continue
            scene.compose()
            var path:PackedVector2Array=scene._wind_path
            facing=minf(facing,scene.muzzle.x-scene.nape.x)
            for j in range(2,path.size()-2):
                var d:=path[j+1]-path[j]
                var e:=path[j]-path[j-1]
                var r:float=absf(d.angle_to(e))*scene._radius(float(j)/152.)/maxf(.0001,e.length())
                peak=maxf(peak,r)
                if r>.92:locations[j]=snappedf(maxf(r,locations.get(j,0.)),.001)
                if r>=1.:folds+=1
                if j<82:worst_width=maxf(worst_width,r)
            f_total+=1
    print("BENDS ",folds," ",locations)
    print("VEIL ",JSON.stringify([f_total,facing,worst_width,peak]))
    check(peak<1.,"Ribbon folded")
    check(facing>28.,"Face turned")
'@
($scene.Replace("        exercise()","        check_veil()")+[Environment]::NewLine+$test)|Set-Content "$probe/preview.gd" -Encoding utf8NoBOM
$action=$probe
Start-RiverTrial bend stress $pck $ov vulkan
Get-Content "$wrk/render-bend-stress-stdout.log" -Tail 4
}
python -B "$action/package.py" $rbuild $build12 $wrk $dest12 $ff
if($LASTEXITCODE){throw 'Verification failed'}


