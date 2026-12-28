extends Node2D
## A single strip follows the spine from the hidden root to the ivory point.
## The fighter owns the clock and this node's transform, including hit stop.
const ATLAS: Texture2D = preload("res://Liubai/art/rig/wings.png")
const SEGMENTS := 52
const RAILS := 3
const STRIDE := 12
const ROOT := 16
const HAUNCH := 28
const BEND := 38
const END := 56
const PITCH := 0.225

# Alpha profile in the atlas's diagonal frame, u=(x-y)/sqrt(2), v=(x+y)/sqrt(2).
# Keeping the curl at the very end in the UVs avoids borrowing the next sprite.
const MID: Array[int] = [
    886,893,898,902,904,906,907,908,907,907,907,907,907,
    907,908,909,910,910,911,912,913,914,915,915,917,918,
    919,920,921,922,923,924,926,926,927,928,929,929,929,
    929,930,930,930,931,931,931,929,927,922,916,905,892,877
]
const HALF: Array[int] = [
    29,48,58,68,75,79,80,80,80,80,80,80,79,
    78,78,78,76,75,74,72,71,71,70,69,67,66,
    65,64,62,60,59,58,56,55,53,52,50,48,47,
    45,43,41,39,37,35,33,31,29,28,26,25,24,18
]

var _path := PackedVector2Array()
var _distance := PackedFloat32Array()
var _joint := PackedVector2Array()
var _flatten := PackedFloat32Array()
var _mesh := PackedVector2Array()
var _uv := PackedVector2Array()
var _tint := PackedColorArray([Color.WHITE])
var _indices := PackedInt32Array()
var _rear := PackedInt32Array()
var _front := PackedInt32Array()
var _split := -1
var _tip: Node2D

func _init() -> void:
    texture_filter = CanvasItem.TEXTURE_FILTER_LINEAR_WITH_MIPMAPS
    _tip = Node2D.new()
    _tip.name = "NearScales"
    _tip.texture_filter = CanvasItem.TEXTURE_FILTER_LINEAR_WITH_MIPMAPS
    _tip.z_index = 1
    _tip.draw.connect(_draw_near)
    add_child(_tip)

    _path.resize(END + 1)
    _distance.resize(END + 1)
    _joint.resize(SEGMENTS + 1)
    _flatten.resize(SEGMENTS + 1)
    _mesh.resize((SEGMENTS + 1) * RAILS)
    _uv.resize(_mesh.size())
    var texel := Vector2.ONE / (sqrt(2.0) * ATLAS.get_size())
    for i in SEGMENTS + 1:
        var u := minf(28.0 + i * 16.0, 857.0)
        var center := Vector2(MID[i] + u, MID[i] - u)
        var radius := Vector2.ONE * HALF[i]
        # The middle rail keeps diamond scales from shearing across the
        # diagonal of a whole cross section on tight turns.
        var k := i * RAILS
        _uv[k] = (center - radius) * texel
        _uv[k+1] = center * texel
        _uv[k+2] = (center + radius) * texel
        if i < SEGMENTS:
            _indices.append_array(PackedInt32Array([k, k+1, k+3, k+3, k+1, k+4,
                k+1, k+2, k+4, k+4, k+2, k+5]))
    pose(0.0, 94.0, 0.0, 0.0, 0.0)

# Turning angles are unwrapped. Integrating them along each bend keeps the
# end moving through the arc instead of collapsing as it changes direction.
func _arc(first: int, last: int, start: float, finish: float, length: float) -> void:
    var step := length / (last - first)
    var turn := (finish - start) / (last - first)
    var ray := Vector2.from_angle(start + turn * 0.5) * step
    var spin := Transform2D(turn, Vector2.ZERO)
    for i in range(first + 1, last + 1):
        _path[i] = _path[i - 1] - ray
        ray = spin.basis_xform(ray)

func pose(clock: float, ground: float, sweep: float, wind: float, curl: float) -> void:
    # A fall can interrupt the swing. Retract the crook under a low hip.
    var rest := maxf(smoothstep(0.0, 1.0, curl), 1.0 - smoothstep(23.0, 59.0, ground))
    var alert := (1.0 - rest) * smoothstep(36.0, 72.0, ground)
    var take := smoothstep(0.0, 0.35, -sweep) * alert
    # Let the narrow end unroll before the bend follows. Keep a nonzero
    # approach speed in the reach curve; the score eases it into contact.
    var reach := clampf((sweep-0.09)/0.91, 0.0, 1.0)
    reach = reach * reach * (2.0-reach) * alert
    var open := (1.0 - pow(1.0 - clampf(sweep/0.57, 0.0, 1.0), 1.4)) * alert
    var quiet := alert * (1.0 - take) * (1.0 - open)
    var draft := clampf(wind, 0.0, 1.0) * quiet
    var tuck := clampf(-wind, 0.0, 1.0) * quiet

    # The distal joints follow the hips with increasing phase lag.
    var phase := 2.46 * clock + 0.23 * sin(1.13 * clock)
    var a := sin(phase) * quiet
    var b := sin(phase - 0.77) * quiet
    var c := sin(phase - 1.64) * quiet
    var flutter := sin(5.1 * clock - 2.1) * quiet
    var low := Vector2(-74.0 + 2.5*a, ground - 19.8 + 0.65*b)
    low += Vector2(-3.0,-32.0)*draft + Vector2(-4.0,-16.0)*take
    low += Vector2(48.0,-37.0)*reach + Vector2(28.0,4.2)*rest
    # Keep the root long enough to turn even mid-fall.
    low.y = maxf((ground - 16.0) * 0.48, low.y)

    # Match the descending Bezier's exit tangent to the first arc. The
    # tail can unfurl behind the heel without snapping at the join.
    var entry := -0.55 + 0.17*draft - 0.09*reach + 0.55*rest
    var first := Vector2(-64.0+52.0*reach+48.0*rest, low.y*(0.26+0.08*draft))
    var handle := 42.0 - 10.0*draft - 11.0*reach - 18.0*rest
    var second := low + Vector2.from_angle(entry) * handle
    for i in ROOT + 1:
        _path[i] = Vector2.ZERO.bezier_interpolate(first, second, low, float(i) / ROOT)

    # At impact the tip still draws an upward arc past the hem.
    var bend := 1.54 + 0.057*b - 1.26*draft - 0.47*take - 0.11*rest
    var roll := 3.08 + 0.11*c - 2.55*draft - 1.8*take + 1.13*reach + 0.23*rest
    var flick := 4.64 + 0.2*c + 0.068*flutter - 4.82*draft + 0.2*tuck
    flick += -2.56*take - 2.12*open + 0.35*rest
    _arc(ROOT, HAUNCH, entry, bend, 61.0+1.2*a+2.0*take-10.0*draft-15.0*reach-30.0*rest)
    _arc(HAUNCH, BEND, bend, roll, 31.0+1.2*b+4.0*take+25.0*reach-6.0*rest)
    _arc(BEND, END, roll, flick, 26.0+0.9*c+2.0*take+142.0*reach-4.0*draft-5.5*rest)
    _skin(ground, sweep > 0.17 and alert > 0.5)

func _skin(ground: float, across: bool) -> void:
    # Redistribute the skin by arc length. Both layers share exactly the same
    # three vertices where the far side of the crook wraps around the skirt.
    for i in range(1, END + 1):
        _distance[i] = _distance[i - 1] + _path[i].distance_to(_path[i - 1])
    var step := _distance[END] / SEGMENTS
    var edge := 1
    for i in SEGMENTS + 1:
        var here := step * i
        while edge < END and _distance[edge] < here:
            edge += 1
        var weight := inverse_lerp(_distance[edge-1], _distance[edge], here)
        _joint[i] = _path[edge-1].lerp(_path[edge], weight)

    # A tight crook flattens on the inside. Estimate its curvature over four
    # links to keep the inner row of scales from collecting in a single texel.
    var curvature := 1.0 / (8.0 * step * step * step)
    var pinch := 0.0
    for i in SEGMENTS + 1:
        var target := 0.0
        if i >= 2 and i <= SEGMENTS - 2:
            var center := _joint[i]
            var bend := (center - _joint[i-2]).cross(_joint[i+2] - center) * curvature
            target = 0.25 * smoothstep(0.38, 0.74, bend * HALF[i] * PITCH)
        pinch = lerpf(pinch, target, 0.45)
        _flatten[i] = pinch

    # Smooth both ways along the length, with no dependence on past frames.
    for i in range(SEGMENTS, -1, -1):
        var axis := _joint[mini(SEGMENTS, i+1)] - _joint[maxi(0, i-1)]
        var crosswise := Vector2(-axis.y, axis.x).normalized() * (HALF[i] * PITCH)
        var center := _joint[i]
        pinch = lerpf(pinch, _flatten[i], 0.45)
        center.y = minf(center.y, ground - absf(crosswise.y))
        var k := i * RAILS
        _mesh[k] = center + crosswise * (1.0 - pinch)
        _mesh[k+1] = center
        _mesh[k+2] = center - crosswise

    var split := roundi(_distance[HAUNCH] / step) if across else SEGMENTS
    if split != _split:
        _split = split
        _rear = _indices.slice(0, STRIDE * split)
        _front = _indices.slice(STRIDE * split)
        _tip.visible = across
    queue_redraw()
    if across:
        _tip.queue_redraw()

func point() -> Vector2:
    return position + _mesh[-2]

func _draw() -> void:
    RenderingServer.canvas_item_add_triangle_array(get_canvas_item(), _rear, _mesh,
        _tint, _uv, PackedInt32Array(), PackedFloat32Array(), ATLAS.get_rid())

func _draw_near() -> void:
    if not _front.is_empty():
        RenderingServer.canvas_item_add_triangle_array(_tip.get_canvas_item(), _front, _mesh,
            _tint, _uv, PackedInt32Array(), PackedFloat32Array(), ATLAS.get_rid())
