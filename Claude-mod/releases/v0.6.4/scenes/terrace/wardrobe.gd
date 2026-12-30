extends Node2D
## Local units are painted pixels. The selection and battle rigs share the
## same two-joint bind/paint code. Hair and underskirt have distinct joints.
const ClothBinding = preload("res://ClaudeLady/scenes/motion/skin.gd")
const PAINT: Texture2D = preload("res://ClaudeLady/art/terrace/promenade.png")
const BACK: Texture2D = preload("res://ClaudeLady/art/terrace/curls.png")
const GOWN: Texture2D = preload("res://ClaudeLady/art/terrace/gown.png")
const ARM: Texture2D = preload("res://ClaudeLady/art/terrace/arm.png")
const HOLD: Texture2D = preload("res://ClaudeLady/art/terrace/hold.png")
const GUARD: Texture2D = preload("res://ClaudeLady/art/terrace/guard.png")
const CAPE: Shader = preload("res://ClaudeLady/scenes/terrace/cape.gdshader")
const PLEAT: Shader = preload("res://ClaudeLady/scenes/terrace/pleat.gdshader")
const RUFFLE: Texture2D = preload("res://ClaudeLady/art/terrace/bodice.png")
const SILK: Texture2D = preload("res://ClaudeLady/art/rig/gauntlets.png")
const HEAD: Texture2D = preload("res://ClaudeLady/art/terrace/glance.png")
const LIDS: Shader = preload("res://ClaudeLady/scenes/terrace/amber.gdshader")
# The H fitting is measured on a 1180 x 1480 canvas with local origin (24,72).
# All hand and sleeve landmarks are joint centres, not the edges of flounces.
const SEAM := Vector2(400.,420.)
const SHOULDER := Vector2(476.57260,243.60092)
const ELBOW := Vector2(455.98621,405.92761)
const WRIST := Vector2(333.31396,332.27905)
const PIN := Vector2(308.23083,300.27170)
const TICK := Vector2(344.5313,495.6758)
const REST_BREATH := .853239981
const REST_TRAIN := Vector2(.005870244,.015352638)
const ADVANCE := -.054105207 # -3.1 degrees at the waist
const GLIDE := -.014835299 # -0.85 degrees of absolute head tilt
const FREE_PAD := Vector2(206.,1180.)
const FREE_HEEL := Vector2(281.,1163.)
const FREE_ANKLE := Vector2(269.,1073.)
const SUPPORT_PAD := Vector2(421.,1167.)
const SUPPORT_HEEL := Vector2(486.,1155.)
const SUPPORT_ANKLE := Vector2(470.,1066.)
const ARM_OFFSET := Vector2(220.,120.)
const HAND_OFFSET := Vector2(224.,76.)
const SKIRT_OFFSET := Vector2(-24.,248.)
const LOCK := Vector2(116.,202.)
const NAPE := Vector2(475.,198.)
const CHIN := Vector2(452.,185.)
const JOIN := Vector2(580.,993.)
const CROWN := Vector2(474.,74.)
const EYES := Vector2(545.,694.)
const DAISY := Vector2(887.,329.)
const FACE_SCALE := .2425
const SPINE_ANGLE := -.076
const BOW := Vector2(492.,273.)

var brow := Sprite2D.new()
var gaze := ShaderMaterial.new()
var waist := Transform2D.IDENTITY
var head := Transform2D.IDENTITY
var shoulder := Transform2D.IDENTITY
var elbow := Transform2D.IDENTITY
var hand := Transform2D.IDENTITY
var curls
var hem
var _sleeve:=Node2D.new()
var _cape:=ShaderMaterial.new()
var _bind_inverse:=Transform2D.IDENTITY
var _mount:=Transform2D.IDENTITY
var arm
var _roots := Transform2D.IDENTITY
var tick_position := TICK
var _last_fan := -1.
var opening := .0
var clock := 0.
var rings := 0
var pulse := .0
var _current := 0.
var _coords := PackedVector2Array()
var _indices := PackedInt32Array()
var _uv := PackedVector2Array()
var _tones := PackedColorArray()
var _empty_i := PackedInt32Array()
var _empty_f := PackedFloat32Array()

# Mapping in texture space is independent of the joint space. The train
# catches wind below the waist. No influence reaches either grounded boot.
static func _bind(tex:Texture2D,cols:int,rows:int,offset:Vector2,joints:Array):
    var size:=tex.get_size()
    var verts: Array=[]
    var tris: Array=[]
    var width:=cols+1
    var across:=(WRIST-SHOULDER).normalized()
    for r in rows+1:
        for c in width:
            var uv:=Vector2(float(c)/cols,float(r)/rows)*size
            var p:=uv+offset
            var a:=0.
            var b:=0.
            if tex==BACK:
                a=smoothstep(116.,611.,p.x+.15*(p.y-202.))
                b=smoothstep(754.,1504.,p.x)
            elif tex==ARM:
                # One connected sleeve. The cuff is rigid relative to the
                # wrist. Blend the bones only through the elbow folds.
                var spread:=maxf(55.,.76*p.distance_to(ELBOW))
                a=smoothstep(-spread,spread,(p-ELBOW).dot(across))
            else:
                var tail:=smoothstep(527.,913.,p.x)*smoothstep(501.,851.,p.y)
                a=maxf(tail,1.-smoothstep(665.,947.,p.y))
                b=smoothstep(602.,1034.,p.x)*smoothstep(517.,803.,p.y)
            verts.append_array([uv.x,uv.y,a,b])
            if r*c>0:
                var k:=r*width+c
                tris.append_array([k-width-1,k-width,k,k-width-1,k,k-1])
    var shape:={"rect":[size.x,size.y,-offset.x,-offset.y],"joints":joints,
               "vertical":1.,"verts":verts,"rear":tris,"front":[]}
    return ClothBinding.new(shape,Rect2(offset,size),Rect2(Vector2.ZERO,size),size)

static func _rot(point: Vector2,angle: float) -> Transform2D:
    return Transform2D(angle,point-point.rotated(angle))

# Paths describe physical occlusions in the original cel. Named limbs
# stay on their own pivots when the elbow rises or the wrist rolls.
static func _part(parent: Node,label: String,path: Array,tex: Texture2D=PAINT) -> Polygon2D:
    var p:=Polygon2D.new()
    p.name=label
    p.texture=tex
    p.texture_filter=CanvasItem.TEXTURE_FILTER_LINEAR_WITH_MIPMAPS
    var v:=PackedVector2Array()
    for i in range(0,path.size(),2):
        v.append(Vector2(path[i],path[i+1]))
    p.polygon=v
    p.uv=v
    parent.add_child(p)
    return p

static func _place(parent:Node,label:String,tex:Texture2D,at:Vector2) -> Sprite2D:
    var sprite:=Sprite2D.new()
    sprite.name=label
    sprite.centered=false
    sprite.texture=tex
    sprite.position=at
    parent.add_child(sprite)
    return sprite

var _body:=Node2D.new()
var _hand:=Node2D.new()
var _front:=Node2D.new()
var _rim:=Node2D.new()

static func spine(breath:float,lean:float)->Transform2D:
    var frame:=_rot(SEAM,SPINE_ANGLE+lean+.0052*breath)
    frame.origin.y-=breath*1.9
    return frame

func _ready() -> void:
    texture_filter=CanvasItem.TEXTURE_FILTER_LINEAR_WITH_MIPMAPS
    curls=_bind(BACK,20,9,Vector2.ZERO,[116,202,818,449])
    hem=_bind(GOWN,30,18,SKIRT_OFFSET,[400,420,698,807])
    arm=_bind(ARM,18,20,ARM_OFFSET,[SHOULDER.x,SHOULDER.y,ELBOW.x,ELBOW.y])
    _bind_inverse=(_rot(SEAM,ADVANCE)*spine(REST_BREATH,0.)).affine_inverse()
    _body.name="Bodice"
    add_child(_body)
    var neck:=_part(_body,"Neck",[446.907,158.185,482.076,154.563,489.826,180.166,476,205,447,209,445.072,192.994])
    neck.uv=PackedVector2Array([Vector2(462,174),Vector2(484,153),Vector2(486,172),
        Vector2(476,189),Vector2(468,190),Vector2(464,184)])
    var blouse:=_place(_body,"Ruffles",RUFFLE,Vector2.ZERO)
    blouse.transform=Transform2D(Vector2(.214,.007),Vector2(-.013,.197),Vector2(326.,170.))
    _mount=blouse.transform.affine_inverse()
    var shadow:=ShaderMaterial.new()
    shadow.shader=PLEAT
    blouse.material=shadow
    brow.name="Amber"
    brow.centered=false
    brow.texture=HEAD
    gaze.shader=LIDS
    brow.material=gaze
    add_child(brow)
    _hand.name="Grip"
    add_child(_hand)
    _place(_hand,"Guard",GUARD,HAND_OFFSET)
    _rim.name="Leaves"
    _rim.draw.connect(_paint_fan)
    _hand.add_child(_rim)
    _place(_hand,"Fingers",HOLD,HAND_OFFSET)
    _sleeve.name="Sleeve"
    _cape.shader=CAPE
    _sleeve.material=_cape
    _sleeve.draw.connect(_paint_sleeve)
    add_child(_sleeve)
    _front.name="Clock"
    _front.draw.connect(_watch)
    add_child(_front)
    _build_fan()

func _paint_sleeve() -> void:
    arm.paint(_sleeve.get_canvas_item(),ARM.get_rid(),Color.WHITE)

func _draw() -> void:
    if curls==null or not curls.ready or not hem.ready:
        return
    draw_set_transform_matrix(_roots)
    curls.paint(get_canvas_item(),BACK.get_rid(),Color(1.02,.976,.977,1.))
    draw_set_transform_matrix(Transform2D.IDENTITY)
    hem.paint(get_canvas_item(),GOWN.get_rid(),Color.WHITE)

# Fold the actual battle fan around its pin. Adjacent panels have opposite
# pitch, like a paper accordion. The hand is composited above their roots.
const LEAVES:=28
const UV_HUB:=Vector2(975.,366.)
const ARC:=2.68
func _build_fan() -> void:
    for i in LEAVES+1:
        var f:=float(i)/LEAVES
        var d:=Vector2.UP.rotated(.196+(f-.5)*ARC)
        var radius:=lerpf(261.,294.,sin(PI*f))
        var origin:=UV_HUB+d*57.
        for point in [origin,UV_HUB+d*radius]:
            _uv.append(point/SILK.get_size())
            _coords.append(Vector2.ZERO)
            _tones.append(Color.WHITE)
        if i>0:
            var k:=2*i
            _indices.append_array([k-2,k-1,k+1,k-2,k+1,k])

func _paint_fan() -> void:
    if opening<.006:
        return
    var spread:=.198+1.055*opening
    var rise:=.42-.255*opening
    var opacity:=smoothstep(.008,.139,opening)
    for i in LEAVES+1:
        var f:=float(i)/LEAVES
        var phi:=2.*f-1.
        var rib:=Vector2.UP.rotated(rise+phi*spread)
        var pleat:=float(i%2)
        var depth:=(1.-opening)*pleat
        var len:=(142.-2.8*depth)*(1.-.039*opening*maxf(0.,-phi*1.65))
        _coords[i*2]=PIN+rib*16.
        _coords[i*2+1]=PIN+rib*len
        var v:=1.046-.16*depth-.07*phi
        _tones[i*2]=Color(.89,.85,.89,opacity)
        _tones[i*2+1]=Color(v*1.02,v,v*1.065,opacity)
    RenderingServer.canvas_item_add_triangle_array(_rim.get_canvas_item(),_indices,_coords,
        _tones,_uv,_empty_i,_empty_f,SILK.get_rid())
    var lace:=PackedVector2Array()
    for j in LEAVES+1:
        lace.append(PIN.lerp(_coords[2*j+1],.965))
    _rim.draw_polyline(lace,Color(1.,.755,.527,.61*opacity),1.25,true)

func _watch() -> void:
    var seconds:=floorf(clock)
    var phase:=clampf(fposmod(clock,1.)*12.,0.,1.)
    var snap:=smoothstep(.0,.68,phase)+.098*sin(PI*phase)
    var angle:=(seconds+snap-1.)*TAU/60.+_current
    _front.draw_line(TICK-Vector2.UP.rotated(angle)*4.,TICK+Vector2.UP.rotated(angle)*18.5,Color("a45343"),1.42,true)
    _front.draw_circle(TICK,2.3,Color("703c3b"),true,-1.,true)
    for i in 3:
        var p:=TICK+Vector2.UP.rotated((i-1)*.67)*29.
        if i<rings or pulse>.01:
            var a:=1. if i<rings else pulse
            _front.draw_circle(p,5.3,Color(1.,.56,.24,.44*a),true,-1.,true)
            _front.draw_circle(p,2.9,Color(1.,.964,.71,a),true,-1.,true)

func pose(t: float,breath: float,air: Vector2,tilt: float,lean: float,guard: float,
        lids: Vector2,look: Vector2,warmth: float,joy: float,turn: float,glow: float,count: int) -> void:
    clock=t
    rings=count
    pulse=glow
    _current=turn
    var trunk:=spine(breath,lean)
    var tilt_body:=_rot(SEAM,ADVANCE)
    waist=tilt_body*trunk
    _body.transform=waist
    var pivot:=Transform2D(tilt-.40*SPINE_ANGLE,Vector2.ONE*FACE_SCALE,0.,CHIN)
    pivot.origin-=pivot.basis_xform(JOIN)
    var before:=trunk*_rot(NAPE,-.006*breath)*pivot
    var pin:=before*JOIN
    var smaller:=Transform2D(0.,Vector2.ONE*.97,0.,pin*.03)
    var throat:=trunk*NAPE
    var gaze_frame:=Transform2D(GLIDE,tilt_body*throat+Vector2(-5.5,1.8)-throat.rotated(GLIDE))
    head=gaze_frame*smaller*before
    brow.transform=head
    gaze.set_shader_parameter("lids",lids)
    gaze.set_shader_parameter("look",look)
    gaze.set_shader_parameter("flush",warmth)
    gaze.set_shader_parameter("smile",joy)
    _roots=Transform2D(.151+.115*tilt,Vector2(.429,.424),0.,before*Vector2(756.,731.))
    _roots.origin-=_roots.basis_xform(LOCK)
    # Follow the new position of the head at the nape without dragging
    # the free tips. Apply this adjustment to fresh skinned points only.
    var fresh:bool=air!=curls.last
    curls.skin(air)
    if fresh:
        var undo:=_roots.affine_inverse()
        for i in curls.vertices.size():
            var p:Vector2=_roots*curls.vertices[i]
            var f:=(1.-smoothstep(495.,668.,p.x))*(1.-smoothstep(157.,247.,p.y))
            p=p.lerp(smaller*p,f)
            f=(1.-smoothstep(506.,806.,p.x))*(1.-smoothstep(156.,331.,p.y))
            curls.vertices[i]=undo*p.lerp(gaze_frame*p,f)
    var train:=Vector2(.20*air.x+.0028*breath+.40*lean,.32*air.y)-REST_TRAIN
    hem.skin(train)
    _front.transform=_rot(hem.a,train.x)
    tick_position=_front.transform*TICK
    opening=smoothstep(.054,.895,guard)
    # Rigid transforms preserve the same reach in every pose. The fan,
    # fingertips and lace share the wrist transform. The button and pocket
    # watch have their own parents, so opening the fan cannot tug the dial.
    var draw_in:=-.150*guard
    var lift:=.158*guard+.011*(breath-REST_BREATH)
    shoulder=waist*_bind_inverse*_rot(SHOULDER,draw_in)
    elbow=shoulder*_rot(ELBOW,lift-draw_in)
    hand=elbow
    for i in arm.rest.size():
        var p:Vector2=arm.rest[i]
        arm.vertices[i]=(shoulder*p).lerp(elbow*p,arm.near_weights[i])
    var cape:=_mount*waist.affine_inverse()
    _cape.set_shader_parameter("unit_x",cape.x)
    _cape.set_shader_parameter("unit_y",cape.y)
    _cape.set_shader_parameter("offset",cape.origin)
    _sleeve.queue_redraw()
    _hand.transform=hand
    _hand.get_node("Guard").modulate.a=1.-smoothstep(.003,.137,opening)
    if opening!=_last_fan:
        _rim.queue_redraw()
        _last_fan=opening
    _front.queue_redraw()
    queue_redraw()
