extends RefCounted
## Combat pose score. All contact keys are in the existing AnimationPlayer's
## milliseconds. Nothing in this sheet sends game events or changes clip length.
## Each key is (hip x, sink, spine°, gaze°), (near arm°, forearm°, far pair),
## (wing lift°, sweep, slipstream, stride), (eyelids, voice, stress, light),
## (near hand: 0 fist, 1 palm, 2 draped, open far hand, airborne feet, skirt trail°).
const REST := [Vector4(0,-1,0,-4), Vector4(17,79,45,41), Vector4(0,0,0,0), Vector4.ZERO, Vector4(2,0,0,0)]
const EASE := [Vector4(-2,-1,-2,-6), Vector4(21,66,38,54), Vector4(-8,0,0,-5), Vector4.ZERO, Vector4(2,0,0,-2)]
const READY := [Vector4(-10,13,15,8), Vector4(50,-21,-5,-52), Vector4(13,-.11,.22,5), Vector4(.24,0,.38,0), Vector4(0,0,0,7)]
const SPRING := [Vector4(-3,4,29,11), Vector4(8,-32,4,-20), Vector4(30,-.12,1,17), Vector4(0,.28,.45,.05), Vector4(0,1,1,17)]
const PALM := [Vector4(7,17,33,7), Vector4(-71,0,77,126), Vector4(22,0,1,26), Vector4(0,1,.56,1), Vector4(1,0,0,12)]
const REACH := [Vector4(11,13,25,4), Vector4(-77,1,63,94), Vector4(10,0,.42,23), Vector4(0,.6,.28,.4), Vector4(1,0,0,3)]
## Relax the leading wrist on the way back. The opposite hand clears
## the collar first, then tucks behind the waist as the feet land.
const PULL := [Vector4(4,9,16,0), Vector4(-42,37,32,-69), Vector4(-2,0,-.22,15), Vector4(.2,0,.34,0), Vector4(1,0,0,-5)]
const BACK := [Vector4(3,-1,-8,2), Vector4(11,42,22,-8), Vector4(24,0,-.55,6), Vector4(.1,0,.15,0), Vector4(1.60,0,1,-8)]
const LAND := [Vector4(-2,9,10,6), Vector4(24,73,32,47), Vector4(-9,0,-.12,2), Vector4(0,0,.12,0), Vector4(1.86,0,0,2)]
const COIL := [Vector4(-7,16,-10,9), Vector4(44,-53,-32,-67), Vector4(21,-.35,.23,5), Vector4(.22,.14,.5,0), Vector4(0,0,0,12)]
const TURN := [Vector4(-2,6,10,6), Vector4(-32,-32,-44,-27), Vector4(28,.1,1,11), Vector4(0,.58,.5,0), Vector4(0,1,1,23)]
const SWEEP := [Vector4(8,15,-13,0), Vector4(38,-37,-65,-52), Vector4(9,1,.3,21), Vector4(0,1,.65,.94), Vector4(0,1,0,-14)]
const SETTLE := [Vector4(5,10,7,8), Vector4(20,-10,-51,-32), Vector4(-11,.78,-.16,16), Vector4(.15,.4,.26,.15), Vector4(1,1,0,-11)]
const TUCK := [Vector4(-2,9,15,13), Vector4(13,-7,-4,-31), Vector4(21,-.02,.03,5), Vector4(.36,0,.3,0), Vector4(0,0,0,5)]
const COVER := [Vector4(-4,27,22,23), Vector4(-22,-83,-39,-72), Vector4(37,.01,.07,10), Vector4(.77,0,.66,.94), Vector4(0,0,0,8)]
const BRACE := [Vector4(-8,34,28,26), Vector4(-26,-84,-44,-68), Vector4(29,.09,-.11,13), Vector4(1,0,.62,.41), Vector4(0,0,0,2)]
const FOCUS := [Vector4(-4,10,10,13), Vector4(4,-53,-16,-42), Vector4(-11,-.08,0,-2), Vector4(1,0,.2,.3), Vector4(0,0,0,3)]
const BLOOM := [Vector4(1,-5,-6,-10), Vector4(51,52,-77,-48), Vector4(32,0,.1,3), Vector4(0,1,.02,1), Vector4(1,1,.35,-2)]
const LIFT := [Vector4(0,-4,-8,-14), Vector4(74,69,-94,-63), Vector4(-2,0,.28,6), Vector4(0,.82,0,.81), Vector4(1,1,1,6)]
const FLINCH := [Vector4(-2,3,-10,-12), Vector4(-36,-19,-48,-35), Vector4(-13,.01,-.55,4), Vector4(1,.92,1,0), Vector4(1,1,0,-1)]
const HURT := [Vector4(-10,4,-24,-22), Vector4(-39,24,-69,-18), Vector4(22,.1,-.95,13), Vector4(1,1,1,0), Vector4(1,1,1,-14)]
const HUNCH := [Vector4(-8,25,17,21), Vector4(5,-50,-19,-27), Vector4(-21,.07,-.42,13), Vector4(.93,.25,.86,0), Vector4(0,0,0,-6)]
const KNEEL := [Vector4(-10,49,21,30), Vector4(0,18,-12,22), Vector4(-21,.04,0,7), Vector4(1,.08,.58,0), Vector4(0,0,0,0)]
const DOWN := [Vector4(-12,76,34,37), Vector4(6,46,-15,57), Vector4(-29,0,0,6), Vector4(1,0,.5,0), Vector4(0,0,0,0)]
const CHEER := [Vector4(1,-5,-4,-15), Vector4(106,-124,-109,-63), Vector4(27,0,.08,6), Vector4(1,1,0,.77), Vector4(0,0,1,4)]
const NOD := [Vector4(-1,6,7,11), Vector4(19,49,21,36), Vector4(-6,0,0,2), Vector4(1,.31,0,.12), Vector4(1.5,0,0,2)]
const LOOSE := [Vector4(0,4,3,0), Vector4(33,37,-32,5), Vector4(7,0,0,3), Vector4(0,.38,0,.3), Vector4(1,1,0,3)]

const TRACKS := {
    "Attack": [[0,REST], [76,READY], [142,SPRING], [188,PALM], [242,REACH],
        [313,PULL], [398,BACK], [477,LAND], [540,REST]],
    "Tail": [[0,REST], [91,COIL], [144,TURN], [213,SWEEP], [268,SETTLE],
        [322,PULL], [407,BACK], [485,LAND], [530,REST]],
    "Combo": [[0,REST], [76,READY], [142,SPRING], [188,PALM], [245,REACH],
        [303,PULL], [353,COIL], [397,TURN], [460,SWEEP], [519,SETTLE],
        [575,PULL], [657,BACK], [727,LAND], [770,REST]],
    "Guard": [[0,REST], [44,TUCK], [87,COVER], [190,BRACE], [247,COVER],
        [321,TUCK], [391,EASE], [425,REST]],
    "Cast": [[0,REST], [83,FOCUS], [172,BLOOM], [230,LIFT], [293,LOOSE],
        [358,NOD], [440,REST]],
    "PowerUp": [[0,REST], [72,FOCUS], [172,CHEER], [238,LIFT], [320,BLOOM],
        [381,LOOSE], [440,REST]],
    "Hit": [[0,FLINCH], [84,HURT], [164,HUNCH], [212,TUCK], [305,REST]],
    "Dead": [[0,FLINCH], [91,HURT], [183,HUNCH], [305,KNEEL], [458,DOWN], [600,DOWN]],
    "Revive": [[0,DOWN], [99,KNEEL], [196,HUNCH], [258,FOCUS], [342,LIFT],
        [437,LAND], [550,REST]],
    "Win": [[0,REST], [90,FOCUS], [167,BLOOM], [277,CHEER], [407,LAND],
        [551,LOOSE], [754,NOD], [900,REST]],
}

# Monotone cubic Hermite splines. Blend the incoming/outgoing speeds only
# where the direction is unchanged. This preserves the *exact* impact apex.
static func slope(a: Vector4, b: Vector4) -> Vector4:
    var v := Vector4.ZERO
    for i in 4:
        if a[i] * b[i] > 0.0:
            v[i] = 2.0 * a[i] * b[i] / (a[i] + b[i])
    return v

# Small actions: the support heel remains on the floor. Keep the same
# palm silhouette across the stroke. The sleeve trails the elbow on return.
const DRAW := [Vector4(-2,1,-2,-4),Vector4(25,41,39,39),Vector4(-2,0,.025,0),Vector4(0,0,.08,.08),Vector4(1.72,0,0,1)]
const TOUCH := [Vector4(10,4,14,-1),Vector4(-69,-4,51,52),Vector4(8,0,.22,0),Vector4(0,0,.16,.88),Vector4(1,0,0,3)]
const FLOAT := [Vector4(9,4,13,-1),Vector4(-71,-2,51,53),Vector4(9,0,.19,0),Vector4(0,0,.14,.52),Vector4(1,0,0,3)]
const LOWER := [Vector4(3,1,4,-3),Vector4(-20,39,48,47),Vector4(4,0,.03,0),Vector4(0,0,.05,0),Vector4(1.52,0,0,1)]
const VEIL := [Vector4(-2,4,3,-2),Vector4(-5,10,34,39),Vector4(8,0,.02,0),Vector4(0,0,.1,.9),Vector4(1.22,0,0,1)]
const STEADY := [Vector4(-3,5,4,-1),Vector4(-9,-3,31,37),Vector4(10,0,.03,0),Vector4(0,0,.13,.32),Vector4(1.08,0,0,1)]

static func short_score(clip: String, start: Array) -> Array:
    if clip == "Guard":
        return [[0,start],[87,VEIL],[151,STEADY],[425,REST]]
    # If the previous arm is still extended, retract only to a bent elbow.
    var draw := DRAW.duplicate()
    var reach := smoothstep(15.,65.,-start[1].x)
    draw[1] = DRAW[1].lerp(Vector4(-12,17,46,48),reach)
    draw[4].x = lerpf(1.72,1.23,reach)
    draw[0] = DRAW[0].lerp(Vector4(2,2,3,-3),reach)
    return [[0,start],[76,draw],[188,TOUCH],[232,FLOAT],[377,LOWER],[540,REST]]

static func sample(action: String, ms: float, override_keys: Array = []) -> Array:
    if not TRACKS.has(action):
        return EASE if action == "Relaxed" else REST
    var keys: Array = override_keys if not override_keys.is_empty() else TRACKS[action]
    var k := 0
    while k < keys.size() - 2 and ms >= keys[k+1][0]:
        k += 1
    var a: Array = keys[maxi(k-1,0)]
    var b: Array = keys[k]
    var c: Array = keys[k+1]
    var d: Array = keys[mini(k+2,keys.size()-1)]
    var h: float = c[0]-b[0]
    var t := clampf((ms-b[0])/h,0.0,1.0)
    var smooth := t*t*(3.0-2.0*t)
    var v1 := t*(1.0-t)*(1.0-t)*h
    var v2 := t*t*(t-1.0)*h
    var out := []
    for i in 5:
        var start: Vector4 = b[1][i]
        var finish: Vector4 = c[1][i]
        var rate := (finish-start) / h
        var l := slope((start-a[1][i])/maxf(1.0,b[0]-a[0]), rate)
        var r := slope(rate,(d[1][i]-finish)/maxf(1.0,d[0]-c[0]))
        out.append(start.lerp(finish,smooth)+l*v1+r*v2)
    # The tail travels through a longer arc than the wrists. Its independent
    # wind-up and return leave every other channel on the original score.
    if action == "Tail" or (action == "Combo" and ms >= LASH_DELAY + LASH[0].x):
        var air: Vector4 = out[2]
        air.y = _lash(ms - (LASH_DELAY if action == "Combo" else 0.0))
        out[2] = air
    return out

const LASH_DELAY := 460.0 - 213.0
const LASH: Array[Vector2] = [Vector2(26,0),Vector2(66,-0.165),Vector2(101,0.268),Vector2(138,0.434),
    Vector2(181,0.70),Vector2(202,0.90),Vector2(213,1),Vector2(249,0.91),
    Vector2(280,0.72),Vector2(335,0.25),Vector2(370,0)]

static func _lash(ms: float) -> float:
    var keys := LASH
    if ms <= keys[0].x or ms >= keys[-1].x:
        return 0.0
    var i := 0
    while ms > keys[i+1].x:
        i += 1
    var a: Vector2 = keys[maxi(0,i-1)]
    var b: Vector2 = keys[i]
    var c: Vector2 = keys[i+1]
    var d: Vector2 = keys[mini(i+2,keys.size()-1)]
    var h := c.x-b.x
    var t := clampf((ms-b.x)/h,0.0,1.0)
    var rate := (c.y-b.y)/h
    var prev := (b.y-a.y)/maxf(1.0,b.x-a.x)
    var next := (d.y-c.y)/maxf(1.0,d.x-c.x)
    var l := 2.0*prev*rate/(prev+rate) if prev*rate>0.0 else 0.0
    var r := 2.0*next*rate/(next+rate) if next*rate>0.0 else 0.0
    return lerpf(b.y,c.y,t*t*(3.0-2.0*t)) + h*t*(1.0-t)*((1.0-t)*l-t*r)
