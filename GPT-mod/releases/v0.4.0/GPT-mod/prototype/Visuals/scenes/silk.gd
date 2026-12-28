extends Node2D
## Three chains of weighted points for the back hair, long cuffs and skirt.
## Coordinates in each atlas are left unchanged. The moving anchors are
## the nape, the armbands and the belt. Each panel has its own distal lag.
const ROWS := 16
const COLS := 5
var _mesh := PackedVector2Array()
var _uv := PackedVector2Array()
var _indices := PackedInt32Array()
var _color := PackedColorArray([Color.WHITE])
var _texture: Texture2D
var _region: Rect2
var _pivot: Vector2
var _base := PackedVector2Array()

func setup(tex: Texture2D, area: Rect2, pivot: Vector2) -> void:
    _region = area
    _texture = tex
    _pivot = pivot
    texture_filter = CanvasItem.TEXTURE_FILTER_LINEAR_WITH_MIPMAPS
    for j in ROWS + 1:
        for i in COLS:
            var uv := Vector2(float(i)/(COLS-1.0),float(j)/ROWS)
            var raw := _region.position + uv * _region.size
            _base.append(raw-pivot)
            _mesh.append(raw-pivot)
            _uv.append(raw / tex.get_size())
            if i < COLS-1 and j < ROWS:
                var k := i+j*COLS
                _indices.append_array(PackedInt32Array([k,k+1,k+COLS,k+COLS,k+1,k+COLS+1]))

func drop(at: Vector2, width: float, length: float, angle: float, bend: float, wind: float) -> void:
    position = at
    # Bend along the chain, conserving the length between successive rings.
    var size := Vector2(width,length)
    var unit := _region.size.y/ROWS*length
    var r := Vector2(0.0, (_region.position.y - _pivot.y)*length).rotated(angle)
    var last := Vector2.DOWN.rotated(angle)
    for j in ROWS + 1:
        var t := clampf(_base[j*COLS].y/(_region.end.y-_pivot.y),0.0,1.0)
        var along := Vector2.DOWN.rotated(angle + t*bend + t*t*wind)
        if j:
            r += (last+along)*(.5*unit)
        var side := Vector2(along.y,-along.x)
        last = along
        for i in COLS:
            var k := i+j*COLS
            _mesh[k] = r + side*(_base[k].x*size.x)
    queue_redraw()

func drape(belt: Vector2, floor_y: float, step: float, wind: float, sway: float, lift: float, fall: float) -> void:
    position = belt
    var reach := maxf(18.0,floor_y - belt.y)
    var ratio := reach/(1427.0-_pivot.y)
    var drag := clampf(wind,-1.0,1.0)
    # The slit follows the front shin. The train lags behind when the
    # player advances. The hip seam and ornaments all follow the belt.
    for j in ROWS+1:
        var u := clampf(_base[j*COLS].y/1300.0,0.0,1.0)
        var knee := smoothstep(.0,.72,u)
        var foot := u*u*(3.0-2.0*u)
        var width := lerpf(.136,.122,foot)+fall*.017
        var dx := knee*step + foot*(sway+3.1)
        for i in COLS:
            var k := i+j*COLS
            var p := _base[k]
            var back := clampf(-p.x/560.0,0.0,1.0)
            var depth := .26+back*.74
            var swing := drag*back - .065*sway
            var hem := lift*depth + 15.0*absf(drag)*back
            _mesh[k] = Vector2(p.x*width + dx*(1.0-back*.86) - foot*22.*swing,
                    p.y*ratio - foot*hem)
    queue_redraw()

func _draw() -> void:
    if _texture and not _mesh.is_empty():
        RenderingServer.canvas_item_add_triangle_array(get_canvas_item(),_indices,_mesh,_color,_uv,
            PackedInt32Array(),PackedFloat32Array(),_texture.get_rid())
