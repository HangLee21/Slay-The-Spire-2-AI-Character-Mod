extends Node2D
## The small paper boat in the palm. Its parent owns the flight and the clock.
## Coordinates below are relative to the original painting, not the viewport.
const PAPER: Texture2D = preload("res://Liubai/art/world/select.png")
const PALM := Vector2(999, 282)
const LENS := 270.0
const SUN := Vector3(-0.44, -0.72, 0.53)

enum { TIP, LEFT, RIGHT, RIDGE, L_FOOT, R_FOOT, TACK,
       STEM, STERN, FAR, LIP, CHINE, L_HEEL, R_HEEL, KEEL, TUCK }

# x/y are the visible register of each crease at rest; z is depth towards us.
# The sail stands *inside* the rim. Its spine is nearer than its two feet.
const FOLDS := [
    Vector3(0.55, -35.9, -1.0),
    Vector3(-11.7, -13.0, -1.7), Vector3(12.55, -13.0, -1.7),
    Vector3(0.35, -13.0, 6.4),
    Vector3(-19.4, 2.65, -2.5), Vector3(20.35, 2.65, -2.5),
    Vector3(0.6, 9.55, 12.5),
    Vector3(-50.8, -1.59, 0.0), Vector3(50.3, -1.25, 0.0),
    Vector3(0.45, 3.95, -10.0),
    Vector3(0.6, 9.65, 16.0), Vector3(0.65, 12.75, 16.3),
    Vector3(-27.1, 27.15, 1.2), Vector3(28.6, 26.1, 1.2),
    Vector3(0.2, 27.6, 6.5), Vector3(10.2, 27.15, 4.6)
]

# UVs stay in the paint on the inside of cut edges, even with linear filtering.
const INK := [
    Vector2(0.55, -33.65),
    Vector2(-10.75, -13.0), Vector2(11.55, -13.0),
    Vector2(0.35, -13.0),
    Vector2(-18.2, 2.85), Vector2(19.35, 2.85),
    Vector2(0.6, 9.35),
    Vector2(-48.65, -0.68), Vector2(48.6, -0.6),
    Vector2.ZERO,
    Vector2(0.6, 9.65), Vector2(0.65, 12.75),
    Vector2(-26.65, 25.8), Vector2(28.0, 23.95),
    Vector2(-3.5, 24.45), Vector2(8.0, 20.15)
]

var _turn := Basis.IDENTITY
var _wind := 0.0
var _light := 0.0
var _paper_size := PAPER.get_size()
var _world := PackedVector3Array()
var _screen := PackedVector2Array()

func _init() -> void:
    texture_filter = CanvasItem.TEXTURE_FILTER_LINEAR
    _world.resize(FOLDS.size())
    _screen.resize(FOLDS.size())

func pose(yaw: float, pitch: float, wind: float, light: float) -> void:
    _turn = Basis(Vector3.RIGHT, pitch) * Basis(Vector3.UP, yaw)
    _wind = clampf(wind, -1.0, 1.0)
    _light = clampf(light, 0.0, 1.0)
    queue_redraw()

func _fold() -> void:
    for i in FOLDS.size():
        var v: Vector3 = FOLDS[i]
        # Invert the rest projection first. This keeps the paper aligned with
        # the hand at the two ends of the flight despite its physical depth.
        var k := 1.0 - v.z / LENS
        v = Vector3(v.x * k, v.y * k, v.z)
        match i:
            TIP:
                v += Vector3(1.55, 0.0, 1.1) * _wind
                v.y += 0.22 * _wind * _wind
            LEFT, RIGHT:
                v += Vector3(0.65, 0.0, 0.5) * _wind
            RIDGE:
                v += Vector3(0.39, 0.04, -0.67) * _wind
        _world[i] = v
        var rotated := _turn * v
        _screen[i] = Vector2(rotated.x, rotated.y) * (LENS / (LENS - rotated.z))

func _face(a: int, b: int, c: int, ub: Vector2 = Vector2.INF, uc: Vector2 = Vector2.INF) -> void:
    var normal := (_world[b] - _world[a]).cross(_world[c] - _world[a]).normalized()
    if normal.z < 0.0:
        normal = -normal
    # The painting supplies the reference light. Only shade the *change* in
    # incidence so a motionless boat doesn't brighten the original twice.
    var tilt := ((_turn * normal) - normal).dot(SUN) * 0.21
    var tint := Color(1.0 + tilt + _light * 0.054, 1.0 + tilt + _light * 0.033,
                      1.0 + tilt * 0.86 + _light * 0.008, 1.0)
    var pixels := PackedVector2Array([
        (PALM + INK[a]) / _paper_size,
        (PALM + (INK[b] if ub == Vector2.INF else ub)) / _paper_size,
        (PALM + (INK[c] if uc == Vector2.INF else uc)) / _paper_size])
    draw_primitive(PackedVector2Array([_screen[a], _screen[b], _screen[c]]),
                   PackedColorArray([tint]), pixels, PAPER)

# A tapered brush of warm transmitted light, always inside a folded sheet.
func _catch(a: int, b: int, inside: int, start: float, end: float, width: float, opacity: float) -> void:
    var p := _screen[a].lerp(_screen[b], start).lerp(_screen[inside], width * 0.045)
    var q := _screen[a].lerp(_screen[b], end).lerp(_screen[inside], width * 0.045)
    var r := p.lerp(q, 0.55).lerp(_screen[inside], width)
    draw_primitive(PackedVector2Array([p, q, r]),
                   PackedColorArray([Color(1.0, 0.95, 0.73, opacity * _light)]),
                   PackedVector2Array())

# Very thin paper transmits more light at its free corners. Taper to zero
# across each triangular flap instead of painting a halo around the sprite.
func _through(a: int, b: int, c: int, strength: float) -> void:
    var sun := Color(1.0, 0.86, 0.57, strength * _light)
    var clear := Color(sun, 0.0)
    draw_primitive(PackedVector2Array([_screen[a], _screen[b], _screen[c]]),
                   PackedColorArray([sun, clear, clear]), PackedVector2Array())

func _draw() -> void:
    _fold()
    # Open well, then the two sides of the central folded peak. The well uses
    # two narrow samples from the real gold paper on either side of the mast.
    _face(STEM, FAR, LIP, Vector2(-21.4, 2.85), Vector2(-21.4, 6.05))
    _face(STERN, FAR, LIP, Vector2(21.55, 3.0), Vector2(21.55, 6.0))
    _face(STEM, L_FOOT, LIP, Vector2(-20.45, 3.45), Vector2(0.3, 9.75))
    _face(STERN, R_FOOT, LIP, Vector2(20.8, 3.45), Vector2(0.8, 9.75))
    _face(TIP, LEFT, RIDGE)
    _face(LEFT, L_FOOT, RIDGE)
    _face(L_FOOT, TACK, RIDGE)
    _face(TIP, RIGHT, RIDGE)
    _face(RIGHT, R_FOOT, RIDGE)
    _face(R_FOOT, TACK, RIDGE)
    _through(TIP, RIGHT, RIDGE, 0.28)
    _through(R_FOOT, TACK, RIDGE, 0.18)
    _catch(TIP, LEFT, RIDGE, 0.08, 1.0, 0.085, 0.65)
    _catch(TIP, RIDGE, LEFT, 0.30, 0.96, 0.06, 0.6)
    _catch(RIDGE, TACK, R_FOOT, 0.02, 0.8, 0.085, 0.54)
    _catch(RIGHT, R_FOOT, RIDGE, 0.18, 0.95, 0.065, 0.50)

    # The sleeve hides the starboard underside in the painting. Lay out its
    # last few pixels with the adjacent russet crease, never the sleeve.
    _face(CHINE, L_HEEL, KEEL)
    _face(CHINE, KEEL, TUCK)
    _face(CHINE, TUCK, R_HEEL, INK[TUCK], Vector2(26.4, 22.15))
    _face(STEM, L_HEEL, CHINE)
    _face(STERN, R_HEEL, CHINE)
    _face(STEM, LIP, CHINE)
    _face(STERN, LIP, CHINE)
    _through(STEM, L_HEEL, CHINE, 0.25)
    _through(STERN, R_HEEL, CHINE, 0.31)
    _catch(STEM, LIP, CHINE, 0.03, 0.64, 0.37, 0.83)
    _catch(LIP, STEM, CHINE, 0.06, 0.39, 0.43, 0.93)
    _catch(STERN, LIP, CHINE, 0.06, 0.82, 0.42, 0.8)
    _catch(CHINE, L_HEEL, STEM, 0.16, 0.78, 0.028, 0.35)
    _catch(CHINE, R_HEEL, STERN, 0.04, 0.65, 0.022, 0.28)
