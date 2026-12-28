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
    [ValidateSet('frames','film','album','test')][string]$Task='frames'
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
$preview=$preview.Replace('slate.revision="照影   0.3.9"','slate.revision="游墨   0.3.9"')
$extra=@'
    var gate=signs.fore
    var show_wall:bool=signs.moving and not signs._stowed and signs._amt(8)>.001 and signs._fade>.002
    check(gate.visible==show_wall,"Wrong active gate")
    if show_wall:
        check(gate.transform.is_equal_approx(signs.transform),"Gate sliding away from anchor")
        check(gate.get_index()>rig.get_node("Expressions").get_index(),"Gate hidden behind figure")
        check(gate._age[8]==signs._age[8] and gate._time==signs._time,"Wrong gate animation clock")
    signs.compose()
    if expect_active and signs._amt(16)*signs._fade>.02:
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
                var joint:float=ring.parting.distance_to(ring.joining)
                var neck:float=ring.nape.distance_to(ring.first_bone)
                check(joint<.001 and neck<.001,"Joint gap on frame "+str(f))
                var min_x:float=1e5
                for vertex in ring._xy:min_x=minf(vertex.x,min_x)
                var arc:float=0.
                var spine:PackedVector2Array=ring._wind_path
                for k in range(1,spine.size()):
                    arc+=spine[k].distance_to(spine[k-1])
                check(ring._quad_grid(8,spine.size()-1).size()==48*(spine.size()-1),"Changing grid cache")
                print("MIST_FRAME ",JSON.stringify([f,ring.stride,ring.muzzle.x,ring.muzzle.y,ring.tip_drift.x,ring.tip_drift.y,joint,neck,min_x,arc]))
            if f==1499:check(not ring.moving and not ring.fore.visible,"Mist after exit")
'@
    $preview=$preview.Replace("        slate.animate(f)",$probe)
}
Set-Content -LiteralPath "$office/preview.gd" -Value $preview -Encoding utf8NoBOM
$common=Get-Content -LiteralPath "$srcDir/rehearse.ps1" -Raw
$common=$common.Substring(0,$common.IndexOf('Start-RiverTrial release stress'))
$common=$common.Replace("'6720'","'720'").Replace("Start-RiverTrial " + '$name $mode $pack ' + "'-'",'Start-RiverTrial $name $mode $pack ''-'' $SampleDriver')
if (!$common.Contains('Start-RiverTrial $name $mode $pack ''-'' $SampleDriver')){throw 'Unknown recorder version'}
$run=switch ($Task) {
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
