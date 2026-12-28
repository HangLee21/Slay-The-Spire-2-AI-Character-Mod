extends Node2D
## All state belongs to this one background. Mouse events are observed,
## never accepted; the game's own buttons and hotkeys keep their full input.
const Paint = preload("res://Liubai/scenes/harbor_parts.gd")
const Skiff = preload("res://Liubai/scenes/skiff.gd")
const Eyes = preload("res://Liubai/scenes/eyes.gd")
const Gleam = preload("res://Liubai/scenes/firstlight.gd")
const ART := Vector2(1672,941)
const HAND := Vector2(999,282)
const HAIRPIN := Vector2(1193,121)
const NAPE := Vector2(1150,220)
const HEAD_RATIO := .92
const NECK_LIFT := Vector2(0,-3.6)
const FLIGHT := 3.16
const INVALID := Vector2(-9999,-9999)
enum { NONE, BOAT, FACE, WING }

var _water: TextureRect
var _sun: ShaderMaterial
var _figure := Node2D.new()
var _skirt: Polygon2D
var _curls := Sprite2D.new()
var _back: Polygon2D
var _arm: Polygon2D
var _wing: Polygon2D
var _head: Polygon2D
var _eyes := Eyes.new()
var _skiff := Skiff.new()
var _fire := Gleam.new()
var _t := 0.0
var _flight := -10.0
var _wink := -10.0
var _gust := -10.0
var _enter := 0.0
var _cursor := INVALID
var _look := Vector2.ZERO
var _focus := Vector3.ZERO
var _flip := false
var _hot := NONE

func _ready() -> void:
    process_priority = 90
    _water = get_parent() as TextureRect
    _sun = _water.material.duplicate() as ShaderMaterial
    _water.material = _sun
    _figure.name = "WhiteDragon"
    add_child(_figure)
    _skirt = Paint.layer(_figure,"Silk",Paint.CLEAN,Paint.SKIRT)
    _curls.name = "Breeze"
    _curls.texture = Paint.HAIR
    _curls.centered = false
    _curls.texture_filter = CanvasItem.TEXTURE_FILTER_LINEAR_WITH_MIPMAPS
    _figure.add_child(_curls)
    _back = Paint.layer(_figure,"Shoulder",Paint.CLEAN,Paint.BODY)
    _wing = Paint.layer(_figure,"Wing",Paint.MAIN,Paint.WING)
    _arm = Paint.layer(_figure,"Sleeve",Paint.CLEAN,Paint.ARM)
    _head = Paint.layer(_figure,"Smile",Paint.MAIN,Paint.FACE)
    # Preserve the warm rim light of the quay and the original eye paint.
    # Under the cool skylight the same silk reads as white as in battle.
    var white := ShaderMaterial.new()
    white.shader = preload("res://Liubai/scenes/harbor_light.gdshader")
    white.set_shader_parameter("silver",.855)
    _skirt.material = white
    _curls.material = white
    var neck := white.duplicate() as ShaderMaterial
    neck.set_shader_parameter("piece",4)
    _back.material = neck
    var face := white.duplicate() as ShaderMaterial
    face.set_shader_parameter("piece",1)
    _head.material = face
    var arm := white.duplicate() as ShaderMaterial
    arm.set_shader_parameter("piece",2)
    _arm.material = arm
    var membrane := white.duplicate() as ShaderMaterial
    membrane.set_shader_parameter("piece",3)
    membrane.set_shader_parameter("silver",.685)
    _wing.material = membrane
    _eyes.name = "Lashes"
    _figure.add_child(_eyes)
    _skiff.name = "Ferry"
    _figure.add_child(_skiff)
    _fire.name = "Sparks"
    _figure.add_child(_fire)
    # Only retire the original, uncut illustration after the new rig is ready.
    _fit()
    tick(0.0)
    _water.texture = Paint.QUAY
    visibility_changed.connect(_visibility)
    _visibility()
    queue_redraw()

func _visibility() -> void:
    var live := is_visible_in_tree()
    set_process(live)
    set_process_input(live)
    if not live:
        _flight = -10.0
        _gust = -10.0
        _wink = -10.0
        _focus = Vector3.ZERO
        _look = Vector2.ZERO
        _cursor = INVALID
        _fire.clear_wake()

func _draw() -> void:
    # A stack of feathered contact shadows in dock coordinates.
    for j in 12:
        var f := j/11.0
        draw_set_transform(Vector2(1142,863),-.033,Vector2(1.0,.088))
        draw_circle(Vector2.ZERO,294+156*f,Color(.075,.045,.153,.081*(1.0-f*.72)))
    draw_set_transform(Vector2(1008,891),-.026,Vector2(1.0,.117))
    draw_circle(Vector2.ZERO,78,Color(.097,.053,.146,.36))

func _fit() -> void:
    # Mirror the shader's SCREEN_UV frame independently of the game's
    # overscan, pivot, UI scale and animated parent transform.
    var view := get_viewport_rect().size
    if view.y < 1:
        return
    var s := view.y / ART.y
    var x := (view.x - s*ART.x) * (1.0 if view.aspect() > ART.aspect() else .6)
    var screen := Transform2D(Vector2(s,0),Vector2(0,s),Vector2(x,0))
    var parent_global := _water.get_global_transform_with_canvas()
    if absf(parent_global.determinant()) > .0000001:
        transform = parent_global.affine_inverse() * screen

func _over_ui(pixel: Vector2) -> bool:
    var p := pixel/get_viewport_rect().size
    # Reserved header/skin area, information block, portrait/ascension row
    # and the two navigation arrows. These zones have no art interactions.
    if p.x < .48 or p.x > .965 or p.y < .035 or p.y > .675:
        return true
    if p.x > .652 and p.y < .154:
        return true
    var hovered := get_viewport().gui_get_hovered_control()
    if hovered == null or hovered.is_ancestor_of(self):
        return false
    if hovered is BaseButton or hovered.focus_mode != Control.FOCUS_NONE:
        return true
    var box := hovered.get_global_rect().size / get_viewport_rect().size
    return box.x < .5 and box.y < .43

func _input(event: InputEvent) -> void:
    if not is_visible_in_tree():
        return
    if event is InputEventMouseMotion:
        if not event.relative.is_zero_approx():
            _cursor = event.position
    elif event is InputEventMouseButton and event.button_index == MOUSE_BUTTON_LEFT and event.pressed:
        _cursor = event.position
        react(_cursor)
    elif event is InputEventScreenTouch and event.pressed:
        _cursor = event.position
        react(_cursor)
    elif event is InputEventJoypadButton or event is InputEventKey:
        _cursor = INVALID

func _pick(pixel: Vector2) -> int:
    if _over_ui(pixel):
        return NONE
    var p := _figure.get_global_transform_with_canvas().affine_inverse()*pixel
    if ((_skiff.position - p)/Vector2(80,63)).length_squared() < 1.0 or (p-HAND).length_squared() < 4800.0:
        return BOAT
    var face := _head.transform.affine_inverse()*p - Vector2(1138,154)
    if (face/Vector2(110,113)).length_squared() < 1.0:
        return FACE
    if Geometry2D.is_point_in_polygon(_wing.transform.affine_inverse()*p,_wing.polygon):
        return WING
    if ((p-Vector2(1370,232))/Vector2(169,64)).length_squared() < 1.0:
        return WING
    if p.distance_squared_to(Vector2(1126,461)) < 5560.0:
        return BOAT
    return NONE

func react(pixel: Vector2) -> int:
    var which := _pick(pixel)
    match which:
        BOAT:
            if _t-_flight >= FLIGHT:
                _flight = _t
                _fire.clear_wake()
        FACE:
            if _t-_wink > .78:
                _flip = not _flip
                _wink = _t
        WING:
            if _t-_gust > .87:
                _gust = _t
    return which

func _process(dt: float) -> void:
    _fit()
    tick(minf(dt,.1))

static func _pulse(t: float, start: float, up: float, hold: float, finish: float) -> float:
    return smoothstep(start,up,t)*(1.0-smoothstep(hold,finish,t))

static func _sail(f: float) -> Vector2:
    # Smooth lift-off, a tightening bank in the open sky, then a broad
    # return arc. The endpoints have zero velocity relative to the hand.
    var phi := TAU*smoothstep(0.0,1.0,f)
    var arc := 1.0-cos(phi)
    return Vector2(-171*arc+62*sin(phi),-87*arc-16*(1.0-cos(2.0*phi))-102*sin(phi)*sqrt(.5*arc))

func tick(dt: float) -> void:
    _t += dt
    _enter = minf(1.0,_t/.95)
    var flight := clampf((_t-_flight)/FLIGHT,0,1)
    var wink := _t-_wink
    var puff := _t-_gust
    _hot = _pick(_cursor) if _cursor != INVALID else NONE
    var target := Vector3(float(_hot==BOAT),float(_hot==FACE),float(_hot==WING))
    var gaze := Vector2.ZERO
    if _cursor != INVALID:
        gaze = ((_cursor/get_viewport_rect().size-Vector2(.67,.23))*2.35).limit_length(1.0)
    var height := _pulse(flight,.0,.16,.81,1.0)
    if height > 0:
        gaze = gaze.lerp((_sail(flight)/Vector2(190,156)+Vector2(-.6,.42)).limit_length(),height)
    _look = _look.lerp(gaze,1.0-exp(-5.1*dt))
    _focus = _focus.lerp(target,1.0-exp(-9.3*dt))
    var laugh := _pulse(wink,.0,.26,.37,.94)
    var gust := _pulse(puff,.0,.37,.42,1.67)
    var breath := sin(_t*1.67-.61)
    var wind := sin(_t*1.94+.64)+.32*sin(_t*3.34)
    var recoil := (1.-_enter)*(1.-_enter)
    var depth := _look.x*3.15
    _sun.set_shader_parameter("sun_time",_t)
    _sun.set_shader_parameter("parallax_px",Vector2(depth,_look.y*1.82))
    # Small entrance step. Make room for the top HUD even at full inhale.
    _figure.scale = Vector2.ONE*.948
    _figure.position = Vector2(54+depth+16*recoil,46+_look.y*1.7)
    var waist := Paint.turn(Vector2(1120,448),-.007*breath+.0085*_look.x-.019*laugh)
    waist.origin.y -= 2.8*breath
    _back.transform = waist
    var reach := .005*breath+.006*_focus.x+.009*_pulse(flight,.0,.13,.22,.55)
    var hand := waist*Paint.turn(Vector2(1160,269),reach)
    _arm.transform = hand
    var head_roll := -.012*sin(_t*1.67-.2)+.032*_look.x-.018*_look.y+.081*laugh+.03*_focus.y-.048*height+.063*recoil
    # The entire articulated head shares one neck pivot. Eye patches, the
    # click target and the pin glint all follow the same transform.
    var skull := Transform2D(head_roll,Vector2.ONE*HEAD_RATIO,0.0,NAPE+NECK_LIFT)
    skull.origin -= skull.basis_xform(NAPE)
    var head := waist*skull
    _head.transform = head
    _eyes.transform = head
    var curl := Transform2D(.051+.023*wind-.033*gust-.015*_focus.z+.013*laugh,
          NAPE+NECK_LIFT+(Vector2(1168,171)-NAPE)*HEAD_RATIO)
    curl.x *= .269
    curl.y *= .302
    curl.origin -= curl.basis_xform(Vector2(88,167))
    _curls.transform = waist*curl
    var open := .028*sin(_t*1.67-1.31)-.012*sin(_t*3.34-.26)-.057*_focus.z-.042*height
    open += -.139*gust+.042*_pulse(puff,.45,.7,.79,1.13)-.054*recoil
    _wing.transform = waist*Paint.turn(Vector2(1174,341),open, .986+.012*wind+.014*gust)
    var b := fmod(_t,12.91)
    var blink := maxf(_pulse(b,1.2,1.291,1.327,1.49),_pulse(b,5.27,5.355,5.38,5.51))
    blink = maxf(blink,maxf(_pulse(b,5.56,5.64,5.672,5.81),_pulse(b,10.09,10.19,10.224,10.38)))
    var shut := _pulse(wink,.052,.159,.37,.54)
    if wink < .65:
        blink = 0.0
    _eyes.pose(maxf(blink,shut if _flip else .14*laugh),maxf(blink,shut if not _flip else .14*laugh),_look)
    var route := _sail(flight)
    var light := .11+.08*sin(3.47*_t)+.65*_focus.x+.64*height+.67*_pulse(flight,0,.047,.089,.182)
    light = clampf(light,0,1)
    var boat := hand*HAND + Vector2(0,1.0)-Vector2(0,5*_focus.x)
    boat += route
    _skiff.position = boat
    _skiff.scale = Vector2.ONE*(1.0-.43*height+.035*_focus.x)
    _skiff.rotation = .014*wind+.026*_focus.x+.197*height*sin(1.14*TAU*flight-.7)
    _skiff.pose(-.06*wind+.56*height*sin(TAU*flight),-.14*height*cos(TAU*flight),wind*.65,light)
    _fire.light(_t,dt,boat,head*HAIRPIN,light,laugh,gust,flight if flight > 0 and flight < 1.0 else -1.)
