extends Node2D
## The game's AnimationPlayer supplies the action and the contact clock. This
## rig draws in local combat units. No timer, scene-tree hook or game mutation.
const Score = preload("res://Liubai/scenes/choreography.gd")
const Tail = preload("res://Liubai/scenes/fantail.gd")
const Ward = preload("res://Liubai/scenes/ward.gd")
const Expressions = preload("res://Liubai/scenes/battle_eyes.gd")
const Strike = preload("res://Liubai/scenes/strike.gd")
const Stitch = preload("res://Liubai/scenes/flourish.gd")
const Silk = preload("res://Liubai/scenes/silk.gd")
const PEARL: Shader = preload("res://Liubai/scenes/pearl.gdshader")
const TRAIN: Texture2D = preload("res://Liubai/art/rig/trains.png")
const WINDS: Texture2D = preload("res://Liubai/art/rig/winds.png")
const STRIDE: Texture2D = preload("res://Liubai/art/rig/stride.png")
const BODY: Texture2D = preload("res://Liubai/art/rig/joints.png")
const WINGS: Texture2D = preload("res://Liubai/art/rig/wings.png")
const FOLDS: Texture2D = preload("res://Liubai/art/rig/folds.png")
const ARMS: Texture2D = preload("res://Liubai/art/rig/clasp.png")
const DIM := Color(.877,.89,.94)
const BACK := Color(.917,.929,.979)
const ANCHOR := Vector2(0,-161)
const FACE := Vector2(339,456)
const SOLE := Vector2(322,1941)
const ANKLE := Vector2(321,1474)
const BOOT := Rect2(153,1445,476,526)
const SHIN := Rect2(161,233,374,1257)
const WING := Rect2(6,4,611,616)
const UPPER := Rect2(156,28,315,586)
const FIST := Rect2(661,90,563,484)
const PALM := Rect2(16,641,579,592)

var _source: AnimationPlayer
var _ink: Sprite2D
var _shadow: Sprite2D
var _fold := 0.0
var _before_fold := 0.0
var _code := ""
var _plus := false
var _pending := .0
var _beat := 0
var _opened := 0
var _answer := 0
var _marks: Array[WeakRef] = []
var _clock := 0.0
var _name := ""
var _elapsed := -1.0
var _started_clip := ""
var _pose: Array = []
var _blend: Array = []
var _short_keys: Array = []
const LIGHT_STRIKES := ["B01","B03","C01","C03","C06"]
const LIGHT_GUARDS := ["B02","B04","C11","C20"]
var _greeting_arm:=Vector3.ZERO
var _returning:=0.
var _from := Vector2.ZERO
var _cross := 1.0
var _carry_x := 0.0
var _recoil := 1.0
var _recoil_time := .12
var _settled := false

# Scene-wide ink drawn behind the silhouette, never in the cards or HUD.
const Seascape = preload("res://Liubai/scenes/highwater.gd")
const Scenery = preload("res://Liubai/scenes/scenery.gd")
var _vista := Seascape.new()
var _place := Scenery.new()
var _tail := Tail.new()
var _ward := Ward.new()
var _face := Expressions.new()
var _glint := Stitch.new()
var _mane := Silk.new()
var _drapes: Array[Node2D] = []
var _satin := ShaderMaterial.new()
var _skin := ShaderMaterial.new()
var _crown := ShaderMaterial.new()
var _head: Sprite2D
var _body: Sprite2D
var _seat: Sprite2D
var _lining: Sprite2D
var _gown := Silk.new()
var _wings: Array[Sprite2D] = []
var _legs: Array[Line2D] = []
var _shins: Array[Sprite2D] = []
var _boots: Array[Sprite2D] = []
var _arms: Array[Sprite2D] = []
var _sleeves: Array[Sprite2D] = []
var _ruffle := Polygon2D.new()
var _guard: Sprite2D
var _jewel: Sprite2D

func _part(title: String, atlas: Texture2D, area: Rect2, tint: Color = Color.WHITE) -> Sprite2D:
    var item := Sprite2D.new()
    item.name = title
    item.texture = atlas
    item.centered = false
    item.region_enabled = true
    item.region_rect = area
    item.region_filter_clip_enabled = true
    item.offset = area.position
    item.modulate = tint
    if atlas != STRIDE:
        item.material = _skin if atlas == ARMS else _satin
    # Atlas texels are smaller than screen pixels. Trilinear minification
    # suppresses the crawling fine ink edges at battle size.
    item.texture_filter = CanvasItem.TEXTURE_FILTER_LINEAR_WITH_MIPMAPS
    add_child(item)
    return item

func _pair(side: int) -> void:
    var shade := BACK if side == 0 else Color.WHITE
    _arms.append(_part("Shoulder"+str(side), ARMS, UPPER, shade))
    var drape := Silk.new()
    drape.name = "Streamer"+str(side)
    drape.setup(WINDS,Rect2(714,34,482,1209),Vector2(1027,79))
    drape.modulate = shade
    _drapes.append(drape)
    add_child(drape)
    _sleeves.append(_part("Cuff"+str(side), ARMS, FIST, shade))

func _ready() -> void:
    process_priority = 60
    _shadow = get_node_or_null("../Shadow") as Sprite2D
    _ink = get_node_or_null("../Ink") as Sprite2D
    _source = get_node_or_null("../../AnimationPlayer") as AnimationPlayer
    for mat: ShaderMaterial in [_satin,_skin,_crown]:
        mat.shader = PEARL
        mat.set_shader_parameter("strength",.93)
    _crown.set_shader_parameter("crown",true)
    _satin.set_shader_parameter("garment",true)
    _tail.material = _satin
    _tail.get_node("NearScales").use_parent_material = true
    _tail.name = "PearlTail"
    add_child(_vista)
    add_child(_place)
    add_child(_tail)
    _wings.append(_part("Horizon", WINGS, WING, DIM))
    _wings.append(_part("Dawn", WINGS, WING))
    _mane.name = "LooseCurls"
    _mane.setup(WINDS,Rect2(24,16,648,1224),Vector2(423,177))
    _mane.modulate = Color(.945,.951,.987)
    add_child(_mane)
    _lining = _part("Lining",BODY,Rect2(570,639,680,612),Color(.52,.53,.635))
    for i in 2:
        var leg := Line2D.new()
        leg.name = "Hose"+str(i)
        leg.default_color = Color("c5b1b5") if i == 0 else Color("f4d1c8")
        leg.width = 12.3
        leg.begin_cap_mode = Line2D.LINE_CAP_ROUND
        leg.end_cap_mode = Line2D.LINE_CAP_ROUND
        leg.antialiased = true
        add_child(leg)
        _legs.append(leg)
        var cast := Color(.765,.755,.815) if i == 0 else Color.WHITE
        _shins.append(_part("Shin"+str(i), STRIDE, SHIN, cast))
        _boots.append(_part("Step"+str(i), STRIDE, BOOT, cast))
    _pair(0)
    _body = _part("Collar", BODY, Rect2(133,633,398,616))
    _gown.name = "Bell"
    _gown.setup(TRAIN,Rect2(3,19,1073,1420),Vector2(646,127))
    add_child(_gown)
    _seat = _part("PooledSilk", FOLDS, Rect2(0,0,1962,801))
    _pair(1)
    # Overlap the near cuff with its own falling flounce. Feather the join
    # above the wrist so the two painted layers read as one continuous sleeve.
    _ruffle.name = "FallingLace"
    _ruffle.texture = ARMS
    _ruffle.texture_filter = CanvasItem.TEXTURE_FILTER_LINEAR_WITH_MIPMAPS
    _ruffle.material = _skin
    _ruffle.polygon = PackedVector2Array([Vector2(156,273),Vector2(471,273),
        Vector2(471,386),Vector2(471,614),Vector2(156,614),Vector2(156,386)])
    _ruffle.uv = _ruffle.polygon
    _ruffle.polygons = [PackedInt32Array([0,1,2,5]),PackedInt32Array([5,2,3,4])]
    var fade := Color(1,1,1,0)
    _ruffle.vertex_colors = PackedColorArray([fade,fade,Color.WHITE,Color.WHITE,Color.WHITE,Color.WHITE])
    add_child(_ruffle)
    _head = _part("Crown", BODY, Rect2(52,7,530,568))
    _head.material = _crown
    _face.name = "Expressions"
    add_child(_face)
    # A folded wing shields from the right when guarding. It never replaces
    # the pose of the other wing, which still flares behind the shoulder.
    _guard = _part("Shield", WINGS, WING)
    _jewel = _part("Pin", ARMS, Rect2(805,680,257,539))
    _glint.name = "Afterglow"
    add_child(_place.fore)
    add_child(_glint)
    add_child(_ward)
    if _source == null or _ink == null:
        # A gallery or a preview may instantiate the sprite scene on its own.
        visible = false
        return
    _source.animation_started.connect(_on_clip_start)
    put_pose("Idle",0.0,0.0,Vector2.ZERO)
    _ink.hide()

func _on_clip_start(clip: StringName) -> void:
    # A replay may land on exactly the same timestamp as the previous card.
    # A time comparison alone would keep the old brush in that case.
    _started_clip = String(clip)

static func _attach(at: Vector2, angle: float, size: Vector2, pivot: Vector2) -> Transform2D:
    var x := Vector2.from_angle(angle)
    var space := Transform2D(x * size.x, x.orthogonal() * -size.y, at)
    space.origin -= space.basis_xform(pivot)
    return space

static func _pulse(t: float, start: float, contact: float, end: float) -> float:
    return smoothstep(start,contact,t) * (1.0-smoothstep(contact,end,t))

# These methods are called by InkCues only when a live combat room exists.
# They return synchronously and never resolve hits or read random game state.
func cue_card(code: String, opened: int, answer: int, upgraded: bool) -> void:
    _vista.prepare(code,upgraded)
    _place.reply(answer)
    _code = code
    _plus = upgraded
    _pending = .95
    _beat = 0
    _opened = opened
    _answer = answer

# Only the live power snapshot may add or withdraw an object.
func cue_scenery(bits: int) -> void:
    _place.receive(bits)

func cue_ward(raised: bool) -> void:
    _ward.set_guard(raised)

func cue_parry(kind: int) -> void:
    _ward.strike(kind)

func cue_impact(code: String, container: Node, world: Vector2, blocked: bool, fatal: bool) -> void:
    if not (is_instance_valid(container) and container is CanvasItem and is_inside_tree()):
        return
    var canvas := container as CanvasItem
    if not canvas.is_inside_tree() or canvas.is_queued_for_deletion() or not world.is_finite():
        return
    var matrix := canvas.get_global_transform()
    if absf(matrix.determinant()) < .00001:
        return
    # The real room supplies global canvas coordinates. Convert once and
    # allow the room to own camera shake, scrolling, pause and clean-up.
    var inverse := matrix.affine_inverse()
    var at := inverse * world
    var origin := inverse*to_global(Vector2(63,-174))-at
    # Cull the completed references without retaining a room or enemy.
    for i in range(_marks.size()-1,-1,-1):
        if _marks[i].get_ref() == null:
            _marks.remove_at(i)
    if _marks.size() >= 16:
        var old: Node = _marks.pop_front().get_ref()
        if is_instance_valid(old):
            old.queue_free()
    _vista.contact(code,world,blocked)
    var effect := Strike.new()
    effect.name = "PearlImpact"
    effect.position = at
    effect.setup(code,origin,blocked,fatal,_beat,code == _code and _plus)
    _beat += 1
    canvas.add_child(effect)
    _marks.append(weakref(effect))

func _process(delta: float) -> void:
    if not is_instance_valid(_source) or not is_visible_in_tree():
        return
    var clip := String(_source.current_animation)
    var ms := 0.0
    if clip.is_empty():
        # Godot clears current_animation after a non-looping clip. Holding
        # death here must not be interrupted by an empty player or pause.
        if _name == "Dead" or String(_source.assigned_animation) == "Dead":
            clip = "Dead"
            ms = 600.0
        else:
            clip = "Idle"
    else:
        ms = _source.current_animation_position * 1000.0
    if clip == "Dead" and _settled and ms >= 599.5:
        return
    put_pose(clip, ms, delta, _ink.position)

# Explicit sampling also drives offline playback, at any display refresh rate.
func put_pose(clip: String, ms: float, dt: float, travel: Vector2) -> void:
    var loop := clip == "Idle" or clip == "Relaxed"
    var replay := _started_clip == clip and _pending > .0
    _started_clip = ""
    var changed := clip != _name or (not loop and (replay or ms < _elapsed - .5))
    if changed:
        var light := (clip == "Attack" and _code in LIGHT_STRIKES) or (clip == "Guard" and _code in LIGHT_GUARDS)
        _short_keys = Score.short_score(clip, _pose if not _pose.is_empty() else Score.REST) if light and _pending > 0. else []
        if not _short_keys.is_empty() and clip == "Guard" and _ward.held:
            var cover := smoothstep(.42,.9,_fold)
            for i in [1,2]:
                _short_keys[i][1] = Ward._pose(_short_keys[i][1],Ward.WATCH,cover*.76)
    var small := not _short_keys.is_empty()
    if small:
        # Settle into the held stance once, without dipping to idle on the way.
        var brace := smoothstep(0.,1.,_ward.amount)
        _short_keys[-1][1] = Ward._pose(Score.REST,Ward.WATCH,brace)
        if clip == "Attack":
            _short_keys[-2][1] = Ward._pose(Score.LOWER,Ward.WATCH,.64*brace)
    var next := Score.sample(clip,ms,_short_keys)
    # A short, half-lidded lift of the chin between breaths. Keep her
    # attention forward and the hands quiet even through a long turn.
    if clip == "Idle" or clip == "Relaxed":
        var pause := _pulse(fmod(_clock,9.8),2.53,3.39,4.67)
        if pause > 0.0:
            next = next.duplicate()
            next[0] += Vector4(.28,-.38,-.39,-1.65)*pause
            next[3] += Vector4(.23,0,0,0)*pause
    var speed := absf(_source.get_playing_speed()) if is_instance_valid(_source) and _source.is_playing() else 1.
    # The far arm receives the guardian at rest. The near arm is always
    # available for the player's next card, including a cancelled greeting.
    if not small and not loop and _place.touch>.06 and not _pose.is_empty():
        _greeting_arm=Vector3(_pose[1].z,_pose[1].w,_pose[4].y)
        _returning=.126 if clip in ["Attack","Combo","Tail","Cast"] else .065
    _place.greet(loop and not _vista.running,dt*speed)
    if loop and _place.touch>0.:
        var reach_pose:=_place.touch
        next=next.duplicate()
        next[0]+=Vector4(1.,-1.8,-2.5,-13.)*reach_pose
        next[1].z=lerpf(next[1].z,-78.,reach_pose)
        next[1].w=lerpf(next[1].w,-38.,reach_pose)
        next[4].y=reach_pose
        next[3].x+=.12*reach_pose
    if changed:
        _ward.start(clip,_code if _pending > .0 else "",_fold,small)
    _ward.step(clip,ms,dt*speed)
    if _vista.running:
        next = _vista.answer(next,clip,dt*speed)
    next = _ward.apply_pose(next)
    if changed and clip in ["Attack","Guard","Tail","Cast","Combo","PowerUp"]:
        if _pending > 0.:
            _glint.begin_card(_code,_opened,_answer,_plus)
        else:
            _glint.begin_card("",0,0,false)
        _pending = 0.
    if changed and not _pose.is_empty():
        _blend = _pose
        _from = position
        # Consecutive cards can start before the previous lunge has recovered.
        # Spend the remaining distance on the follow-up, keeping the small
        # backswing and arriving exactly on its own authored contact frame.
        _carry_x = .0
        _recoil = 1.
        if _name in ["Attack","Combo","Tail"] and _from.x > .0:
            if clip in ["Attack","Combo","Tail"]:
                _carry_x = _from.x
            elif _from.x > 40.:
                # Flinch immediately but let momentum carry the feet.
                # Set the feet before the shield closes at 87 ms.
                _recoil_time = .087 if clip == "Guard" else .12
                _recoil = .0
        if small:
            _returning = 0.
            _carry_x = 0.
            _recoil = 1.
        _before_fold = _fold
        _cross = 0.0
    _name = clip
    _elapsed = ms
    _cross = minf(1.0,_cross + dt / (.048 if clip == "Hit" else .065))
    position = travel
    if small:
        # Bring any interrupted heavy attack home once. Ignore the fallback
        # sprite's jump track; the live skeleton already has its own footwork.
        position = _from * (1.-smoothstep(0.,208.,ms))
    if _carry_x > 0.:
        var reach := 128. if clip == "Tail" else 136.
        if ms >= (213. if clip == "Tail" else 188.):
            _carry_x = 0.
        else:
            position.x += _carry_x*(1.-clampf(travel.x/reach,.0,1.))
    # Treat the folded wing as a joint in its own right. A hit or a
    # replay can arrive in the middle of a guard's front-facing arc.
    _fold = smoothstep(7.,27.,next[0].y) if clip == "Guard" else .0
    if clip == "Hit":
        _fold = .32*_pulse(ms,121,167,242)
    if small:
        # Project the wing independently of the spine. Repeated blocks
        # continue from their current coverage without folding it twice.
        if clip == "Guard":
            _fold = lerpf(_before_fold,.94,smoothstep(0.,113.,ms))*(1.-smoothstep(227.,415.,ms))
        else:
            _fold = _before_fold*(1.-smoothstep(0.,151.,ms))
    _fold = _ward.folding(_fold)
    var authored:Vector4=next[1]
    var far_palm:float=next[4].y
    if not small and _cross < 1.0 and not _blend.is_empty():
        var mix := smoothstep(0,1,_cross)
        position = _from.lerp(position,mix)
        _fold = lerpf(_before_fold,_fold,mix)
        var mixed := []
        for i in 5:
            var start: Vector4 = _blend[i]
            mixed.append(start.lerp(next[i],mix))
        # The opening arc already eases out of REST. Only fade the
        # difference to the wrists held when this card arrived. A second
        # ease would pin them to her sides, then snap up before contact.
        if clip in ["Attack","Tail","Combo","Guard","Cast","PowerUp","Win"]:
            var lift := 1.0-maxf(mix,smoothstep(0.,Score.TRACKS[clip][1][0],ms))
            mixed[1] = next[1] + (_blend[1]-Score.REST[1])*lift
            # When a lunge is cut short, pass above the far wrist until
            # it lifts, then underneath. The detour starts and ends flat.
            var reach := smoothstep(30.,60.,-_blend[1].x)
            var bend := -38. if _blend[1].w > 4. else 38.
            var arc := bend*4.*lift*(1.0-lift)*reach
            mixed[1].y += arc
            mixed[1].w -= arc*.55
            var hands: Vector4 = next[4] + (_blend[4]-Score.REST[4])*lift
            mixed[4].x = hands.x
            mixed[4].y = hands.y
        next = mixed
    if _returning>0.:
        # Ease only the free arm out of the greeting. Strike timing, root
        # motion, and the attacking arm still use the original authored keys.
        var interval:=.126 if clip in ["Attack","Combo","Tail","Cast"] else .065
        _returning=clampf(_returning-dt*speed,0.,interval)
        var keep:=smoothstep(0.,interval,_returning)
        next=next.duplicate()
        next[1].z=lerpf(authored.z,_greeting_arm.x,keep)
        next[1].w=lerpf(authored.w,_greeting_arm.y,keep)
        next[4].y=lerpf(far_palm,_greeting_arm.z,keep)
    if _recoil < 1.:
        _recoil = minf(1.,maxf(ms*.001/_recoil_time,_recoil+dt/_recoil_time))
        position.x = lerpf(_from.x,travel.x,smoothstep(.0,1.,_recoil))
    # Ink resets immediately. Project the visible root to the floor while
    # the legs are still returning or pushing off from a previous attack.
    if is_instance_valid(_shadow):
        _shadow.position = Vector2(position.x-8.,-2.)
    _pose = next
    _settled = clip == "Dead" and ms >= 599.5 and _cross >= 1.0 and _recoil >= 1.0
    if not _settled:
        _clock = fmod(_clock + dt, 3600.0)
    _pending = maxf(.0,_pending-dt)
    _paint(next,clip,ms)
    if _vista.running:
        _vista.advance(clip,dt*speed)
    _place.step_scene(clip,dt*speed,_vista)
    _place.sync_gate()

func _paint(row: Array, clip: String, ms: float) -> void:
    var hips: Vector4 = row[0]
    var arms: Vector4 = row[1]
    var air: Vector4 = row[2]
    var expression: Vector4 = row[3]
    var cloth: Vector4 = row[4]
    var t := _clock
    var fall := smoothstep(33,76,hips.y)
    var rest := (1.0-fall)*(1.0-0.8*expression.z)
    var inhale := sin(t*2.19 - .75) * rest
    var sway := sin(t*1.57 + .46) * rest
    var wind := air.z
    var hip := ANCHOR + Vector2(hips.x+sway*1.14,hips.y-inhale*1.44+51*fall)
    var slope := deg_to_rad(hips.z + .8*sway + .56*inhale)
    var chest := Transform2D(slope,hip)
    var neck := chest * Vector2(-5,-58-inhale*1.13)
    var head_roll := deg_to_rad(hips.w + (1.68*sin(t*1.83-.75)-.71*inhale)*rest)
    var head_at := neck + Vector2(2,-1.6) + Vector2(-wind*1.9,0.0)
    var blade := chest * Vector2(-11,-35)
    var wing := air.x + (6.6*sin(t*2.19-.91) + 2.4*sin(t*4.38-.41))*rest
    var catch := _fold
    # Pass the right wing edge-on behind the shoulder before bringing it
    # forward. Only one drawing of that wing is ever visible.
    var back_fold := 1.0-smoothstep(.0,.38,catch)
    catch = smoothstep(.38,1.0,catch)
    _wings[0].visible = back_fold > .001
    var flare := clampf(maxf(wind*.76,wing*.026),0.0,1.0)
    # The membranes hang below the elbows at rest. They open with push-off.
    var lift_angle := wing*.74 + 13.5*flare
    var fan := clampf(wind,.0,1.0)
    var cover := 1.0 - .46*fan - .17*flare
    _wings[0].transform = _attach(blade+Vector2(9,-3),deg_to_rad(lerpf(14.2-lift_angle*.48 + 18.4*fan,9,fall)),
        Vector2(-(.134+.033*flare)*cover*maxf(.001,back_fold),.138*(1.-.44*fall)),Vector2(586,264))
    _wings[1].transform = _attach(blade,deg_to_rad(lerpf(lift_angle-10.5,-6,fall)),
        Vector2((.153+.063*flare)*(1.0-.23*fall-.12*catch),.151*(1.0-.32*fall)),Vector2(586,264))
    _mane.drop(head_at+Vector2(-6,-19),.105,.12-.064*fall,
        head_roll*.31 + .088+.24*wind+.27*fall,
        .102+.096*sin(t*2.19-1.03)*rest+.47*wind,
        .085*sin(2.19*t-2.19)*rest+.044*sin(3.7*t)*rest+.058*fall)
    var root_tail := hip + Vector2(-14,13)
    _tail.position = root_tail
    _tail.pose(t,-root_tail.y-position.y,air.y,wind,fall)
    # Each supporting foot stays planted in local space through a breath.
    _feet(hip,air.w,cloth.z,wind,fall)
    var trail := .091*cloth.w+1.68*sin(t*2.19-1.52)*rest
    _body.transform = _attach(hip,slope,Vector2(.139,.146+.0026*inhale),Vector2(320,1058))
    var sit := smoothstep(40,64,hips.y)
    _seat.visible = sit > 0.0
    _gown.visible = sit < 1.0
    _lining.visible = _gown.visible
    if _seat.visible:
        _seat.transform = _attach(hip+Vector2(1,-1),0.0,Vector2(.066+sit*.012,(-hip.y+1)/630.0),Vector2(1205,154))
        _seat.self_modulate.a = sit
    _gown.self_modulate.a = 1.0-sit
    _lining.self_modulate.a = 1.0-sit
    var toe := _boots[1].transform * SOLE
    var stride_x := toe.x-hip.x+7.3
    var heel := -.08
    _gown.drape(hip,heel,stride_x,wind,trail,cloth.z*14.,fall)
    _lining.transform = _attach(hip+Vector2(3,0),-(stride_x+2.)*.006,
        Vector2(.084,(-hip.y-11.-cloth.z*14.)/549.),Vector2(962,689))
    var breathe := sin(t*2.19-1.24)*rest
    var far_hand := _arm(0,chest*Vector2(9,-41-inhale*.6),
        arms.z-1.5*breathe,arms.w+3.2*breathe,cloth.y,fall)
    var close_hand := _arm(1,chest*Vector2(-14,-42-inhale*.6),
        arms.x+2.4*breathe,arms.y-3.3*breathe,cloth.x,fall)
    _place.fingers=transform*(_sleeves[0].transform*Vector2(521.,708.) if cloth.y>.51 else far_hand)
    _head.transform = _attach(head_at,head_roll,Vector2(.107,.111),FACE)
    _face.transform = _head.transform
    var b := fmod(t,9.8)
    var blink := maxf(_pulse(b,1.63,1.73,1.86),_pulse(b,5.06,5.15,5.27))
    blink = maxf(blink,maxf(_pulse(b,5.36,5.44,5.55),_pulse(b,8.6,8.69,8.82)))
    _face.pose(maxf(expression.x,blink*rest),expression.y,expression.z)
    _guard.visible = catch > .001
    _jewel.visible = _guard.visible
    if _guard.visible:
        var carried := _ward.carried()
        var socket := blade+Vector2(2.+3.*carried,1.+9.*carried)
        _guard.transform = _attach(socket,deg_to_rad(34.0-33.0*catch+_ward.twist()),
            Vector2(-.189*catch,.192*sqrt(catch)*(1.-.345*carried)),Vector2(584,264))
        _jewel.transform = _attach(socket-Vector2(2,1),0.0,Vector2(.057,.061)*catch,Vector2(932,818))
    if _vista.running:
        _vista.offering = far_hand
    _glint.pose(clip,ms,close_hand,far_hand,hip,expression.w,air.y,_tail.point())
    _ward.pose(position,hip,_guard.transform,catch)

func _feet(hip: Vector2, stride: float, tuck: float, wind: float, fall: float) -> void:
    for i in 2:
        var sign_x := 1.0 if i == 0 else -1.0
        var at := Vector2(0.0,-2.0 if i == 0 else 0.0)
        if i == 1:
            at.x = -3.5 + stride*.73
        else:
            at.x = -23-stride*.65
        at += Vector2(-10*wind,(-5.0 if i == 0 else -12.0))*tuck
        at.x += fall*16.0
        at.y -= 3.4*fall
        var angle := deg_to_rad((5.0 if i == 0 else 12.0)*tuck+fall*5.0)
        var boot := _boots[i]
        boot.visible = fall < .76
        _legs[i].visible = boot.visible
        var h := lerpf(1.0,.42,fall)
        boot.transform = _attach(at, angle, Vector2(.064,.060*h), SOLE)
        var ankle := boot.transform * ANKLE
        var thigh := hip+Vector2(-5-7.5*sign_x,6)
        # A planted heel and an independently articulated shin. For the back
        # leg, folding the knee forwards lets the heel trail behind a lunge.
        var knee_x := hip.x-12.+.12*stride if i == 0 else at.x+2.8+minf(9.,.22*stride)
        var bend := asin(clampf((knee_x-ankle.x)/(74.*h),-.58,.74))
        var shin := _shins[i]
        shin.transform = _attach(ankle,bend,Vector2(.064,.060*h),ANKLE)
        shin.visible = boot.visible
        var knee := shin.transform * Vector2(346,271)
        _legs[i].points = PackedVector2Array([thigh,thigh.lerp(knee,.6)+Vector2(1.5,0),knee])

func _arm(side: int, shoulder: Vector2, upper: float, lower: float, hand: float, fall: float) -> Vector2:
    var arm := _arms[side]
    if fall > .0:
        lower = lerpf(lower,25.0 if side == 0 else 19.0,fall)
        upper = lerpf(upper,-14.0 if side == 0 else -3.0,fall)
    var elbow := shoulder + Vector2.DOWN.rotated(deg_to_rad(upper))*(32.0-fall*4.0)
    arm.transform = _attach(shoulder,deg_to_rad(upper),Vector2(.088,.082),Vector2(315,138))
    var drape := _drapes[side]
    var band := arm.transform*Vector2(299,253)
    var breeze := sin(_clock*2.19 - 1.83-side*.31)*(1.-fall)
    var reach := smoothstep(5,60,-upper)
    var drop := minf(1.0,maxf(.38,(-band.y-3.)/88.0))
    drape.drop(band,.086,.075*drop,deg_to_rad(5.0+.22*upper+reach*16.0),.07*breeze+.61*reach,.114*breeze)
    var sleeve := _sleeves[side]
    var is_open := hand > .51
    var area := PALM if is_open else FIST
    if area != sleeve.region_rect:
        sleeve.region_rect = area
        sleeve.offset = area.position
    var start := Vector2(76,904) if is_open else Vector2(727,254)
    var tip := Vector2(483,831) if is_open else Vector2(1164,156)
    var size := Vector2(.091,.085)
    if side == 1:
        # Once the wrist turns edge-on, only the relaxed fingertips peek
        # out. Fold with the arm score, including a mid-return interruption.
        var quiet := smoothstep(1.0,2.0,hand)
        _ruffle.visible = quiet > .001
        if _ruffle.visible:
            size *= Vector2(1.0-.07*quiet,1.0-.56*quiet)
            var angle := deg_to_rad(lower-84.)
            var wrist := elbow + Vector2(-1.6,14.7).rotated(angle)
            _ruffle.transform = _attach(wrist,angle,Vector2(.081,.078),Vector2(300,315))
            _ruffle.self_modulate.a = quiet
    sleeve.transform = _attach(elbow,deg_to_rad(lower+11),size,start)
    return sleeve.transform * tip
