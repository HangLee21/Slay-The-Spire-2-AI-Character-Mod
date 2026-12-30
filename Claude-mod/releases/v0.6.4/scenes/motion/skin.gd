extends RefCounted
## Topology is shared, deformed coordinates belong to the instance. A depth
## seam is two disjoint triangle lists addressing exactly the same vertices.
var rest := PackedVector2Array()
var vertices := PackedVector2Array()
var uv := PackedVector2Array()
var near_weights := PackedFloat32Array()
var far_weights := PackedFloat32Array()
var all := PackedInt32Array()
var rear := PackedInt32Array()
var front := PackedInt32Array()
var a: Vector2
var b: Vector2
var vertical: float
var colors := PackedColorArray([Color.WHITE])
var bones := PackedInt32Array()
var weights := PackedFloat32Array()
var last := Vector2.ZERO
var ready := false

func _init(description: Dictionary, local: Rect2, source: Rect2, size: Vector2) -> void:
    var rect: Array = description.rect
    if local.size != Vector2(rect[0],rect[1]) or local.position != -Vector2(rect[2],rect[3]) or size.x <= 0. or size.y <= 0.:
        return
    var j: Array = description.joints
    a = Vector2(j[0],j[1])
    b = Vector2(j[2],j[3])
    vertical = description.vertical
    rear = PackedInt32Array(description.rear)
    front = PackedInt32Array(description.front)
    all = rear.duplicate()
    all.append_array(front)
    var v: Array = description.verts
    for i in range(0,v.size(),4):
        var p := Vector2(v[i],v[i+1])
        rest.append(p+local.position)
        near_weights.append(v[i+2])
        far_weights.append(v[i+3])
        uv.append((p+source.position)/size)
    vertices = rest.duplicate()
    ready = rest.size() > 2 and not rear.is_empty()

func skin(bend: Vector2) -> void:
    if last == bend:
        return
    last = bend
    var first := Transform2D(bend.x,a-a.rotated(bend.x))
    var second := first*Transform2D(bend.y,b-b.rotated(bend.y))
    for i in rest.size():
        var p := rest[i]
        var q := p.lerp(first*p,near_weights[i]).lerp(second*p,far_weights[i])
        q.y = lerpf(p.y,q.y,vertical)
        vertices[i] = q

func paint(item: RID, texture: RID, tint: Color, side := 0) -> void:
    colors[0] = tint
    var indices := all if side == 0 else (rear if side < 0 else front)
    RenderingServer.canvas_item_add_triangle_array(item,indices,vertices,colors,uv,bones,weights,texture)
