extends "res://Liubai/scenes/pen.gd"
## A wing is part of the posture, not another command in the combat queue.
## The observer supplies block presence; only actual damage results can
## start an impact. Each Puppet owns its own stance and up to four wakes.
const DEFLECT := 1
const EXHAUST := 2
const PIERCE := 3
const WATCH := [Vector4(-2,3,-3,-6),Vector4(-7,-32,27,36),
    Vector4(11,-.055,.01,2),Vector4(.035,0,.12,0),Vector4(0,0,0,3)]
const CATCH := [Vector4(-9,22,16,12),Vector4(-25,-81,-37,-64),
    Vector4(33,.065,-.31,10),Vector4(.66,0,.69,.35),Vector4(0,0,0,-6)]
const SHOCK := [Vector4(-15,5,-17,-16),Vector4(-35,18,-47,-32),
    Vector4(31,.14,-.74,15),Vector4(1,.96,.9,0),Vector4(1,1,0,-11)]
const SHRUG := [Vector4(2,1,3,-8),Vector4(-11,-24,32,45),
    Vector4(24,-.096,.27,1),Vector4(.05,0,.19,0),Vector4(1,0,0,9)]
const SHIFT := [Vector4(-5,10,8,5),Vector4(-13,-70,15,-20),
    Vector4(24,-.13,.23,8),Vector4(.12,0,.39,0),Vector4(0,0,0,12)]
var held := false
var amount := 0.
var impact := 0
var elapsed := 1.
var counter := false
var counter_time := 1.
var _frame := 0
var _guard := .0
var _bump := .0
var _release := .0
var _clip := ""
var _ms := .0
var _card := ""
var _apex := Vector2(79,-163)
var _hip := Vector2.ZERO
var _wing := Transform2D.IDENTITY
var _rim := 0.
var _previous := false
var _seam := 1.
var _joint := Vector2.ZERO
var _from_joint := Vector2.ZERO
var _wakes: Array[Dictionary] = []
var _riposte_start := Vector2.ZERO

func _init() -> void:
    name = "FoldedPearl"
    z_index = 3

func set_guard(value: bool) -> void:
    held = value

func strike(kind: int) -> void:
    if kind < DEFLECT or kind > PIERCE:
        return
    impact = kind
    elapsed = .0
    # Freeze each contact at the wing, in the space of the stationary
    # Visuals parent. A subsequent lunge must not drag the sparks with it.
    if _wakes.size() >= 4:
        _wakes.pop_front()
    _frame = (_frame + 1) % 11
    _wakes.append({"p":_apex,"t":.0,"kind":kind,"seed":float(_frame)})

func _clear() -> void:
    held = false
    amount = 0.
    impact = 0
    elapsed = 1.
    counter = false
    counter_time = 1.
    _card = ""
    _wakes.clear()

func start(clip: String, card: String, folded: float, quiet := false) -> void:
    _from_joint = _joint
    _seam = .0
    _card = card
    if clip in ["Dead","Revive","Win"]:
        _clear()
    elif clip in ["Attack","Tail","Combo","Cast","Guard","PowerUp"]:
        # A fresh action owns the body immediately. The impact is local to
        # this node and continues its own arc rather than holding the player.
        if not quiet and clip == "Attack" and (folded > .54 or (impact in [DEFLECT,EXHAUST] and elapsed < .24)):
            counter = true
            counter_time = 0.
            _riposte_start = _apex
        else:
            counter = false
        elapsed = 1.
        impact = 0
    elif clip == "Hit":
        counter = false

func step(clip: String, ms: float, dt: float) -> void:
    _clip = clip
    _ms = ms
    if clip in ["Dead","Revive","Win"]:
        _clear()
    var turn := maxf(0.,dt)
    for i in range(_wakes.size()-1,-1,-1):
        _wakes[i].t += turn
        if _wakes[i].t > .43:
            _wakes.remove_at(i)
    elapsed = minf(1.,elapsed+turn)
    if elapsed >= .42:
        impact = 0
    if counter:
        counter_time = maxf(ms*.001,counter_time+turn)
        if counter_time > .34 or clip != "Attack":
            counter = false
    amount = move_toward(amount,1. if held else 0.,turn/(.165 if held else .213))
    var stance := smoothstep(0.,1.,amount)
    var idle := clip == "Idle" or clip == "Relaxed"
    # Only catch an engine flinch if the blow really dealt no HP damage.
    var stopped := clip == "Hit" and impact in [DEFLECT,EXHAUST] and elapsed < .31
    var at_rest := 1. if idle or stopped else .0
    match clip:
        # The rig already blends the incoming held wrists relative to REST.
        "Guard": at_rest = smoothstep(242.,397.,ms)
        "Attack": at_rest = smoothstep(419.,539.,ms)
        "Tail": at_rest = smoothstep(420.,530.,ms)
        "Combo": at_rest = smoothstep(639.,770.,ms)
        "PowerUp","Cast": at_rest = smoothstep(318.,440.,ms)
        "Hit":
            if not stopped:
                at_rest = smoothstep(214.,305.,ms)
    _guard = stance*at_rest
    _bump = .0
    _release = .0
    if impact != 0 and clip in ["Guard","Idle","Relaxed","Hit"]:
        _bump = _beat(elapsed,.0,.062,.225)
        _release = _beat(elapsed,.121,.232,.381)
        if impact == PIERCE:
            _guard *= 1.-smoothstep(.025,.134,elapsed)
        elif impact == EXHAUST:
            _guard = maxf(_guard,1.-smoothstep(.062,.258,elapsed))
        elif impact == DEFLECT and held:
            _guard = maxf(_guard,_bump)

    # Both the projection and inclination carry through interruptions.
    # At a zero-time seek we keep the previously drawn contours exactly.
    _seam = minf(1.,_seam+turn/.062)
    var target := Vector2(_carry_target(),_twist_target())
    _joint = _from_joint.lerp(target,smoothstep(0.,1.,_seam))

static func _pose(a: Array,b: Array,u: float) -> Array:
    if u <= .0001:
        return a
    if u >= .9999:
        return b
    var result := []
    for i in 5:
        var v: Vector4 = a[i]
        result.append(v.lerp(b[i],u))
    return result

func apply_pose(row: Array) -> Array:
    var frame := _pose(row,WATCH,_guard)
    if impact == PIERCE and _clip != "Hit":
        frame = _pose(frame,SHOCK,_bump)
        frame = _pose(frame,SHIFT,.7*_release)
    elif impact in [DEFLECT,EXHAUST]:
        frame = _pose(frame,CATCH,_bump)
        frame = _pose(frame,SHRUG,_release*(.48 if impact == DEFLECT else .79))
    if counter:
        # The leading elbow unlocks under the front wing. At 142 ms the
        # hand rejoins the normal approach, keeping the 188 ms palm contact.
        frame = _pose(frame,SHIFT,_beat(_ms,.0,52.,142.))
    elif _clip == "Cast" and _card in ["C17","U26"]:
        var breath := _beat(_ms,4.,84.,167.)
        var sail := _beat(_ms,171.,235.,354.)
        frame = frame.duplicate()
        if _card == "C17":
            frame[0] += Vector4(-2,3,4,5)*breath + Vector4(2,1,-7,-7)*sail
            frame[1] += Vector4(-27,-8,8,12)*breath + Vector4(-31,-8,-1,29)*sail
            frame[2] += Vector4(-10,0,.17,0)*breath + Vector4(18,0,.18,0)*sail
        else:
            frame[0] += Vector4(-3,2,-9,3)*breath+Vector4(-1,2,5,4)*sail
            frame[1] += Vector4(26,14,-12,16)*breath + Vector4(-72,-65,25,-9)*sail
            frame[2] += Vector4(19,-.11,-.18,0)*breath+Vector4(-10,.22,.33,0)*sail
    return frame

func folding(base: float) -> float:
    var front := maxf(base,_guard*.87)
    if _clip == "Guard":
        # Retain the forward projection after a gain. Taking the body's
        # crouch as the only hinge would fold twice while standing up.
        front = maxf(front,.87*smoothstep(0.,1.,amount))
    if _clip == "Cast" and _card == "C17":
        front = maxf(front,.87*amount*(1.-smoothstep(23.,137.,_ms)))
    if impact in [DEFLECT,EXHAUST]:
        front = maxf(front,_bump)
    elif impact == PIERCE and _clip in ["Hit","Idle","Relaxed","Guard"]:
        front = lerpf(maxf(front,.96),base,smoothstep(.018,.139,elapsed))
    if counter:
        front = maxf(front,.86*(1.-smoothstep(28.,121.,_ms)))
    return clampf(front,0.,1.)

func carried() -> float:
    return _joint.x

func twist() -> float:
    return _joint.y

func _carry_target() -> float:
    var x := 1.-smoothstep(.0,85.,_ms) if counter else .0
    if _clip=="Cast" and _card=="C17":
        x = amount*(1.-smoothstep(34.,139.,_ms))
    return maxf(_guard,x)*(1.-_bump)

func _twist_target() -> float:
    return 11.*_guard - 17.*_bump - 7.*_release + (16.*_beat(_ms,0.,59.,127.) if counter else .0)

func pose(root: Vector2, hip: Vector2, shield: Transform2D, facing: float) -> void:
    position = -root
    _hip = root+hip
    _wing = shield
    _wing.origin += root
    _rim = facing*_guard
    if facing > .54:
        _apex = _wing*Vector2(176,322)
    elif _clip in ["Idle","Guard","Relaxed"]:
        _apex = _hip+Vector2(65,-29)
    var active := _rim > .02 or not _wakes.is_empty() or counter
    if active or _previous:
        queue_redraw()
    _previous = active

func _draw() -> void:
    _begin()
    if _rim > .02:
        # Light grazes the real outer spar. No secondary shield icon.
        var a := _wing*Vector2(535,67)
        var b := _wing*Vector2(325,166)
        var c := _wing*Vector2(72,290)
        var d := _wing*Vector2(24,596)
        _silk(a,b,c,d,1.55+1.92*_bump,SILVER,_rim*(.66+.32*_bump))
        _spark(a,4.+_bump*5.,ICE,.84*_rim,.46)
    if counter:
        var a := _riposte_start
        var fade := _beat(counter_time,.005,.105,.274)
        var head := smoothstep(.018,.158,counter_time)
        var tail := smoothstep(.088,.269,counter_time)
        _silk(a+Vector2(2,34),a+Vector2(38,-12),a+Vector2(-52,-83),a+Vector2(-95,-59),3.4,SILVER,fade,head,tail)
        _silk(a+Vector2(10,35),a+Vector2(45,-6),a+Vector2(-41,-72),a+Vector2(-74,-58),1.1,HONEY,fade,head,tail)
    for wake in _wakes:
        _shock(wake.p,wake.t,wake.kind,wake.seed)
    _commit()

func _shock(p: Vector2, t: float, kind: int, seed: float) -> void:
    var cracked := kind == PIERCE
    var last := kind == EXHAUST
    var k := _beat(t,.0,.037,.179)
    var f := clampf(t/.39,.0,1.)
    var u := 1.-pow(1.-f,2.3)
    var color := HONEY if cracked else ICE
    var at := p+Vector2(4.,6.*sin(seed*2.7))
    var gap := (1.-smoothstep(.073,.39,t)) * smoothstep(.0,.022,t)
    var r := 1.+u*69.
    _spark(at,k*(28. if cracked else 22.),color,k,.32+seed*.3)
    # The first thin reflection races upwards along the membrane. On a
    # matched block the second one falls away softly with the last scale.
    if not cracked:
        _curve(at,Vector2(.43*r,r),-.24,-1.5,1.39,2.32,color,gap,u+.24,smoothstep(.091,.33,t))
        _silk(at+Vector2(-8,28),at+Vector2(-7,4),at+Vector2(8,-33),at+Vector2(42,-55),1.7,SILVER,gap,u,smoothstep(.04,.26,t))
    for i in (8 if cracked else 4):
        var a := (-1.58+float(i)*.5 if cracked else -.81+.55*float(i)) + .22*sin(seed+i)
        var speed := (30.+fmod(float(i)*25.+seed*7.,45.))*(1.22 if cracked else .76)
        var line := Vector2.from_angle(a)*speed
        var pos := at + line*u + Vector2(0,(59. if cracked or last else 17.)*f*f)
        var spin := a+f*(5.+i*.41)
        if cracked or last:
            _scale(pos,spin,8.4*(1.-.65*f),gap,HONEY if i%3 == 1 else SILVER)
        else:
            _spark(pos,5.4*gap,color,gap,spin)
        if i%2 == 0:
            _silk(at,at+line*.19,pos-line*.19,pos,1.5,color,k,1.,smoothstep(.0,.17,t),8)
