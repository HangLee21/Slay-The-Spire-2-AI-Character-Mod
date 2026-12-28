extends "res://Liubai/scenes/cataract.gd"
## Additional materials on the original 1280 x 720 stage. No runtime file access.
const FACE:Texture2D=preload("res://Liubai/art/moon/crown.png")
const PLUMES:Texture2D=preload("res://Liubai/art/moon/plumes.png")
const GATE:Texture2D=preload("res://Liubai/art/moon/lock.png")
const HARBOR:Texture2D=preload("res://Liubai/art/moon/reach.png")
const FALLS:Texture2D=preload("res://Liubai/art/moon/fountain.png")
const WATER:Texture2D=preload("res://Liubai/art/moon/current.png")

const F_WING:=Rect2(4,5,755,557)
const F_TRESSES:=Rect2(768,5,768,557)
const F_BOAT:=Rect2(795,593,736,399)
const F_NECK:=Rect2(57,685,655,243)
const F_PEAK:=Rect2(0,0,872,516)
const F_PAIL:=Rect2(977,6,696,514)
const F_SURF:=Rect2(0,521,879,366)
const F_WAKE:=Rect2(890,545,884,335)

var _displaying:=false
var _panels:=0
var _quads:=PackedInt32Array([0,1,2,0,2,3])
var _a_ids:=PackedInt32Array()
var _a_weights:=PackedFloat32Array()
static var _tiles:Dictionary={}
var _uv_ok:=true
var _peak_sample:=0
var _water_tip:=Vector2.ZERO
var _skiff_spot:=Vector2.ZERO
var _nose:=Vector2.ZERO
var _joint:=Vector2.ZERO
var _joint_end:=Vector2.ZERO

static func _quad_grid(across:int,down:int) -> PackedInt32Array:
    var name_id:=across*1000+down
    if _tiles.has(name_id):return _tiles[name_id]
    var seq:=PackedInt32Array()
    for j in down:
        for i in across:
            var idx:=j*(across+1)+i
            seq.append_array(PackedInt32Array([idx,idx+1,idx+across+2,idx,idx+across+2,idx+across+1]))
    _tiles[name_id]=seq
    return seq

func _mesh(img:Texture2D,points:PackedVector2Array,uvs:PackedVector2Array,
        ink:PackedColorArray,ix:PackedInt32Array) -> void:
    if ink.size()==1 and ink[0].a<.002:return
    _panels+=1
    if _displaying:
        # Flush only on material transitions. All drawing stays within the owning puppet.
        _commit()
        _begin()
        RenderingServer.canvas_item_add_triangle_array(get_canvas_item(),ix,points,ink,uvs,_a_ids,_a_weights,img.get_rid())
    else:
        # Provide the rehearsal harness with the same triangles, including textured surfaces.
        if uvs.size()!=points.size() or (ink.size()!=1 and ink.size()!=points.size()):_uv_ok=false
        var l:=_xy.size()
        _xy.append_array(points)
        if ink.size()==1:
            var one:=PackedColorArray()
            one.resize(points.size())
            one.fill(ink[0])
            _ink.append_array(one)
        else:_ink.append_array(ink)
        var ids:=ix.duplicate()
        for i in ids.size():ids[i]+=l
        _tris.append_array(ids)
        for uv in uvs:
            if not uv.is_finite():_uv_ok=false

func _surface(img:Texture2D,source:Rect2,corners:PackedVector2Array,tint:PackedColorArray,kind:=0.) -> void:
    var p:=source.position/img.get_size()+Vector2(kind*2.,0.)
    var d:=source.size/img.get_size()
    _mesh(img,corners,PackedVector2Array([p,p+Vector2(d.x,0.),p+d,p+Vector2(0.,d.y)]),tint,_quads)

func _fixed(img:Texture2D,source:Rect2,center:Vector2,pivot:Vector2,zoom:Vector2,angle:float,color:Color,kind:=0.) -> void:
    if color.a<.002:return
    var m:=Transform2D(angle,zoom,0.,center)
    var p:=source.position-pivot
    var d:=source.size
    _surface(img,source,m*PackedVector2Array([p,p+Vector2(d.x,0.),p+d,p+Vector2(0.,d.y)]),PackedColorArray([color]),kind)

func _poster(texture_map:Texture2D,rect:Rect2,tint:Color,kind:float) -> void:
    _fixed(texture_map,Rect2(Vector2.ZERO,texture_map.get_size()),rect.position,Vector2.ZERO,rect.size/texture_map.get_size(),0.,tint,kind)

static func _swing(x:float) -> float:
    var q:=clampf(x,0.,1.)
    return q*q*q*(10.+q*(-15.+q*6.))

# Crest spray follows independent ballistic paths. A single event never seeds a timer or RNG.
func _splinters(anchor:Vector2,t:float,alpha:float,base_v:Vector2,spread:Vector2,amount:int,grav:float,col:Color) -> void:
    if alpha<.003 or t<0.:return
    for j in amount:
        var start:=fposmod(j*.18453,.127)
        var tau:=t-start
        if tau<0.: continue
        var f:=fposmod(.839*j+.512,1.)
        var dt:=tau/(.72+.55*f)
        var a:=alpha*(1.-smoothstep(.29,.615,dt))*smoothstep(.0,.042,dt)
        if a<.002:continue
        var v:=base_v+spread*Vector2(sin(713.23*j),-absf(sin(30.01*j)))
        var p:=anchor+v*dt+Vector2(0.,grav*.5*dt*dt)
        if p.y>593.:continue
        var direction:=(v+Vector2(0,grav*dt))
        var r:=.67+2.41*f
        _fleck(p,direction.normalized()*r*clampf(direction.length()*.011,1.42,4.3),r,Color(PEARL,a),Color(col,a*.3))

