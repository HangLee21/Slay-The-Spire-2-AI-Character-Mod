extends Node2D
## Background only. Read pointer events in screen space, leaving all UI input
## and navigation to the host. Never advance any gameplay or random state.
const SPACE := Vector2(1671., 941.)
const BASE := "res://ClaudeLady/art/"
const LIGHT := Color("ffdda1")
var script_data: Dictionary
var poses := {}
var moods := {}
var elapsed := 0.
var time := 0.
var reaction := ""
var pose := "idle"
var mood := ""
var ticks := 0
var pointer := Vector2(-500., -500.)
var look := Vector2.ZERO
var touch_point := Vector2.ZERO
var hover := ""
@onready var canvas: TextureRect = get_parent()

func _ready() -> void:
    script_data = JSON.parse_string(FileAccess.get_file_as_string("res://ClaudeLady/scenes/tea.json"))
    poses["idle"] = canvas.texture
    for variant in ["blink", "fan", "listen", "sip", "shy"]:
        poses[variant] = load(BASE + "world/select-" + variant + ".png")
    for key in ["joy", "alarm", "calm", "shy", "stamp", "sleep"]:
        moods[key] = load(BASE + "emotes/" + key + ".png")
    visibility_changed.connect(_visibility)
    _visibility()

func _visibility() -> void:
    var live := is_visible_in_tree()
    set_process(live)
    set_process_input(live)
    if not live:
        ticks = 0
        hover = ""
        reaction = ""
        pose = "idle"
        canvas.texture = poses.idle
        look = Vector2.ZERO
        pointer = Vector2(-500., -500.)
        canvas.material.set_shader_parameter("gaze", look)

func _art(pixel: Vector2) -> Vector2:
    var view := get_viewport_rect().size
    var ratio := view.aspect() / SPACE.aspect()
    var base := 1. if ratio > 1. else .68
    return SPACE * Vector2(base + (pixel.x / view.x - base) * ratio, pixel.y / view.y)

func _screen(point: Vector2) -> Vector2:
    var view := get_viewport_rect().size
    var ratio := view.aspect() / SPACE.aspect()
    var base := 1. if ratio > 1. else .68
    return view * Vector2(base + (point.x / SPACE.x - base) / ratio, point.y / SPACE.y)

func blocked(pixel: Vector2) -> bool:
    var p := pixel / get_viewport_rect().size
    if p.x < .48 or p.x > .965 or p.y < .035 or p.y > .675 or (p.x > .652 and p.y < .154):
        return true
    var control := get_viewport().gui_get_hovered_control()
    if control == null or control.is_ancestor_of(self):
        return false
    if control is BaseButton or control.focus_mode != Control.FOCUS_NONE:
        return true
    var box := control.get_global_rect().size / get_viewport_rect().size
    return box.x < .5 and box.y < .43

func pick(point: Vector2) -> String:
    for key: String in script_data:
        for zone: Array in script_data[key].zones:
            var d := (point - Vector2(zone[0], zone[1])) / Vector2(zone[2], zone[3])
            if d.length_squared() < 1.:
                return key
    return ""

func react(key: String, point: Vector2) -> void:
    if not script_data.has(key):
        return
    var next := key
    if key == "watch":
        ticks = (ticks + 1) % 3
        if ticks == 0:
            next = "chime"
    elif key == "face" and reaction in ["face", "again"] and time > 85.:
        next = "again"
    touch_point = point
    reaction = next
    time = 0.
    mood = script_data[next].key

func _input(event: InputEvent) -> void:
    # A real touch may also generate a matching mouse click (or vice versa).
    # The observer handles both physical devices, so only count the original.
    if not is_visible_in_tree() or event.device == InputEvent.DEVICE_ID_EMULATION:
        return
    var tap: bool = (event is InputEventMouseButton and event.button_index == MOUSE_BUTTON_LEFT and event.pressed) or (event is InputEventScreenTouch and event.pressed)
    if tap or event is InputEventMouseMotion or event is InputEventScreenDrag:
        pointer = _art(event.position)
        hover = "" if blocked(event.position) else pick(pointer)
        if tap and hover != "":
            react(hover, pointer)
    elif event is InputEventJoypadButton or event is InputEventKey:
        pointer = Vector2(-500., -500.)
        hover = ""

func _process(delta: float) -> void:
    elapsed += delta
    time += delta * 1000.
    var variant := "idle"
    if reaction != "":
        for cue: Array in script_data[reaction].poses:
            if time < cue[0]:
                break
            variant = cue[1]
        if time >= script_data[reaction].poses.back()[0]:
            reaction = ""
    else:
        var beat := fposmod(elapsed, 7.8)
        if (beat > 2.09 and beat < 2.22) or (beat > 6.85 and beat < 6.96) or (beat > 7.08 and beat < 7.165):
            variant = "blink"
        elif hover == "watch" and beat > 1. and beat < 4.5:
            variant = "shy"
    if pose != variant:
        pose = variant
        canvas.texture = poses[pose]
    var focus := Vector2.ZERO
    if pointer.x > -450.:
        focus = ((pointer - Vector2(1210., 176.)) / 335.).limit_length() * Vector2(2.3, 1.35)
    look = look.lerp(focus, 1. - exp(-delta * 13.))
    canvas.material.set_shader_parameter("gaze", look if pose == "idle" else Vector2.ZERO)
    queue_redraw()

func _spark(pos: Vector2, r: float, alpha: float) -> void:
    var tint := Color(LIGHT, alpha)
    draw_line(pos - Vector2.UP * r, pos + Vector2.UP * r, tint, 1.5, true)
    draw_line(pos - Vector2.RIGHT * r * .55, pos + Vector2.RIGHT * r * .55, tint, 1.25, true)

func _ornament() -> void:
    var inverse := get_global_transform_with_canvas().affine_inverse()
    var origin := inverse * _screen(Vector2.ZERO)
    var xaxis := inverse * _screen(Vector2.RIGHT) - origin
    var yaxis := inverse * _screen(Vector2.DOWN) - origin
    draw_set_transform_matrix(Transform2D(xaxis, yaxis, origin))
    var watch := Vector2(959., 296.)
    # Second hand and a very faint glint at each beat.
    var angle := -PI / 2. + TAU * floorf(elapsed) / 60.
    draw_line(watch, watch + Vector2.from_angle(angle) * 19., Color(.48,.15,.03,.62), 1.1, true)
    var glint := .5 + .5 * cos(elapsed * TAU / 3.)
    _spark(Vector2(975., 274.), 5. + 6. * glint, .37 + .53 * glint)
    for n in ticks:
        var pos := watch + Vector2.UP.rotated(n * TAU / 3.) * 42.
        draw_circle(pos, 6., Color("8d4526"), true, -1., true)
        draw_circle(pos, 4., LIGHT, true, -1., true)
    if pose != "sip":
        for k in 3:
            for j in 18:
                var u := fposmod(elapsed * .43 + k * .37 + j / 91., 1.)
                var pos := Vector2(1526. + k * 7. + 13. * sin(u * 5. + k), 761. - u * 112.)
                draw_circle(pos, 3. + u * 4., Color(1., .88, .73, .052 * sin(u * PI)))
    if hover != "" and reaction == "":
        _spark(pointer + Vector2(14., 13.), 7. + 3. * glint, .89)
    if reaction != "":
        var p := clampf(time / 810., 0., 1.)
        var at := watch if reaction in ["watch", "chime"] else touch_point
        var radius := 17. + (171. if reaction == "chime" else 88.) * sqrt(p)
        if p < 1.:
            draw_arc(at, radius, 0., TAU, 80, Color(LIGHT, .78 * (1. - p)), 2., true)
            for j in 12:
                var pos := at + Vector2.from_angle(TAU * j / 12. + .3 * p) * radius
                _spark(pos, 11. * sin(PI * p), 1. - p * p)
        var amount := clampf(time / minf(script_data[reaction].poses.back()[0], 1950.), 0., 1.)
        var side := 108. + 10. * sin(PI * amount)
        var point := Vector2(1466., 345. - 24. * amount)
        if _screen(point).x > get_viewport_rect().size.x - 80.:
            point = Vector2(1055., 520. - 24. * amount)
        draw_texture_rect(moods[mood], Rect2(point - Vector2.ONE * side * .5, Vector2.ONE * side),
            false, Color(1., 1., 1., clampf(4. * sin(PI * amount), 0., 1.)))
    draw_set_transform(Vector2.ZERO)

func _draw() -> void:
    if script_data.is_empty() or absf(get_global_transform_with_canvas().determinant()) < .000001:
        return
    _ornament()
    var frame := get_viewport_rect().size
    var unit := frame.y / 1080.0
    var local := get_global_transform_with_canvas().affine_inverse()
    for i in range(34):
        var speed := 0.042 + 0.013 * (i % 4)
        var v := fposmod(elapsed * speed + i * .347, 1.0)
        var u := fposmod(i * .618034 - .18 * v + .026 * sin(i + 9.0 * v), 1.)
        var alpha := sin(v * PI) * smoothstep(.18, .52, u)
        var centre := local * (frame * Vector2(u, v))
        var phase := i * 5.71 + elapsed * (0.7 + .18 * (i % 3))
        if i % 4 == 0:
            var major := Vector2.from_angle(phase) * unit * (5.2 + 1.7 * (i % 3))
            var minor := major.orthogonal() * (.29 + .32 * sin(phase * 1.8))
            if absf(major.cross(minor)) < 0.1:
                continue
            var petal := PackedVector2Array([centre-major, centre+minor,
                centre+major*.65+minor*.62, centre+major, centre-minor*.8])
            draw_colored_polygon(petal, Color(1., .64, .29, alpha*.68))
            draw_line(centre-major, centre+major*.8, Color(1., .89, .58, alpha*.78), unit, true)
        else:
            draw_circle(centre, unit*(1.5 + sin(phase)), Color(1., .89, .68, alpha*.65), true, -1., true)
