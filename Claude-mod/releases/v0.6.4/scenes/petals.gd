extends Node2D

# A three-petal dial belongs exclusively to this player. No game state is
# inferred from animation progress, and no input is intercepted by the dial.
const INK := Color("322339")
const BRASS := Color("c594a0")
const HONEY := Color("fff0da")
const WHITE := Color("fff8e9")
const ORANGE := Color("ec8663")
const CENTRE := Vector2(-75., -247.)
var ticks := 0
var bloom := 2.
var age := 0.
var action := ""
var elapsed := 0.
@onready var clips: AnimationPlayer = $"../../AnimationPlayer"
@onready var figure: Sprite2D = $"../Silhouette"

@onready var dancer: Node2D = $"../Dancer"
const SEAL := preload("res://ClaudeLady/art/powers/R13.png")
const WIN := preload("res://ClaudeLady/art/emotes/joy.png")

func _ready() -> void:
    process_priority = 2

func set_dial(value: int, on_time: bool, transformed := false) -> void:
    if transformed:
        dancer.set("night", true)
    ticks = clampi(value, 0, 2)
    if on_time:
        bloom = 0.
    queue_redraw()

func _process(delta: float) -> void:
    age += delta
    bloom += delta
    if clips and clips.is_playing():
        action = clips.current_animation
        elapsed = clips.current_animation_position
    elif action != "Dead":
        action = ""
    queue_redraw()

func _spark(centre: Vector2, length: float, alpha: float) -> void:
    if length <= .1:
        return
    draw_line(centre - Vector2.UP*length, centre + Vector2.UP*length, Color(HONEY, alpha), 1.6, true)
    draw_line(centre - Vector2.RIGHT*length*.59, centre + Vector2.RIGHT*length*.59, Color(WHITE, alpha), 1.4, true)

func _petal(centre: Vector2, axis: Vector2, tint: Color, scale_by: float) -> void:
    var edge := axis.orthogonal()
    var points := PackedVector2Array()
    for v in [Vector2(0., .10), Vector2(-.41, .33), Vector2(-.55, .65), Vector2(-.36, .91),
            Vector2(0., 1.08), Vector2(.36, .91), Vector2(.55, .65), Vector2(.41, .33)]:
        points.append(centre + (edge * v.x + axis * v.y) * scale_by)
    draw_colored_polygon(points, tint)

func _dial() -> void:
    var pos := CENTRE + Vector2(0., 1.8*sin(age*2.1))
    var burst := clampf(1. - bloom / .52, 0., 1.)
    var pulse := .5 + .5 * sin(6. * age)
    if burst > 0.:
        var margin := 60.-38.*burst
        draw_arc(pos, margin, 0., TAU, 56, Color(HONEY, burst*.93), 2.1, true)
        for j in range(9):
            var v := Vector2.from_angle(.25 + TAU*j/9. + .42*burst)
            _spark(pos + v * (margin + 6.*sin(j)), 8.*burst, burst)
    draw_circle(pos, 19.5, Color(INK, .92), true, -1., true)
    draw_arc(pos, 18., 0., TAU, 42, BRASS, 1.4, true)
    # High-contrast pips fill clockwise, starting at twelve o'clock.
    for n in range(3):
        var axis := Vector2.UP.rotated(TAU*n/3.)
        var lit := n < ticks or burst > .63
        var waiting := n == 2 and ticks == 2
        var colour := HONEY if lit else (BRASS.lerp(WHITE, pulse) if waiting else BRASS)
        _petal(pos, axis, colour, 15.8)
        if lit:
            _petal(pos, axis, ORANGE, 11.)
        else:
            _petal(pos, axis, INK, 12.9)
        if waiting:
            _spark(pos + axis*12., 3. + 3.*pulse, .89)
    draw_circle(pos, 3.4, WHITE, true, -1., true)
    draw_circle(pos, 2.1, ORANGE, true, -1., true)

func _draw() -> void:
    if action == "Dead":
        return
    _dial()
    var centre := figure.position + Vector2(15., -135.)
    var tip: Vector2 = centre + Vector2(94., -24.) if figure.visible else dancer.get("tip")
    if action == "Win" and elapsed > .16:
        var p := clampf((elapsed - .16) / .92, 0., 1.)
        var size := 49. + 7. * sin(p * PI)
        draw_texture_rect(WIN, Rect2(Vector2(61., -290. - 12. * p) - Vector2.ONE * size * .5,
            Vector2.ONE * size), false, Color(1., 1., 1., minf(1., 3. * sin(p * PI))))
    if action == "Seal" and elapsed >= .18 and elapsed < .57:
        var p := (elapsed - .18) / .39
        var pos := Vector2(97., -154.)
        var shine := 1. - smoothstep(.58, 1., p)
        var radius := 29. + 17. * exp(-p * 15.)
        draw_texture_rect(SEAL, Rect2(pos - Vector2.ONE * radius, Vector2.ONE * radius * 2.),
            false, Color(1., 1., 1., shine))
        draw_arc(pos, 29. + 48. * sqrt(p), 0., TAU, 56, Color(1., .25, .12, 1. - p), 2., true)
        for n in 9:
            _spark(pos + Vector2.from_angle(TAU * n / 9. + .21) * (27. + 39. * p), 6. * (1. - p), shine)
        return
    if action == "Attack" and elapsed > .101 and elapsed < .345:
        var t := (elapsed-.101) / .244
        var h := sin(PI*t)
        var blade := centre + Vector2(36., -3.)
        var head := -1.52 + 2.71 * sqrt(t)
        for k in range(12):
            var i := k / 12.
            var a := head - 1.84*(1.-i)*h
            var b := a + 1.84*h/12.
            draw_arc(blade, 107., a, b, 5, Color(ORANGE, h*(.2+i*.57)), 1.+10.*i*h, true)
            draw_arc(blade, 110., a, b, 5, Color(WHITE, h*i), 1.+3.*i*h, true)
        _spark(tip, 19.*h, h)
    elif action == "Guard" and elapsed > .055 and elapsed < .402:
        var t := (elapsed-.055) / .347
        var h := sin(PI*t)
        var shield := centre + Vector2(-13., 4.)
        for i in range(3):
            draw_arc(shield, 92.+10.*i+16.*t, -1.31, 1.31, 45, Color(HONEY, h*(1.-i*.23)), 3.-.84*i, true)
        for i in range(7):
            _spark(shield + Vector2.from_angle(-1.17+.39*i)*(102.+16.*t), (8. + 2.*sin(i))*h, h)
    elif action in ["Cast", "PowerUp", "Revive", "Win", "Nightingale"]:
        var t := clampf((elapsed-.027)/(.80 if action in ["Win", "Nightingale"] else .48), 0., 1.)
        if t <= .0 or t >= 1.:
            return
        var h := sin(PI*t)
        var dial := centre + Vector2(0., -42.)
        var radius := 76. + 85.*t
        if action == "Nightingale":
            for k in 14:
                var vec := Vector2.from_angle(k * 2.37 + .19 * sin(k + t))
                var hue := Color(WHITE if k % 3 else ORANGE, h * .83)
                _petal(dial + vec * (65. + t * (115. + k % 4 * 19.)), vec.rotated(3. * t), hue, h * 9.)
        for i in range(12):
            var axis := Vector2.from_angle(TAU*i/12. + .49*t)
            var p := dial + axis*radius
            draw_line(p, p + axis*(16. if i%3 == 0 else 8.), Color(BRASS, h), 2.3, true)
            _spark(p, (4.+3.*sin(i*1.8))*h, h)
        draw_arc(dial, radius+11., 0., TAU, 80, Color(HONEY, h*.55), 1.5, true)
        draw_line(dial, dial + Vector2.from_angle(-PI*.5 + TAU*t)*radius*.98, Color(WHITE, h*.43), 1.4, true)
