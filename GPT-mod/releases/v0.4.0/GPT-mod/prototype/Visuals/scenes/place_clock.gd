extends "res://Liubai/scenes/moon_brush.gd"
## Persistent effects and instantaneous card cues have different lifetimes.
## The mask is an observation, not saved state. Indices match InkScenery.cs.
enum Sign { BARB, PATCH, LEAF, BELL, PILLOW, ROLL, BAG, STROKE,
    RAMPART, BRUSH, DOOR, FLOE, FEATHER, REREAD, CLOUD, RUIN,
    WARDEN, TOME, SKIFF, COUNT }
const HOUSES:Texture2D=preload("res://Liubai/art/glow/citadel.png")
const LIBRARY:Texture2D=preload("res://Liubai/art/glow/scriptorium.png")
const SHORE:Texture2D=preload("res://Liubai/art/glow/winter.png")
const DESK:Texture2D=preload("res://Liubai/art/glow/valise.png")
const ARCH:=Rect2(91,0,490,623)
const LAMP:=Rect2(804,4,268,616)
const SCALE_WALL:=Rect2(10,691,618,556)
const BEACON:=Rect2(693,627,491,623)
const F_BOOK:=Rect2(0,58,619,531)
const F_PEN:=Rect2(705,4,540,602)
const F_FEATHER:=Rect2(26,644,588,607)
const F_FERRY:=Rect2(643,769,610,375)
const F_SPUME:=Rect2(0,95,622,390)
const F_RUIN:=Rect2(786,0,317,612)
const F_ICE:=Rect2(0,824,622,246)
const F_SCALE:=Rect2(708,627,450,627)
const STATION:Texture2D=preload("res://Liubai/art/glow/station.png")
const F_POST:=Rect2(64,10,468,600)
const F_SHEET:=Rect2(626,13,615,587)
const F_SWASH:=Rect2(5,661,605,570)
const F_SLEEP:=Rect2(616,645,637,575)
const F_SACK:=Rect2(32,20,473,474)
const F_BELL:=Rect2(558,23,395,475)
const F_ROLL:=Rect2(1027,104,493,330)
const F_MAPLE:=Rect2(29,542,461,422)
const F_STACK:=Rect2(506,552,500,403)
const F_PATCH:=Rect2(1041,532,462,458)
const MIST:=Color("c1cede")
const GILT:=Color("fff0b4")
const AURORA:=Color("a3edff")
const LAPIS_DOCK:=Color("433657")
const PAINT_LOCAL:Shader=preload("res://Liubai/scenes/ink_place.gdshader")
var _paper:=ShaderMaterial.new()
var mask:=0
var moving:=false
var _level:=PackedFloat32Array()
var _age:=PackedFloat32Array()
var _fade:=1.
var _time:=0.
var _reply:=0
var _echo:=1.
var _cover:=0.
var _stowed:=false
var _dense:=0.
var _breath:=0.
var _pulse_cool:=0.
var _pulse_warm:=0.
var _flip_time:=-4.
var _next_turn:=.27
var _page_request:=false

func _ready() -> void:
    name="InkLandscape"
    show_behind_parent=true
    texture_filter=CanvasItem.TEXTURE_FILTER_LINEAR_WITH_MIPMAPS
    _paper.shader=PAINT_LOCAL
    material=_paper
    _level.resize(Sign.COUNT)
    _age.resize(Sign.COUNT)
    clear_landscape()

func clear_landscape() -> void:
    mask=0
    _fade=1.
    _time=0.
    _echo=1.
    _reply=0
    _flip_time=-4.
    _next_turn=.27
    _page_request=false
    _dense=0.
    _level.fill(0.)
    _age.fill(0.)
    _stowed=false
    moving=false
    queue_redraw()

func receive(bits:int) -> void:
    if bits<0 or not is_node_ready():return
    var actual:=bits&((1<<Sign.COUNT)-1)
    if actual==mask:return
    if actual==0 and _stowed:
        clear_landscape()
        return
    for i in Sign.COUNT:
        var flag:=1<<i
        if (actual&flag)!=0 and (mask&flag)==0:
            _age[i]=.0
            if i==Sign.TOME:_next_turn=_time+.27
    mask=actual
    moving=true

func reply(answer:int) -> void:
    if answer not in [1,2] or mask==0:return
    _reply=answer
    if (mask&(1<<Sign.TOME))!=0:_page_request=true
    _echo=0.

func _amt(slot:int) -> float:
    return _swing(_level[slot])

func _glide(slot:int) -> float:
    return _swing(_age[slot]/.74)

func step_scene(clip:String,dt:float,stage:Node2D) -> void:
    if not moving:return
    var host:=get_parent() as Node2D
    var hide_now:=clip in ["Dead","Revive","Win"] or not host.transform.is_finite() or absf(host.transform.determinant())<.00001
    if hide_now:
        if not _stowed:
            _stowed=true
            queue_redraw()
        return
    # The puppet moves while attacking. Anchor scenery to the ground of the
    # owning actor instead of quantising positions to screen pixels.
    transform=host.transform.affine_inverse()
    if dt<=0.:return
    _stowed=false
    var active:bool=stage.running and stage.release_at<0.
    var main:bool=active and stage.cue in ["R26","R20"]
    var big:bool=active and (main or stage.first>=0.)
    var dim:=1.
    if big:
        dim=lerpf(.038 if main else .194,1.,smoothstep(-.51,-.056,stage.elapsed-stage.end_at))
    _fade=move_toward(_fade,dim,dt*(4.9 if dim<_fade else 2.96))
    _time+=dt
    # Finish the current page before starting another; simultaneous replies
    # coalesce. Neither a reply nor a refresh rewinds a page in mid-air.
    if (mask&(1<<Sign.TOME))!=0 and _time-_flip_time>.862 and (_page_request or _time>=_next_turn):
        _page_request=false
        _flip_time=_time
        _next_turn=_time+3.26
    _echo=minf(1.,_echo+dt)
    _pulse_warm=_beat(_echo,.025,.23,.79) if _reply==1 else 0.
    _pulse_cool=_beat(_echo,.025,.26,.865) if _reply==2 else 0.
    _breath=.5+.5*sin(_time*1.86)
    _cover=0.
    var alive:=false
    for i in Sign.COUNT:
        var gained:bool=(mask&(1<<i))!=0
        if gained:
            alive=true
            # The moon/door tableau gives way to its smaller living echo.
            if main and _level[i]<.001 and stage.end_at-stage.elapsed>.53 and (
                    (i==Sign.WARDEN and stage.cue=="R26") or (i==Sign.DOOR and stage.cue=="R20")):
                continue
            _age[i]+=dt
        elif _level[i]<=0.:continue
        _level[i]=move_toward(_level[i],1. if gained else 0.,dt*(1.96 if gained else 4.56))
        alive=alive or _level[i]>0.
        _cover+=_level[i]
    _dense=smoothstep(3.,10.,_cover)
    if not alive:
        clear_landscape()
        return
    queue_redraw()

func _stamp(page:Texture2D,area:Rect2,pivot:Vector2,here:Vector2,zoom:float,tilt:float,k:float,
        wash:=Color.WHITE,passage:=0.,flipped:=false) -> void:
    if k<.0025:return
    _fixed(page,area,here,pivot,Vector2(-zoom if flipped else zoom,zoom),tilt,Color(wash,k),passage)

func _cast(here:Vector2,size:float,k:float) -> void:
    _light(here,Vector2(size,6.3),INK,k*.71)
    _light(here,Vector2(size*.57,2.3),LAPIS_DOCK,k*.57)

func _star_drift(p:Vector2,h:float,w:float,k:float,gold:bool,n:int) -> void:
    if k<.003:return
    for i in n:
        var u:=fposmod(_time*(.237+.171*_seed(i+14))+_seed(i+37),1.)
        var a:=_air(u,.02,.23,.61,1.)*k
        var point:=p+Vector2(w*(_seed(i+93)-.5)+sin(4.*u+i)*7.,-h*u)
        var col:=GILT if gold else AURORA
        if i%3==0:_spark(point,1.65+2.01*_seed(i+181),col,a,u*.69)
        else:_light(point,Vector2(1.3,2.29),col,a*.94,-.31,8)
