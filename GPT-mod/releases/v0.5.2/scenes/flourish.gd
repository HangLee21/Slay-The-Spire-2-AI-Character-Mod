extends "res://Liubai/scenes/verses.gd"
## Local silk, folded paper and reflected light. All motion is a function of
## the supplied pose, including during hit stop, seeking and action changes.
var _action := ""
var _ms := 0.0
var _near := Vector2.ZERO
var _far := Vector2.ZERO
var _hip := Vector2.ZERO
var _tip := Vector2.ZERO
var _light := 0.0
var _sweep := 0.0

func _init() -> void:
    z_index = 2

func pose(clip: String, ms: float, close_hand: Vector2, far_hand: Vector2,
        hip: Vector2, light: float, sweep: float, tip: Vector2) -> void:
    match clip:
        "Attack", "Guard", "Cast", "PowerUp", "Tail", "Combo", "Revive", "Win":
            _action = clip
        _:
            if _action.is_empty():
                return
            _action = ""
    _ms = ms
    _near = close_hand
    _far = far_hand
    _hip = hip
    _light = clampf(light, 0.0, 1.0)
    _sweep = sweep
    _tip = tip
    queue_redraw()

func _draw() -> void:
    _begin()
    match _action:
        "Attack":
            if _code == "B01":
                var u := _beat(_ms,126.,188.,290.)
                if u > .001:
                    var p := _near + Vector2(3,-7)
                    var d := smoothstep(128.,199.,_ms)
                    _silk(p+Vector2(-12,13),p+Vector2(9,9),p+Vector2(34,-8),p+Vector2(45,-31),2.6,HONEY,u,d,smoothstep(190.,290.,_ms))
            else:
                _claw(_ms)
        "Guard":
            if _code == "B02":
                var u := _beat(_ms,12.,87.,272.)
                if u > .001:
                    var p := _hip+Vector2(48,-35)
                    _silk(p+Vector2(1,-58),p+Vector2(58,-41),p+Vector2(51,28),p+Vector2(22,58),2.1,ICE,u,smoothstep(10.,113.,_ms))
            else:
                _mantle(_ms)
        "Tail": _wake(_ms)
        "Combo":
            _claw(_ms)
            _wake(_ms - 247.0)
        "Cast":
            if not _special_cast(_ms,_far,_hip):
                _skiff(_ms)
        "PowerUp": _bloom(_ms)
        "Revive": _bloom(_ms - 170.0, 0.72)
        "Win": _skiff(_ms * 0.65, 0.77)
    _accent(_action,_ms,_near,_hip)
    _commit()

# B01. A gathering thread follows the cuff; the three nails break through
# at slightly different times but share the palm contact at 188 ms.
func _claw(t: float) -> void:
    if t < 78.0 or t > 325.0:
        return
    var hold := _beat(t, 78, 143, 190)
    var p := _near
    _silk(p+Vector2(-33, -8), p+Vector2(-29, 19), p+Vector2(7, 21),
        p+Vector2(13, -10), 1.45, HONEY, hold, smoothstep(78, 145, t))
    var push := smoothstep(183, 315, t)
    p.x = maxf(_hip.x + 49.0, p.x) + 16.0 * push
    p.y -= 11.0 * push
    for i in 3:
        var q := t - i * 4.5
        var show := _beat(q, 128, 183, 287)
        var start := p + Vector2(-6.0 - i*2.0, -6.0 + 10.0*i)
        var end := p + Vector2(58.0 + i*4.0, -56.0 + 21.0*i)
        if i == 1:
            end += Vector2(24, -5)
        var b := start + Vector2(26, -8 + i*3)
        var c := end + Vector2(-22.0, 23.0-i*4)
        var head := smoothstep(128, 176, q)
        var lose := smoothstep(181, 291, q)
        _silk(start,b,c,end,2.85 if i==1 else 2.25,HONEY if i != 2 else SILVER,
            show,head,lose,13,true)
        var nick := Vector2(4.0, 3.9)
        _silk(start+nick,b+nick,c+nick,end+nick,0.83,SILVER,show*0.86,
            head*0.68,maxf(0.12,lose),8,true)
    var hit := _beat(t, 158, 188, 243)
    _spark(p + Vector2(24, -9), 12.0 * hit, HONEY, hit, -0.51)
    for j in 5:
        var u := clampf((t - 166.0 - j*4.5) / 107.0, 0.0, 1.0)
        var v := Vector2.from_angle(-1.02 + j * 0.39)
        var chip := p + Vector2(38, -2) + v * (13.0 + u * (53.0 - (j%3) * 9.0))
        _scale(chip, v.angle() + u, 2.2 + (j%3) * 1.1, sin(u*PI) * 0.88)

# B02. The barrier opens like the dragon's wing. Each concave panel is
# stitched between a curved leading rib and a scalloped trailing edge.
func _mantle(t: float) -> void:
    if t < 14.0 or t > 350.0:
        return
    var unfurl := smoothstep(14, 87, t)
    var fade := 1.0 - smoothstep(245, 344, t)
    var brace := _beat(t, 142, 243, 315)
    var alpha := unfurl * fade * (0.56 + 0.38 * _light + 0.06 * brace)
    var anchor := _hip + Vector2(66.0 + 3.0 * brace, -33)
    var spread := Vector2(0.35 + 0.65*unfurl, 0.16 + 0.84*unfurl) * (0.81 + 0.19*fade)
    var a := anchor + Vector2(-2, -85) * spread
    var b := anchor + Vector2(88, -58) * spread
    var c := anchor + Vector2(96, 43) * spread
    var d := anchor + Vector2(47, 96) * spread
    var hinge := a.bezier_interpolate(b,c,d,0.245)
    var wrist := _far if _far.x > _near.x else _near
    wrist.x = maxf(_hip.x+43, wrist.x)
    _silk(wrist, wrist+Vector2(26,5), hinge+Vector2(-20,19), hinge,
        1.55, HONEY, _beat(t, 18, 71, 143), smoothstep(17,76,t))
    var ends := [anchor + Vector2(-7, 0)*spread, anchor + Vector2(-2, 42)*spread,
        anchor + Vector2(14, 77)*spread, d]
    for i in 3:
        var x: Vector2 = ends[i]
        var y: Vector2 = ends[i+1]
        var mid := x.lerp(y, 0.5) + Vector2(16, -14)*spread
        var strength := (0.28 if i%2 == 0 else 0.22) * alpha
        var k := _xy.size()
        _vertex(hinge, Color(PEARL,strength * 1.27))
        for j in 9:
            var u := j / 8.0
            _vertex(x.bezier_interpolate(mid,mid,y,u),Color(SILVER,strength*(0.32 + 0.4*u)))
            if j > 0:
                _tri(k,k+j,k+j+1)
        _silk(x, mid, mid, y, 0.83, SILVER, alpha * 0.88, 1.0, 0.0, 9)
        _silk(hinge, hinge+Vector2(-2,37)*spread, x+Vector2(28,-19)*spread, x,
            1.13, SILVER, alpha * 0.89, 1.0, 0.0, 12)
    var crest := a.bezier_interpolate(b, c, d, 0.47)
    var rim := _xy.size()
    _vertex(hinge, Color(PEARL,0.26*alpha))
    for j in 14:
        var u := j/13.0
        _vertex(a.bezier_interpolate(b,c,d,0.245+u*0.755),Color(ICE,(0.12+0.18*sin(u*PI))*alpha))
        if j > 0:
            _tri(rim,rim+j,rim+j+1)
    _silk(hinge, b+Vector2(-10,27)*spread, c+Vector2(-15,0)*spread, d, 1.36, SILVER, alpha)
    _silk(a,b,c,d,3.25,HONEY,alpha,1.0,0.0,28)
    var echo := _beat(t,51,87,142) + 0.61 * brace
    var offset := Vector2(9.0 + 8.0 * (1.0 - echo), 0)
    _silk(a+offset,b+offset,c+offset,d+offset,1.0,SILVER,echo,0.78,0.11)
    _spark(crest, 8.5 + 11.5*echo, ICE, alpha, -0.18)
    _scale(hinge, -0.32, 6.2, alpha)
    _spark(hinge, 6.1, HONEY, alpha)

# C02. Keep the wake near the floor. After contact it slips free of the
# recoiling tip and trails off in the original direction of the strike.
func _wake(t: float) -> void:
    if t < 65.0 or t > 330.0:
        return
    var coil := _beat(t, 65, 99, 151)
    _spark(_tip, 7.0, PEARL, coil * 0.86, -0.78)
    var hit := _beat(t, 168, 213, 274)
    var early := smoothstep(0.14, 0.75, _sweep)
    var lag := smoothstep(215, 286, t)
    var opacity := maxf(early, lag) * (1.0 - smoothstep(221, 330, t))
    if opacity < 0.008:
        return
    var p := _tip.lerp(Vector2(_hip.x+148, -33), lag)
    var end := p + Vector2(23.0 + 14.0 * lag, -26.0 - 16.0 * lag)
    var start := Vector2(minf(_hip.x - 50, end.x - 90), -63.0)
    var a := start + Vector2(42, 39)
    var b := Vector2(end.x - 8, minf(11, p.y + 49))
    var lose := smoothstep(230, 329, t)
    _silk(start, a, b, end, 4.1, SILVER, opacity, 1.0, lose, 25)
    _silk(start + Vector2(0,-6), a+Vector2(-1, 8), b+Vector2(7, 9), end+Vector2(6, 5),
        1.41, HONEY, opacity, 0.97, maxf(0.13,lose), 21)
    _silk(start+Vector2(10,-13), a+Vector2(31,-6), b+Vector2(-16,-7), end+Vector2(-4,-6),
        1.15, HONEY, opacity*0.67, 0.95, maxf(0.08,lose))
    _spark(p+Vector2(3, 0), 16.0*hit, HONEY, hit, -0.47)
    for i in 4:
        var u := clampf((t - 180.0 - 8.0*i) * 0.0088, 0.0, 1.0)
        var mote := p + Vector2(-56.0+19*i, 8) + Vector2(44, -20.0-10*(i%3))*u
        _scale(mote, -0.36 - 1.8*u, 3.0 + i%2, opacity * sin(PI*u))

# A tiny folded sail catches the thread between her palms. The folds grow
# from a pinched diamond before the boat glides away on its own current.
func _skiff(t: float, gain := 1.0) -> void:
    if t < 28.0 or t > 405.0:
        return
    var cast := smoothstep(83, 172, t)
    var sail := smoothstep(172, 399, t)
    var vanish := 1.0 - smoothstep(289, 400, t)
    var opacity := gain * vanish
    var course := _hip + Vector2(88.0 + sail * 67.0, -61.0 - sail * 28.0)
    var p := _far.lerp(course, smoothstep(161, 242, t))
    p.x = maxf(p.x + 13.0, _hip.x + 48.0 + 30.0 * cast)
    p.y -= 11.0 + 10.0*cast + 7.0*sin(PI*sail)
    var a := _near + Vector2(-8, 3)
    var b := a + Vector2(53, 56)
    var c := p + Vector2(-80, 34)
    if _action == "Win":
        b = Vector2(a.x-11, _hip.y+57)
        c = Vector2(p.x-12, _hip.y+38)
    var d := p + Vector2(3, 8)
    var loop := smoothstep(34, 140, t) * opacity
    _silk(a,b,c,d,1.72,HONEY,loop,1.0,smoothstep(201,358,t),22)
    _silk(a,b+Vector2(0,-26),c+Vector2(-28,18),d,0.92,SILVER,loop*0.81,
        0.93, smoothstep(171,354,t),18)
    var cue := _beat(t, 35, 107, 191)
    _spark(p, 12.0, HONEY, cue * gain, -0.44)
    if cast < 0.01:
        return
    var rise := _beat(t, 153, 184, 288)
    var size := Vector2(0.45+0.55*cast, 0.35+0.65*cast) * (1.0 + 0.08*rise)
    var basis := Transform2D(-0.19 + 0.23 * sin(5.3 * sail + 0.16), p)
    var bow := basis * (Vector2(26, -1)*size)
    var aft := basis * (Vector2(-26,-1)*size)
    var keel := basis * (Vector2(0,13)*size)
    var l := basis * (Vector2(-13,11)*size)
    var r := basis * (Vector2(13,11)*size)
    var lip := basis * (Vector2(0,5)*size)
    var mast := basis * (Vector2(0.8+2.6 * sin(7.8*sail),-20.0*cast)*size)
    var foot := basis * (Vector2(0,3)*size)
    var port := basis * (Vector2(-11,1)*size)
    var starboard := basis * (Vector2(11,1)*size)
    var pearl := Color(PEARL,opacity*cast)
    var silver := Color(SILVER,opacity*cast)
    var honey := Color(HONEY,opacity*cast)
    var fold := Color(GOLD,opacity*cast)
    var deep := Color(0.77,0.5,0.38,opacity*cast)
    _facet(aft, lip, bow, honey, deep, pearl)
    _facet(mast, port, foot, honey, pearl, pearl)
    _facet(mast, foot, starboard, pearl, fold, honey)
    _silk(foot,foot.lerp(mast,0.25),mast.lerp(foot,0.16),mast,0.86,GOLD,opacity*cast,1,0,6)
    _facet(l, r, lip, honey, deep, fold)
    _facet(l, r, keel, honey, deep, silver)
    _facet(aft, l, lip, pearl, fold, honey)
    _facet(bow, lip, r, pearl, honey, Color(0.83,0.6,0.47,opacity*cast))
    _silk(aft, aft.lerp(lip,0.36), lip.lerp(aft,0.42), lip,1.4,HONEY,opacity*cast,1,0,6)
    _silk(bow, bow.lerp(lip,0.36), lip.lerp(bow,0.42), lip,1.4,HONEY,opacity*cast,1,0,6)
    _silk(p+Vector2(-39,12), l+Vector2(-14,16), r+Vector2(9,2),
        p+Vector2(33,4),1.45,ICE,loop*cast*0.92)
    _silk(p+Vector2(-51,15), p+Vector2(-30,31), p+Vector2(5,18),
        p+Vector2(14,18),0.84,SILVER,loop*cast*0.66)
    _spark(mast, 5.0+4.8*rise, HONEY, opacity*cast, 0.13)
    for i in 3:
        var drop := clampf((t-163.0-22*i) / 142.0, 0.0, 1.0)
        var q := p+Vector2(-19.0-35.0*drop-i*5, 4.0+i*5.5+24.0*drop)
        _scale(q, -0.6+drop*2.3, 2.8+i*0.5, sin(PI*drop)*opacity, ICE if i == 2 else HONEY)

# A half-loop returns through the centre under the next loop. A thin
# shadow along the lower selvedge keeps the weave readable on white cloth.
func _loop(p: Vector2, u: Vector2, opacity: float, head: float) -> void:
    if head < 0.025 or opacity < 0.005:
        return
    var v := u.orthogonal()
    var a := p+u*10-v*9
    var b := p+u*28-v*11
    var c := p+u*28+v*12
    var d := p+u*11+v*10
    var shadow := Color(SHADE, 0.83 * opacity)
    var bright := Color(PEARL,opacity)
    var side := Color(HONEY,opacity)
    var k := _strip(18)
    for j in 19:
        var t := head * j / 18.0
        var pos: Vector2
        var tang: Vector2
        if t < 0.68:
            pos = a.bezier_interpolate(b,c,d,t/0.68)
            tang = a.bezier_derivative(b,c,d,t/0.68)
        else:
            var f := (t-0.68)/0.32
            var e := p + v*9
            var g := p - u*5 + v*5
            var h := p - u*6 - v*4
            pos = d.bezier_interpolate(e,g,h,f)
            tang = d.bezier_derivative(e,g,h,f)
        var edge := tang.orthogonal().normalized() * u.length() * 3.12
        var m := minf(1.0, minf(j,18-j)*0.65)
        edge *= 0.64 + 0.36*m
        _xy[k] = pos-edge*1.47
        _xy[k+1] = pos-edge
        _xy[k+2] = pos-edge*0.62
        _xy[k+3] = pos+edge*0.26
        _xy[k+4] = pos+edge
        _xy[k+5] = pos+edge*1.35
        _ink[k] = CLEAR
        _ink[k+1] = shadow
        _ink[k+2] = side
        _ink[k+3] = bright
        _ink[k+4] = Color(SILVER, opacity*0.96)
        _ink[k+5] = CLEAR
        k += 6

# Six cords close in the order the knot is tied, then settle at the waist.
func _bloom(t: float, gain := 1.0) -> void:
    if t < 29.0 or t > 392.0:
        return
    var wind := smoothstep(33, 154, t)
    var crown := smoothstep(68, 172, t)
    var drift := smoothstep(197, 382, t)
    var release := 1.0 - smoothstep(283, 388, t)
    var pulse := _beat(t, 134, 172, 246)
    var opacity := gain * wind * release
    var p := _hip+Vector2(6.0, 3.0 - 16.0*crown + 15.0*drift)
    var radius := (0.46 + 0.54*crown) * (1.0 + 0.14*pulse - 0.27*drift)
    var angle := -1.36 + 1.15*crown + 0.32*drift
    for side in [-1.0, 1.0]:
        var hand: Vector2 = _near if side < 0.0 else _far
        var hi := hand.lerp(_hip+Vector2(71*side, -62.0-21.0*drift), crown*0.76)
        var a := p+Vector2(4*side, 2)
        var b := p+Vector2(45*side, 46)
        var c := hi+Vector2(33*side, 26)
        _silk(a,b,c,hi,1.62,HONEY,opacity,0.42+0.58*wind,drift*0.84,17)
        var clear_face := smoothstep(12.0, 29.0, (hi.x - _hip.x)*side)
        _spark(hi, 7.6, SILVER, opacity * clear_face * 0.9, -0.18)
        for i in 3:
            var u := clampf((t-107.0-i*39.0)/168.0, 0.0, 1.0)
            var q := _hip + Vector2((59.0+8.0*sin(u*PI+i)+i*6.0)*side, 49.0-119.0*u)
            _scale(q, 1.38-0.44*u, 4.7-i*0.7, sin(u*PI)*opacity)
    var bridges := PackedInt32Array()
    for i in 6:
        var u := Vector2.from_angle(angle + i * PI / 3.0) * radius
        var petal := smoothstep(51.0 + 6.0*i, 124.0 + 7.0*i, t)
        var start := _tris.size()
        _loop(p,u,opacity*0.96,petal)
        if petal > 0.5 and _tris.size() > start:
            var front := ceili(8.0 / petal)
            var back := mini(18, roundi(16.0 / petal))
            bridges.append_array(_tris.slice(start + front*30, start + back*30))
        _scale(p+u*33, u.angle(), 3.5*radius, opacity * pulse)
    _tris.append_array(bridges)
    _scale(p, angle + 0.32, 4.3 * radius, opacity, ICE)
    _spark(p, 3.0 + 6.0 * pulse, HONEY, opacity, angle)
    _scale(p + Vector2(0, 32.0) * radius, 1.54, 5.2 * radius, opacity)
    _scale(p + Vector2(0, 42.0) * radius, 1.64, 2.3 * radius, opacity * 0.8)
