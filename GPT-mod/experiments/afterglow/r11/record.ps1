# Re-use the original action timing and recorder, changing only the rehearsal
# clip list and using a second draw-plane check in the offline fixture.
[CmdletBinding()]
param(
    [Parameter(Mandatory)][string]$BuildWork,
    [Parameter(Mandatory)][string]$FilmWork,
    [Parameter(Mandatory)][string]$PreviousWork,
    [Parameter(Mandatory)][string]$Godot,
    [Parameter(Mandatory)][string]$FFmpeg,
    [ValidateSet('d3d12','vulkan')][string]$Driver='vulkan',
    [ValidateSet('frames','film','album','test','interrupt')][string]$Task='frames'
)
$ErrorActionPreference='Stop'
$srcDir=Split-Path -Parent $PSScriptRoot
$filmRoot=[IO.Path]::GetFullPath($FilmWork)
$office=Join-Path $filmRoot $Task
if (Test-Path -LiteralPath $office){throw 'Use an unused rehearsal folder.'}
New-Item -ItemType Directory -Path $office -Force |Out-Null
Copy-Item -LiteralPath "$srcDir/demo_stage.gd" -Destination $office
$preview=Get-Content -LiteralPath "$srcDir/preview.gd" -Raw
$preview=$preview -replace '(?m)^const BOOK_ORDER := \[.*?\]','const BOOK_ORDER := [16,28,20]'
$preview=$preview.Replace('slate.revision="照影   0.3.9"','slate.revision="照夜   0.3.9"')
# Three matching four-second clips for both variants.
$preview=$preview.Replace('ratio=1.645','ratio=1.478').Replace('origin=Vector2(387,628)','origin=Vector2(349,593)')
$preview=$preview.Replace('        drawer.clear_landscape()', "        drawer.clear_landscape()"+[Environment]::NewLine+"        body.scale=Vector2.ONE*(1.60 if index==16 else 1.315)"+[Environment]::NewLine+"        body.position=Vector2(381.,611.) if index==16 else Vector2(316.,555.)")
$from=$preview.IndexOf('            if index in [16,20,28] and f in [89,157]:')
$until=$preview.IndexOf('            if f==218:rig.cue_scenery(0)',$from)
$action=@'
            if index==28 and f==95:play_card("B01","Attack",1,1)
            if index==20 and f==96:play_card("B02","Guard",1,2)
            if index==20 and f==157:play_card("B01","Attack",1,1)
'@
$preview=$preview.Substring(0,$from)+$action+[Environment]::NewLine+$preview.Substring($until)
$check=@'
            if drawer.get("touch")!=null and f>=42 and f<216:
                drawer.compose()
                var near=drawer.fore
                near._begin()
                near._watcher(true)
                var gap:float=near.front_join.distance_to(drawer.front_join)
                check(gap<.001 and near.visible,"Disconnected drake on "+str(f))
                var newer:bool=drawer.get("offering")!=null
                var reach:float=drawer.offering.distance_to(drawer.fingers) if newer else drawer.muzzle.distance_to(drawer.fingers)
                if newer:check(drawer.muzzle.x>drawer.nape.x+28.,"Dragon turned back")
                if f in [80,83,86,89,92]:
                    check(reach<6. and drawer.touch>.98,"Missed fingers "+str(index)+" / "+str(f)+" / "+str(reach))
                if f==106 and index==28:
                    check(drawer.touch==0. and rig._name=="Attack" and drawer.stride>60.,"Attack blocked")
                if f==106 and index==20:
                    check(drawer.touch==0. and rig._name=="Guard","Guard blocked")
                print("BOW ",JSON.stringify([index,f,reach,drawer.touch,drawer.muzzle.x,drawer.muzzle.y,drawer.stride,gap,rig._name]))
'@
$preview=$preview.Replace('            var save:bool=f==79',$check+[Environment]::NewLine+'            var save:bool=f==79')
$extra=@'
    var gate=signs.fore
    var show_wall:bool=signs.moving and not signs._stowed and maxf(signs._amt(8),signs._amt(16))>.001 and signs._fade>.002
    check(gate.visible==show_wall,"Wrong active gate")
    if show_wall:
        check(gate.transform.is_equal_approx(signs.transform),"Gate sliding away from anchor")
        check(gate.get_index()>rig.get_node("Expressions").get_index(),"Gate hidden behind figure")
        check(gate._age[8]==signs._age[8] and gate._time==signs._time,"Wrong gate animation clock")
    signs.compose()
    if expect_active and signs._amt(16)*signs._fade>.02:
        gate._begin()
        gate._watcher(true)
        check(gate.front_join.distance_to(signs.front_join)<.001,"Missed depth crossing")
        check(signs.joining.distance_to(signs.parting)<.001,"Mist separated at shoulder")
'@
$preview=$preview.Replace("    signs.compose()",$extra)
if (!$preview.Contains('Gate sliding') -or !$preview.Contains('BOOK_ORDER := [16,28,20]')){throw 'Preview fixture changed'}
# Reconstruct each visible body at recording cadence before capturing the
# new stage stills. Both passes expose the same head and shoulder anchors.
if ($Task -eq 'frames') {
    $probe=@'
        slate.animate(f)
        var ring=rig.get_node("InkLandscape")
        if current=="naked" and ring.get("_wing_flash")!=null:
            if ring.moving and not ring._stowed and ring._amt(16)*ring._fade>.05:
                ring.compose()
                if ring.get("offering")!=null:check(ring.muzzle.x>ring.nape.x+28.,"Drake not facing forward")
                var joint:float=ring.parting.distance_to(ring.joining)
                var neck:float=ring.nape.distance_to(ring.first_bone)
                check(joint<.001 and neck<.001,"Joint gap on frame "+str(f))
                var min_x:float=1e5
                for vertex in ring._xy:min_x=minf(vertex.x,min_x)
                var arc:float=0.
                var spine:PackedVector2Array=ring._wind_path
                var worst_turn:float=0.
                var neck_turn:float=0.
                var tightest:int=0
                var shortest:float=1e5
                var longest:float=0.
                for k in range(1,spine.size()):
                    var interval:float=spine[k].distance_to(spine[k-1])
                    arc+=interval
                    if k>1 and k<spine.size()-1:
                        var angle:float=absf((spine[k]-spine[k-1]).angle_to(spine[k+1]-spine[k]))
                        if k<20:neck_turn=maxf(neck_turn,angle)
                        if angle>worst_turn:
                            tightest=k
                            worst_turn=angle
                    shortest=minf(shortest,interval)
                    longest=maxf(longest,interval)
                if spine.size()==153:
                    for cells in [79,95]:
                        check(ring._quad_grid(10,cells).size()==60*cells,"Changing scale grid")
                check(ring._quad_grid(8,spine.size()-1).size()==48*(spine.size()-1),"Changing grid cache")
                # Factor out the player's forward displacement while holding
                # age, reply, bow, attack pose and cloud clock constant.
                var displacement:float=-1.
                if ring.stride>60.:
                    var mark:float=ring.stride
                    var original:PackedVector2Array=spine.duplicate()
                    var nose:Vector2=ring.muzzle
                    ring.stride=0.
                    ring.compose()
                    displacement=nose.distance_to(ring.muzzle)
                    for j in original.size():
                        displacement=maxf(displacement,original[j].distance_to(ring._wind_path[j]))
                    ring.stride=mark
                    ring.compose()
                    check(nose.distance_to(ring.muzzle)<.001,"Probe altered head")
                print("MIST_FRAME ",JSON.stringify([f,ring.stride,ring.muzzle.x,ring.muzzle.y,ring.tip_drift.x,ring.tip_drift.y,joint,neck,min_x,arc,shortest,longest,rad_to_deg(worst_turn),tightest,spine[30].x,spine[106].x,rad_to_deg(neck_turn),displacement]))
            if f==1499:check(not ring.moving and not ring.fore.visible,"Mist after exit")
'@
    $preview=$preview.Replace("        slate.animate(f)",$probe)
}
if ($Task -eq 'interrupt') {
    $preview=$preview.Replace("        exercise()","        check_greetings()") + [Environment]::NewLine + (Get-Content "$PSScriptRoot/interrupt.gd.inc" -Raw)
}
Set-Content -LiteralPath "$office/preview.gd" -Value $preview -Encoding utf8NoBOM
$common=Get-Content -LiteralPath "$srcDir/rehearse.ps1" -Raw
$common=$common.Substring(0,$common.IndexOf('Start-RiverTrial release stress'))
$common=$common.Replace("'6720'","'720'").Replace("Start-RiverTrial " + '$name $mode $pack ' + "'-'",'Start-RiverTrial $name $mode $pack ''-'' $SampleDriver')
if (!$common.Contains('Start-RiverTrial $name $mode $pack ''-'' $SampleDriver')){throw 'Unknown recorder version'}
$run=switch ($Task) {
    'interrupt' { 'Start-RiverTrial contact stress $newpack' }
    'test' { 'Start-RiverTrial release stress $newpack' }
    'album' { 'Start-RiverFilm archive $newpack' }
    'film' { 'Start-RiverFilm release $newpack' }
    'frames' {
        @'
$env:LIUBAI_PROOF_FRAMES="16,28,20"
Start-RiverTrial close album $newpack '-' $SampleDriver
Start-RiverTrial before album $ControlPack '-' $SampleDriver
$env:LIUBAI_PROOF_FRAMES="56,480,541,617,847,989,1020,1241,1345,1430,1499"
Start-RiverTrial stage naked $newpack '-' $SampleDriver
Start-RiverTrial original naked $ControlPack '-' $SampleDriver
'@
    }
}
Set-Content -LiteralPath "$office/record.generation.ps1" -Value ($common+"$([Environment]::NewLine)"+$run) -Encoding utf8NoBOM
$ff=(Resolve-Path -LiteralPath $FFmpeg).Path
$beforeFrames=$env:LIUBAI_PROOF_FRAMES
$beforePort=$env:LIUBAI_RECORD_PORT
try {
    $trackPath=Join-Path ((Get-Content "$BuildWork/motion.log" -First 1) -replace '^Scratch ','') 'tracks.json'
    & "$office/record.generation.ps1" -Godot $Godot -Build "$BuildWork/release/Liubai" -Work $office -TrackPath $trackPath -Prototype "$BuildWork/GPT-mod/prototype" -CheckOnly -FFmpeg $FFmpeg -ControlPack "$PreviousWork/release/Liubai/Liubai.pck" -SampleDriver $Driver
} finally {
    $env:LIUBAI_PROOF_FRAMES=$beforeFrames
    $env:LIUBAI_RECORD_PORT=$beforePort
}
