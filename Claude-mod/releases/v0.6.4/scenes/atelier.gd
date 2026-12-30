extends Node2D
## This lives below the game's own selection controls. No control is added,
## no pointer event is consumed and no gameplay RNG is consulted.
const Dress = preload("res://ClaudeLady/scenes/terrace/wardrobe.gd")
const Shine = preload("res://ClaudeLady/scenes/terrace/light.gd")
const SPACE:=Vector2(1672.,941.)
const DIAL:=Vector2(886.,252.)
const CUP:=Vector2(914.,542.)
const INVALID:=Vector2(-5000.,-5000.)
const SCALE:=.630
const PLACE:=Vector2(878.,148.)
const TURN:=TAU/3.
const SCRIPT:="res://ClaudeLady/scenes/tea.json"
@onready var canvas: TextureRect = get_parent()
var lady:=Dress.new()
var silk:=Shine.new()
var script_data: Dictionary
var sky: ShaderMaterial
var elapsed:=0.
var time:=0.
var reaction:=""
var hover:=""
var pose:="idle"
var mood:=""
var ticks:=0
var _cursor:=INVALID
var _glance:=Vector2.ZERO
var _depth:=Vector2.ZERO
var _guard:=0.
var _blush:=0.
var _joy:=0.
var _look_offset:=Vector2.ZERO
var _wind_at:=-20.
var _flight_at:=-20.
var _watch_at:=-20.
var _tea_at:=-20.
var _petal_at:=-20.
var _face_at:=-20.
var _turn:=0.
var _turn_target:=0.
var _start:=0.
var _bell:=0.
var _warm:=0.
var _hover_dial:=0.
var _repeat:=false
var _roll:=0.
var _lean:=0.
var _squint:=Vector2.ZERO
var _last_frame:=Transform2D.IDENTITY

func _ready() -> void:
    process_priority=90
    script_data=JSON.parse_string(FileAccess.get_file_as_string(SCRIPT))
    sky=canvas.material.duplicate() as ShaderMaterial
    canvas.material=sky
    lady.name="Wanyin"
    silk.name="Nightfall"
    add_child(lady)
    add_child(silk)
    visibility_changed.connect(_visibility)
    _fit()
    _reset()
    _visibility()
    queue_redraw()

func _reset() -> void:
    ticks=0
    elapsed=0.
    time=0.
    hover=""
    reaction=""
    mood=""
    pose="idle"
    _cursor=INVALID
    _glance=Vector2.ZERO
    _depth=Vector2.ZERO
    _guard=0.
    _blush=0.
    _joy=0.
    _look_offset=Vector2.ZERO
    _wind_at=-20.
    _flight_at=-20.
    _watch_at=-20.
    _tea_at=-20.
    _petal_at=-20.
    _face_at=-20.
    _turn=0.
    _turn_target=0.
    _start=0.
    _bell=0.
    _warm=0.
    _hover_dial=0.
    _repeat=false
    _roll=0.
    _lean=0.
    _squint=Vector2.ZERO
    tick(0.)

func _visibility() -> void:
    var live:=is_visible_in_tree()
    set_process(live)
    set_process_input(live)
    if not live:
        _reset()
    else:
        _fit()

func _fit() -> void:
    var view:=get_viewport_rect().size
    if view.y<=0. or view.x<=0.:
        return
    var scale_y:=view.y/SPACE.y
    var dx:=(view.x-scale_y*SPACE.x)*(1. if view.aspect()>SPACE.aspect() else .6)
    var host:=canvas.get_global_transform_with_canvas()
    if absf(host.determinant())>.0000001:
        _last_frame=Transform2D(Vector2(scale_y,0.),Vector2(0.,scale_y),Vector2(dx,0.))
        transform=host.affine_inverse()*_last_frame

func _art(pixel: Vector2) -> Vector2:
    return _last_frame.affine_inverse()*pixel

func _screen(point: Vector2) -> Vector2:
    return _last_frame*point

func blocked(pixel: Vector2) -> bool:
    var p:=pixel/get_viewport_rect().size
    if p.x<.48 or p.x>.965 or p.y<.035 or p.y>.675 or (p.x>.652 and p.y<.154):
        return true
    var ui:=get_viewport().gui_get_hovered_control()
    if ui==null or ui.is_ancestor_of(self):
        return false
    if ui is BaseButton or ui.focus_mode!=Control.FOCUS_NONE:
        return true
    var size:=ui.get_global_rect().size/get_viewport_rect().size
    return size.x<.5 and size.y<.43

static func ellipse(p: Vector2,centre: Vector2,extent: Vector2) -> bool:
    return ((p-centre)/extent).length_squared()<1.

func pick(point: Vector2) -> String:
    var p:=lady.transform.affine_inverse()*point
    var bg:=point+_depth
    if ellipse(bg,CUP,Vector2(53,42)): return "tea"
    if ellipse(bg,DIAL,Vector2(42,60)) or ellipse(p,lady.tick_position,Vector2(68,68)):
        return "watch"
    var h:=lady.head.affine_inverse()*p
    if ellipse(h,Dress.DAISY,Vector2(235,249)) or ellipse(lady.waist.affine_inverse()*p,Dress.BOW,Vector2(74,73)):
        return "flower"
    if ellipse(h,Vector2(554,636),Vector2(438,428)):
        return "face"
    var grip:=lady.hand.affine_inverse()*p-Dress.PIN
    if grip.length()<165. and (grip.length()<48. or absf(Vector2.UP.angle_to(grip)-(.42-.255*lady.opening))<.27+1.11*lady.opening):
        return "face"
    if ellipse(p,Vector2(761,295),Vector2(277,171)) or ellipse(p,Vector2(554,603),Vector2(104,106)) or ellipse(p,Vector2(257,641),Vector2(82,86)):
        return "chair"
    return ""

func react(key: String,_point: Vector2) -> void:
    if not script_data.has(key): return
    var next:=key
    match key:
        "watch":
            ticks=(ticks+1)%3
            _watch_at=elapsed
            _start=_turn
            _turn_target+=TURN
            if ticks==0:
                next="chime"
                _flight_at=elapsed
        "face":
            if elapsed-_face_at<.075: return
            _repeat=reaction in ["face","again"] and time>85.
            if _repeat:
                next="again"
            _face_at=elapsed
        "chair": _wind_at=elapsed
        "flower": _petal_at=elapsed
        "tea": _tea_at=elapsed
    time=0.
    reaction=next
    mood=script_data[next].key

func _input(event: InputEvent) -> void:
    if not is_visible_in_tree() or event.device==InputEvent.DEVICE_ID_EMULATION:
        return
    var tap:bool=(event is InputEventMouseButton and event.pressed and event.button_index==MOUSE_BUTTON_LEFT) or (event is InputEventScreenTouch and event.pressed)
    if tap or event is InputEventMouseMotion or event is InputEventScreenDrag:
        _fit()
        _cursor=event.position
        hover="" if blocked(_cursor) else pick(_art(_cursor))
        if tap and hover!="":
            react(hover,_art(_cursor))
    elif event is InputEventJoypadButton or event is InputEventKey:
        _cursor=INVALID
        hover=""
    elif event is InputEventScreenTouch and not event.pressed:
        _cursor=INVALID
        hover=""

func _notification(what: int) -> void:
    if what==NOTIFICATION_WM_MOUSE_EXIT:
        _cursor=INVALID
        hover=""

func _process(dt: float) -> void:
    _fit()
    tick(dt)

static func pulse(t: float,a: float,b: float,c: float,d: float) -> float:
    return smoothstep(a,b,t)*(1.-smoothstep(c,d,t))

func _score() -> void:
    pose="idle"
    if reaction!="":
        var keys:Array=script_data[reaction].poses
        for beat: Array in keys:
            if beat[0]>time: break
            pose=beat[1]
        if time>=keys.back()[0]:
            reaction=""
            mood=""

func tick(dt: float) -> void:
    elapsed+=dt
    time+=dt*1000.
    _score()
    var follow:=1.-exp(-6.5*dt)
    var answer:=1.-exp(-14.2*dt)
    var target:=Vector2.ZERO
    if _cursor!=INVALID:
        hover="" if blocked(_cursor) else pick(_art(_cursor))
        target=((_art(_cursor)-Vector2(1132.,207.))/Vector2(530.,410.)).limit_length()
    _glance=_glance.lerp(target,follow)
    _depth=_glance*Vector2(3.18,1.89)
    _hover_dial=lerpf(_hover_dial,float(hover=="watch"),answer)
    var step:=pow(1.-smoothstep(.0,.92,elapsed),2.)
    lady.scale=Vector2.ONE*SCALE
    lady.position=PLACE
    var breath:=sin(elapsed*1.67-.62)
    var wave:=elapsed-_wind_at
    var petal:=elapsed-_petal_at
    var gust:=pulse(wave,.0,.38,.45,1.72)
    var answer_face:=elapsed-_face_at
    var delay:=elapsed-_tea_at
    var flight:=elapsed-_flight_at
    var wing:=pulse(flight,.03,.48,3.10,3.76)
    var ring:=elapsed-_watch_at
    var touch:=pulse(ring,0.,.123,.19,.96)
    var flight_clock:=pulse(flight,.69,1.08,1.51,2.44)
    _warm=lerpf(_warm,maxf(.45*float(hover=="tea"),pulse(delay,0.,.37,1.21,1.92)),follow)
    _bell=maxf(flight_clock,.32*_hover_dial+.58*touch)
    var paleness:=pulse(petal,.0,.16,1.22,2.25)
    var raise:=pulse(answer_face,.065,.367,2.13 if _repeat else 1.39,2.58 if _repeat else 1.83)
    var peek:=pulse(answer_face,.59,.76,.98,1.26)
    raise*=1.-.32*peek
    raise=maxf(raise,.65*pulse(petal,.36,.78,1.36,1.96))
    raise=maxf(raise,.35*pulse(flight,.02,.26,.45,.71))
    var shy:=maxf(pulse(answer_face,.0,.26,1.54,2.3),paleness)
    _blush=lerpf(_blush,clampf(shy+.47*_warm+.17*float(hover=="face"),0.,1.),follow)
    _guard=lerpf(_guard,raise,answer)
    _joy=lerpf(_joy,maxf(wing,.82*peek+.4*_warm),follow)
    var drink:=pulse(delay,.13,.42,1.06,1.87)
    var watch:=pulse(ring,.0,.18,.39,.86)
    var listen:=pulse(flight,.29,.63,2.61,3.64)
    var lower:=maxf(drink,maxf(watch,raise*.54))
    var roll:=.015*raise-.011*sin(elapsed*1.67-.18)+.033*_glance.x+.024*float(hover=="face")
    roll+=-.098*lower+.068*listen+.066*peek-.039*gust-.043*paleness
    _roll=lerpf(_roll,roll,1.-exp(-8.4*dt))
    _lean=lerpf(_lean,-.026*lower+.010*_glance.x+.016*listen-.010*gust,follow)
    var air:=Vector2(.029*sin(elapsed*1.81+.7)+.012*sin(elapsed*3.23),.048*sin(elapsed*1.81-.24))
    air.x+=-.101*gust+.023*pulse(wave,.61,.89,.94,1.32)-.018*listen-.027*step
    air.y-=.141*pulse(wave,.09,.52,.55,1.92)+.042*listen
    # Eye contact at rest, small gaze shifts under stationary lashes.
    var beat:=fposmod(elapsed,12.91)
    var blink:=maxf(pulse(beat,1.2,1.30,1.335,1.51),pulse(beat,5.25,5.34,5.385,5.52))
    blink=maxf(blink,maxf(pulse(beat,5.58,5.665,5.702,5.86),pulse(beat,10.16,10.26,10.29,10.46)))
    if reaction!="":
        blink=0.
    blink=maxf(blink,pulse(answer_face,.0,.073,.14,.34))
    blink=maxf(blink,pulse(delay,.18,.34,.79,1.13))
    blink=maxf(blink,maxf(pulse(petal,0.,.09,.127,.27),pulse(petal,.28,.36,.41,.55)))
    blink=maxf(blink,pulse(wave,.115,.24,.28,.46))
    blink=maxf(blink,pulse(ring,.0,.068,.096,.225))
    if reaction=="" and blink>.6: pose="blink"
    _squint=Vector2.ONE*blink
    if _repeat: _squint.x=maxf(_squint.x,pulse(answer_face,.39,.54,.735,.96))
    var gaze_target:=.27*_glance
    gaze_target=gaze_target.lerp(Vector2(-.88,.74),maxf(drink,watch))
    gaze_target=gaze_target.lerp(Vector2(-.86,.1),raise*(1.-peek))
    var origin:=lady.transform*Dress.TICK
    var destination:=DIAL-_depth
    var progress:=clampf(flight/Shine.SPAN,0.,1.)
    var where:=Shine.path(progress,origin,destination)
    var aim:=(where-lady.transform*(lady.head*Dress.EYES))/Vector2(164.,198.)
    gaze_target=gaze_target.lerp(aim.limit_length(),wing*(1.-raise))
    _look_offset=_look_offset.lerp(gaze_target,answer)
    var phase:=clampf(ring/.51,0.,1.)
    _turn=lerpf(_start,_turn_target,smoothstep(.0,.85,phase)+.06*sin(PI*phase))
    lady.pose(elapsed,breath,air,_roll+.058*step,_lean,_guard,_squint,_look_offset,
        _blush,_joy,_turn,maxf(wing,touch)*float(ticks==0),ticks)
    sky.set_shader_parameter("offset_px",_depth)
    sky.set_shader_parameter("hour",fposmod(elapsed,628.3185))
    sky.set_shader_parameter("resonance",_bell)
    sky.set_shader_parameter("invite",_warm)
    silk.show_light(elapsed,lady.transform*lady.tick_position,destination,CUP-_depth,lady.transform*(lady.head*Dress.DAISY),
        progress,touch,_hover_dial,_warm,petal,wave,answer_face if _repeat else -1.)

# Shadows belong to the static floor. Moving hair and eye input need no redraw.
func _draw() -> void:
    # A diffuse shadow under the train, two short sole shadows, then
    # a small, darker contact patch for each heel and each ball of foot.
    _pool(Vector2(510.,1116.),Vector2(486.,90.),-.063,.35)
    _pool(Vector2(368.,1155.),Vector2(251.,48.),-.098,.31)
    _sole(Dress.FREE_PAD,Dress.FREE_HEEL,.76)
    _sole(Dress.SUPPORT_PAD,Dress.SUPPORT_HEEL,1.)
    draw_set_transform(Vector2.ZERO)

func _sole(pad: Vector2,heel: Vector2,load_factor: float) -> void:
    var tilt:=(heel-pad).angle()
    _pool((pad+heel)*.5,Vector2(88.,14.),tilt,.43*load_factor)
    _pool(pad+Vector2(5.,-1.),Vector2(44.,5.6),tilt*.4,.75*load_factor)
    _pool(heel,Vector2(23.,4.5),-.04,.77*load_factor)

func _pool(pt: Vector2,radii: Vector2,angle: float,opacity: float) -> void:
    draw_set_transform(PLACE+pt*SCALE,angle,radii*(SCALE/64.))
    for i in 10:
        var f:=float(i)/9.
        draw_circle(Vector2.ZERO,64.*(1.-.78*f),Color(.067,.046,.124,opacity*(.033+.141*f)),true,-1.,true)
