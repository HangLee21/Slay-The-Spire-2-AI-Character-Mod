extends Node2D
## Foreground flecks, sail wake and knot response. A single small radial
## texture lights several surfaces, with no particles outside the scene.
var _glow: GradientTexture2D
var _t := 0.0
var _skiff := Vector2.ZERO
var _pin := Vector2.ZERO
var _shine := 0.0
var _giggle := 0.0
var _updraft := 0.0
var _flight := -1.0
var _history := PackedVector2Array()
var _age := PackedFloat32Array()

func _ready() -> void:
    var g := Gradient.new()
    g.offsets = PackedFloat32Array([0,.17,.39,.7,1])
    g.colors = PackedColorArray([Color(1,1,1,1), Color(1,1,1,.69),
        Color(1,1,1,.30), Color(1,1,1,.067), Color(1,1,1,0)])
    _glow = GradientTexture2D.new()
    _glow.width = 128
    _glow.height = 128
    _glow.gradient = g
    _glow.fill = GradientTexture2D.FILL_RADIAL
    _glow.fill_from = Vector2(.5,.5)
    _glow.fill_to = Vector2(1,.5)
    var ink := CanvasItemMaterial.new()
    ink.blend_mode = CanvasItemMaterial.BLEND_MODE_ADD
    material = ink

func light(t: float, dt: float, boat: Vector2, clip: Vector2, shine: float, wink: float, gust: float, flight: float) -> void:
    _t = t
    _skiff = boat
    _pin = clip
    _shine = shine
    _giggle = wink
    _updraft = gust
    _flight = flight
    for i in _age.size():
        _age[i] += dt
    while not _age.is_empty() and _age[0] > .54:
        _age.remove_at(0)
        _history.remove_at(0)
    if flight > 0 and (_age.is_empty() or _age[-1] >= .013) and _age.size() < 48:
        _age.append(0.0)
        _history.append(boat+Vector2(0,13))
    queue_redraw()

func clear_wake() -> void:
    _age.clear()
    _history.clear()

func _halo(p: Vector2, r: Vector2, c: Color) -> void:
    draw_texture_rect(_glow,Rect2(p-r,r*2.0),false,c)

func _star(p: Vector2, size: float, brightness: float, angle: float=0.0) -> void:
    if size < .5 or brightness < .01:
        return
    var points := PackedVector2Array()
    for i in 8:
        points.append(p+(Vector2.from_angle(i*PI/4.0)*Vector2(.59,1.06)).rotated(angle)*size*(.23 if i%2 else 1.0))
    draw_colored_polygon(points,Color(1,.86,.56,brightness))

func _draw() -> void:
    if _glow == null:
        return
    _halo(_skiff,Vector2(104,93),Color(1,.5,.13,.082+.18*_shine))
    _halo(_skiff+Vector2(0,-15),Vector2(43,44),Color(1,.76,.3,.12+.12*_shine))
    _star(_skiff+Vector2(3,-28),3.7+7.7*_shine,.34+.41*_shine,.33)
    # Windborne dust follows three staggered currents, with no random calls.
    for i in 22:
        var q := fposmod(_t*(.056+.012*(i%4))+.618033989*i,1.0)
        var fade := sin(PI*q)
        var p := Vector2(686+fposmod(277.0*i,843.)+q*141+18*sin(_t*.93+i), 612-530*q+83*sin(3.13*i+.7*q))
        var lit := fade*fade*(.41+.19*sin(i*7.12+_t*2.2))
        if p.x < 813 and p.y > 279:
            continue
        if p.distance_squared_to(Vector2(1134,158)) < 11200:
            continue
        _halo(p,Vector2.ONE*(5+i%7),Color(1,.72,.48,.25*lit))
        var s := 1.0+float(i%4)*.54
        draw_line(p-Vector2(s,-.6*s),p+Vector2(s,-.6*s),Color(1,.74,.46,lit),1.4,true)
    if _history.size() > 1:
        for i in range(1,_history.size()):
            var strength := pow(1.0-clampf(_age[i]/.54,0,1),1.7)
            var p := _history[i]
            draw_line(_history[i-1],p,Color(1,.66,.29,.47*strength),2.2,true)
            if i%3 == 0:
                _halo(p,Vector2(14,10),Color(1,.65,.25,.115*strength))
        if _flight > 0:
            for i in 11:
                var phase := fposmod(_t*1.2+.381966*i,1.0)
                var last := _history.size()-1
                var pos := _history[roundi((1.0-phase)*last)]+Vector2(sin(i*4.7)*9,phase*(18+6*(i%6)))
                _star(pos,2+4*phase,sin(phase*PI)*.61,phase*.73)
    if _giggle > 0:
        _halo(_pin, Vector2(65,59),Color(.92,.58,.42,_giggle*.33))
        for i in 6:
            var petal := _pin+Vector2.from_angle(i*PI/3.+_t*1.13)*(18+(1.-_giggle)*27.)
            _star(petal,(5+i%3)*_giggle,_giggle*.74,i*.4)
    for i in 5:
        var drift := fposmod(_t*.95+i*.24,1)
        var at := Vector2(1242+drift*397,312-79*sin(drift*PI)+i*32-93*_updraft)
        _star(at, _updraft*9, sin(PI*drift)*_updraft*.79,-.51)
