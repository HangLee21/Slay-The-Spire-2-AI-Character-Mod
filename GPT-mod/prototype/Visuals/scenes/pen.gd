extends Node2D
## All effects use the same tapered silk strokes. Each node submits one
## triangle batch with a common vocabulary of light, paper and scales.
const PEARL := Color("fffefa")
const SILVER := Color("e1eef4")
const HONEY := Color("ffda89")
const GOLD := Color("edaa54")
const ICE := Color("a8eee8")
const SHADE := Color("72849b")
const CLEAR := Color(1, 1, 1, 0)

var _xy := PackedVector2Array()
var _ink := PackedColorArray()
var _tris := PackedInt32Array()
static var _joins := PackedInt32Array()

static func _beat(t: float, start: float, peak: float, end: float) -> float:
    return smoothstep(start, peak, t) * (1.0 - smoothstep(peak, end, t))

func _begin() -> void:
    _xy.clear()
    _ink.clear()
    _tris.clear()

func _commit() -> void:
    if not _tris.is_empty():
        RenderingServer.canvas_item_add_triangle_array(get_canvas_item(), _tris, _xy, _ink)

func _vertex(p: Vector2, ink: Color) -> void:
    _xy.append(p)
    _ink.append(ink)

func _tri(a: int, b: int, c: int) -> void:
    _tris.append(a)
    _tris.append(b)
    _tris.append(c)

# The topology of every six-rail stroke is identical. Cache it across
# characters instead of rebuilding the same triangle indices every frame.
func _strip(steps: int) -> int:
    while _xy.size() % 6 != 0:
        _vertex(_xy[-1], CLEAR)
    var start := _xy.size()
    var first := 5 * start
    var last := first + 30 * steps
    while _joins.size() < last:
        var row := floori(_joins.size() * 0.2)
        for k in range(row, row+5):
            _joins.append_array(PackedInt32Array([k,k+1,k+6,k+6,k+1,k+7]))
    _tris.append_array(_joins.slice(first,last))
    _xy.resize(start + (steps+1)*6)
    _ink.resize(_xy.size())
    return start

func _facet(a: Vector2, b: Vector2, c: Vector2, ca: Color, cb: Color, cc: Color) -> void:
    var k := _xy.size()
    _vertex(a, ca)
    _vertex(b, cb)
    _vertex(c, cc)
    _tri(k, k+1, k+2)

# A travelling brush cut from a cubic. The six rails graduate from a warm
# feather edge into the white silk core, then fall away into a cool glint.
func _silk(a: Vector2, b: Vector2, c: Vector2, d: Vector2, width: float,
        color: Color, opacity: float, head := 1.0, tail := 0.0, steps := 15, cut := false) -> void:
    if opacity < 0.006 or head - tail < 0.006:
        return
    var k := _strip(steps)
    var edge := Color(color, 0.0)
    var hot := Color(PEARL, opacity)
    var rim := Color(color, opacity * 0.88)
    var glow := Color(color, opacity * 0.22)
    var sheer := Color(SILVER, opacity * 0.35)
    for i in steps + 1:
        var u := float(i) / steps
        var t := lerpf(tail, head, u)
        var p := a.bezier_interpolate(b, c, d, t)
        var n := a.bezier_derivative(b, c, d, t).orthogonal().normalized()
        var weight := sqrt(maxf(0.0, sin(PI * u))) * (0.72 + u * 0.48)
        if cut:
            weight = minf(u*4.8, 1.0) * (1.0-u) * 1.33
        var r := n * (weight * width)
        var mist := r * 1.43 + n*0.74 if cut else r * 2.1 + n * (weight * 1.4)
        _xy[k] = p-mist
        _xy[k+1] = p-r
        _xy[k+2] = p-r*0.77
        _xy[k+3] = p+r*0.12
        _xy[k+4] = p+r*0.82
        _xy[k+5] = p+mist
        _ink[k] = edge
        _ink[k+1] = glow
        _ink[k+2] = rim
        _ink[k+3] = hot
        _ink[k+4] = sheer
        _ink[k+5] = CLEAR
        k += 6

func _spark(p: Vector2, size: float, color: Color, opacity: float, angle := 0.0) -> void:
    if opacity < 0.01 or size < 0.1:
        return
    var along := Vector2.from_angle(angle)
    var up := along.orthogonal()
    var bright := Color(PEARL, opacity)
    var dark := Color(color, 0.0)
    var k := _xy.size()
    _vertex(p, Color(color, opacity * 0.74))
    for i in 12:
        var r := Vector2.from_angle(PI * i / 6.0) * size
        _vertex(p + r*0.47, Color(color, opacity * 0.22))
        _vertex(p + r*1.51, dark)
        var s := k+1+i*2
        var f := k+1+((i+1)%12)*2
        _tri(k,s,f)
        _tri(s,s+1,f)
        _tri(s+1,f,f+1)
    for ray in [along, up*0.71, -along, -up*0.71]:
        var v: Vector2 = ray * size
        var w := v.orthogonal() * 0.22
        var waist := p + v * 0.25
        _facet(p-w, p+w, waist, bright, bright, bright)
        _facet(waist-w*0.55, waist+w*0.55, p+v, bright, bright, Color(color, opacity * 0.35))

func _scale(p: Vector2, angle: float, size: float, opacity: float, color := HONEY) -> void:
    var u := Vector2.from_angle(angle) * size
    var w := u.orthogonal() * 0.44
    var tip := p + u
    var back := p - u * 0.74
    _facet(tip, p+w, back, Color(PEARL, opacity), Color(SILVER, opacity), Color(color, opacity * 0.66))
    _facet(tip, back, p-w, Color(color, opacity), Color(color, opacity * 0.34), Color(color, opacity * 0.58))

func _curve(center: Vector2, radius: Vector2, rotation_radians: float, start: float, stop: float,
        width: float, hue: Color, opacity: float, progress := 1.0, fade := .0) -> void:
    # Two cubic strokes overlap as a single ring. Ring tips travel, narrow
    # and separate. No draw_arc tessellation popping in slow motion.
    if progress <= fade or opacity < .004:
        return
    var u := lerpf(start,stop,fade)
    var v := lerpf(start,stop,progress)
    var arcs := 4 if absf(v-u) > PI else 2
    var dt := (v-u)/arcs
    var n := 4./3.*tan(dt/4.)
    for i in arcs:
        var f := u+i*dt
        var head := Vector2.from_angle(f)
        var end := Vector2.from_angle(f+dt)
        var a := center + (head*radius).rotated(rotation_radians)
        var d := center + (end*radius).rotated(rotation_radians)
        var b := a + (Vector2(-head.y,head.x)*radius*n).rotated(rotation_radians)
        var c := d - (Vector2(-end.y,end.x)*radius*n).rotated(rotation_radians)
        _silk(a,b,c,d,width,hue,opacity,1.,.0,8)
