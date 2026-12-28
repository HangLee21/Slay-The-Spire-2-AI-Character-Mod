extends "res://Liubai/scenes/moon_wave.gd"
## Exactly one stage per puppet, never a full-screen node attached to the room.
## Nothing awaits this node. The existing receiver marks still land immediately.
const PAPER:Shader = preload("res://Liubai/scenes/moon_paint.gdshader")
const SUN_PAPER:Shader = preload("res://Liubai/scenes/tide_light.gdshader")
var _moon_sheet:=ShaderMaterial.new()
var _sun_sheet:=ShaderMaterial.new()
const SPELLS := ["R20","R26"]
const BLOWS := ["R02","R03","R04"]
const LIMIT := 6
var running := false
var cue := ""
var bright := false
var elapsed := 0.
var first := -1.
var end_at := 0.
var release_at := -1.
var strokes := 0
var last_wave := -1.
var landings := PackedVector3Array()
var _caster := Vector2.ZERO
var _targets := PackedVector3Array()
var _axis := 640.
var _shown := false
var _extra_width:=0.
var offering:=Vector2.ZERO
var _coast_end:=Vector2.ZERO
var _far_hit:=Vector2.ZERO
var _has_far:=false
var _keel_world:=Vector2.ZERO
var _launched:=false

func _ready() -> void:
    name = "RiverStage"
    _moon_sheet.shader=PAPER
    _sun_sheet.shader=SUN_PAPER
    material=_sun_sheet if cue=="R02" else _moon_sheet
    # A negative z can disappear under an opaque room background. Keep the
    # host's layer. The puppet inserts this child before its own silhouette.
    show_behind_parent=true

var _dismissed:=false

# The actor eases out into the scene without retiming the authored contact.
# A hit, guard, or subsequent card takes over, including during the reveal.
func answer(row:Array,clip:String,dt:float) -> Array:
    if _dismissed or release_at>=0.:return row
    if clip not in ["Idle","Relaxed","PowerUp","Attack","Tail"]:
        _dismissed=true
        release_at=elapsed
        end_at=minf(end_at,elapsed+.13)
        return row
    var t:=elapsed+maxf(0.,dt)
    var weight:=0.
    var nod:=0.
    var wrist:=Vector4.ZERO
    var wing:=Vector4.ZERO
    var chin:=Vector4.ZERO
    var eye:=Vector3.ZERO
    match cue:
        "R26":
            weight=_air(t,.287,.472,1.014,1.39)
            nod=_beat(t,.419,.794,1.145)
            # Offer the palm, look down and close the eyes when breath meets flame.
            wrist=Vector4(36.-14.*nod,59.+8.*nod,-74.+14.*nod,-24.+40.*nod)
            chin=Vector4(-3.+6.*nod,-4.+6.*nod,-4.+13.*nod,-11.+28.*nod)
            wing=Vector4(31.-24.*nod,.24-.4*nod,.22-.13*nod,0.)
            eye=Vector3(.97*_beat(t,.70,.882,1.075),.15,0.)
        "R20":
            weight=_air(t,.239,.403,.711,1.076)
            nod=smoothstep(.251,.708,t)
            wrist=Vector4(36.+40.*nod,59.+15.*nod,-57.-44.*nod,-60.+6.*nod)
            chin=Vector4(3.-7.*nod,3.-8.*nod,7.-17.*nod,1.-19.*nod)
            wing=Vector4(-6.+44.*nod,.07,.26*nod,0.)
            eye=Vector3(.35*(1.-nod),.67*nod,.07)
        "R03":
            if first<0.:return row
            weight=_air(t,.331,.556,.77,1.04)
            nod=_beat(t,.513,.702,1.001)
            wrist=Vector4(41.,35.,-97.+31.*nod,-95.+62.*nod)
            chin=Vector4(-2.+4.*nod,-2.+5.*nod,-7.+15.*nod,-18.+24.*nod)
            wing=Vector4(12.+17.*nod,.06,.15,0.)
            eye=Vector3(.64*nod,.9,.06)
        "R02":
            if first<0.:return row
            weight=_air(t,.323,.488,.618,.939)
            nod=smoothstep(.44,.85,t)
            wrist=Vector4(12.+23.*nod,66.,-76.+22.*nod,-22.+37.*nod)
            chin=Vector4(-2.,-4.,-6.,-14.+7.*nod)
            wing=Vector4(31.-15.*nod,.18,.2,0.)
            eye=Vector3(0.,.07,.1)
        "R04":
            if first<0.:return row
            weight=_air(t,.413,.644,.792,1.16)
            nod=_beat(t,.405,.687,.986)
            wrist=Vector4(38.,36.,2.+8.*nod,-68.+25.*nod)
            chin=Vector4(1.,1.,-5.,-10.+14.*nod)
            wing=Vector4(6.+22.*nod,-.28*nod,.33*nod,0.)
            eye=Vector3(.79*nod,.04,0.)
    if weight<=.001:return row
    var pose:=row.duplicate()
    pose[0]=row[0].lerp(chin,weight)
    pose[1]=row[1].lerp(wrist,weight)
    # Keep stride, airborne feet, light intensity and skirt on existing tracks.
    wing.w=row[2].w
    pose[2]=row[2].lerp(wing,weight)
    pose[3]=row[3].lerp(Vector4(eye.x,eye.y,eye.z,row[3].w),weight)
    pose[4].x=lerpf(row[4].x,1.9,weight)
    pose[4].y=lerpf(row[4].y,1.,weight)
    return pose

func reset_stage() -> void:
    running=false
    cue=""
    _dismissed=false
    _has_far=false
    _launched=false
    landings.clear()
    _targets.clear()
    _shown=false
    first=-1.
    last_wave=-1.
    strokes=0
    elapsed=0.
    end_at=0.
    release_at=-1.
    queue_redraw()

func prepare(code:String,upgraded:bool) -> void:
    if code not in SPELLS and code not in BLOWS:
        # Allow a short tail when a new card interrupts a long reveal.
        if running and release_at<0.:
            release_at=elapsed
            end_at=minf(end_at,elapsed+.13)
        return
    reset_stage()
    cue=code
    material=_sun_sheet if code=="R02" else _moon_sheet
    bright=upgraded
    running=true
    match code:
        "R26": end_at=2.03
        "R20": end_at=1.88
        _: end_at=1.45 # Wait silently for a confirmed hit. X may be zero.

func contact(code:String,world:Vector2,blocked:bool) -> void:
    if blocked or not running or release_at>=0. or code!=cue or code not in BLOWS or not world.is_finite():
        return
    if first<0.:
        first=elapsed
    # One crest per damage beat, even when many recipients report in one frame.
    if last_wave<0. or elapsed-last_wave>.038:
        strokes=mini(strokes+1,7)
        last_wave=elapsed
    var life:=.75 if cue=="R02" else (1.06 if cue=="R04" else .845)
    end_at=minf(first+1.95,elapsed+life)
    if landings.size()==LIMIT:
        landings.remove_at(0)
    landings.append(Vector3(world.x,world.y,elapsed))
    _place()
    queue_redraw()

func _place() -> void:
    _shown=false
    if not is_inside_tree():return
    var view:=get_viewport_rect().size
    var puppet:=get_parent() as Node2D
    var body:=puppet.get_parent() as Node2D
    var canvas:=puppet.get_global_transform_with_canvas()
    var foot:=body.get_global_transform_with_canvas().origin
    if view.x<4. or view.y<4. or not canvas.is_finite() or absf(canvas.determinant())<.00001 or not foot.is_finite():return
    var u:=minf(view.x/1280.,view.y/720.)
    var slope:=-1. if foot.x>view.x*.52 else 1.
    var ground:=clampf(foot.y,view.y*.59,view.y*.765)
    u=minf(u,(ground-view.y*.07)/452.)
    _extra_width=maxf(0.,view.x*.5/u-640.)
    var offset:=Vector2(view.x*.5-640.*slope*u,ground-526.*u)
    var sheet:=Transform2D(Vector2(slope*u,0.),Vector2(0.,u),offset)
    transform=canvas.affine_inverse()*sheet
    var backing:=sheet.affine_inverse()
    _caster=backing*foot
    _hand=backing*(canvas*offering)
    _wake=_caster+Vector2(83.,-129.)*clampf(body.get_global_transform_with_canvas().x.length()/u,.64,1.67)
    if cue=="R26" and elapsed<.827:
        # verses.gd already unfolds a small boat in the first 414 ms.
        # Bind the painted hull to its keel until the hand-off is over.
        var stitch:=puppet.get("_glint") as Node2D
        if elapsed<=.403 and stitch!=null and stitch.get("_action")=="PowerUp":
            var ms:float=stitch.get("_ms")
            var hip:Vector2=stitch.get("_hip")
            var drop:=smoothstep(48.,147.,ms)
            var lift:=smoothstep(222.,378.,ms)
            var ebb:=sin(PI*smoothstep(74.,399.,ms))
            var loc:=hip+Vector2(51.+17.*drop+15.*lift,11.+21.*drop-3.*ebb)
            _keel_world=stitch.get_global_transform()*(loc+Vector2(0.,9.).rotated(.13-.18*drop+.12*lift))
            _launched=true
        # Release in room space. Finishing PowerUp cannot snap the hull
        # back to the default origin while the ship is already sailing.
        if _launched:_wake=backing*(get_canvas_transform()*_keel_world)
    _axis=clampf(_caster.x+379.,565.,764.)
    _targets.clear()
    var sender:=backing*get_canvas_transform()
    for v in landings:
        var dest:=sender*Vector2(v.x,v.y)
        if dest.is_finite() and absf(dest.x)<4000. and absf(dest.y)<2000.:
            _targets.append(Vector3(dest.x,dest.y,elapsed-v.z))
            # Use one stable reach for an area attack. The notification
            # order of the enemies must not steer the wave backwards.
            if cue=="R04":
                var was:=sender*_far_hit
                if not _has_far or dest.x>was.x or (dest.x==was.x and dest.y>was.y):
                    _has_far=true
                    _far_hit=Vector2(v.x,v.y)
    _coast_end=sender*_far_hit if _has_far else Vector2.ZERO
    _shown=true

func advance(clip:String,dt:float) -> void:
    if not running:return
    elapsed+=maxf(0.,dt)
    if clip in ["Dead","Win","Revive"] or elapsed>=end_at:
        reset_stage()
        return
    if first<0. and cue in BLOWS:return
    # The host's idle wrist can still breathe with AnimationPlayer speed
    # at zero. Keep the last presentation anchors with the frozen water.
    if dt<=0. and _shown:return
    _place()
    if dt>0.:queue_redraw()

func compose() -> void:
    _panels=0
    _begin()
    if not running or not _shown:return
    var tail:=1.-smoothstep(release_at,release_at+.13,elapsed) if release_at>=0. else 1.
    var gain:=tail*(1. if bright else .96)
    match cue:
        "R26": _moonrise(elapsed,gain*_air(elapsed,.028,.282,1.528,2.021),_axis)
        "R20": _daybreak(elapsed,gain*_air(elapsed,.01,.157,1.37,1.872),_axis)
        _:
            if first<0. or _targets.is_empty():return
            var t:=elapsed-first
            var dst:=_targets[_targets.size()-1]
            var k:=gain*(1.-smoothstep(end_at-.325,end_at,elapsed))
            var string:=_air(elapsed,.431,.544,.734,.935)*k
            if cue=="R02" and string>.004:
                _light(_hand,Vector2(32,31),SUN,string*.58)
                _spark(_hand,13.,HONEY,string,.36)
            var tip:=Vector2(dst.x,dst.y)
            match cue:
                "R02": _sunbeam(t,k,_caster,tip,dst.z,strokes)
                "R03": _flow(t,k,_targets,strokes)
                "R04": _surge(t,k,_caster,_coast_end,dst.z,strokes,_targets)

func _draw() -> void:
    _displaying=true
    if running and cue!="R02":
        _moon_sheet.set_shader_parameter("beat",elapsed)
        _moon_sheet.set_shader_parameter("side_room",_extra_width)
    compose()
    _commit()
    _displaying=false
