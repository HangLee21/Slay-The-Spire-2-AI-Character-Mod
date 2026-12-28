extends Node2D
## A folded paper wyrm visits the wing. All timing belongs to Camp, including
## the lantern and the embers. There are no new input areas or global clocks.
const PERIOD:=6.4
const GOLD:=Color("ffc568")
const IVORY:=Color("fff5df")
const SHADE:=Color("9b7393")
const INK:=Color("614660")
const FOLD:=Color("ecb588")
var moment:=0.:
    set(value):
        moment=fposmod(value,PERIOD)
        if is_node_ready():_pose()
var pin:=Vector2.ZERO
var coal:=Vector2.ZERO
var flap:=0.
var bank:=0.
var pitch:=0.
var heading:=0.
var glow:=0.
var flutter:=0.
var light:=0.
@onready var sleeper:Sprite2D=get_node("../Nap")

func _ready() -> void:
    _pose()

func _point(v:Vector3) -> Vector2:
    var a:=v.rotated(Vector3.RIGHT,bank).rotated(Vector3.UP,heading)
    return pin+Vector2(a.x,a.y-.21*a.z).rotated(pitch)*(1.03+.004*a.z)

func _pose() -> void:
    var t:=moment
    var w:=t*TAU/PERIOD
    var rise:=smoothstep(.65,3.41,t)
    var leave:=smoothstep(4.33,6.23,t)
    var alert:=smoothstep(3.46,3.8,t)*(1.-smoothstep(3.85,4.14,t))
    var take:=smoothstep(.42,1.13,t)*(1.-smoothstep(2.89,3.59,t))
    var fly:=smoothstep(4.,4.53,t)*(1.-smoothstep(5.87,6.35,t))
    flutter=take+fly
    var tail:=Vector2(-154.,-16.)
    var crest:=Vector2(-16.,-103.)
    if t<3.52:
        pin=tail.bezier_interpolate(Vector2(-215.,-130.),Vector2(-90.,-192.),crest,rise)
    else:
        pin=crest.bezier_interpolate(Vector2(-38.,-155.),Vector2(-180.,-47.),tail,leave)
    pin.y+=2.*sin(3.*w)-16.*alert-10.*smoothstep(3.45,3.77,t)*(1.-leave)+flutter*4.*sin(6.*w)
    pin.x-=alert*9.
    heading=.12+PI*(smoothstep(4.28,4.93,t)+smoothstep(5.61,6.28,t))
    pitch=-.08+.17*sin(4.*w)*flutter+.32*smoothstep(2.86,3.4,t)*(1.-smoothstep(3.7,4.,t))-.39*alert
    bank=.14*sin(4.*w)+.23*sin(TAU*rise)-.34*sin(TAU*leave)
    flap=-.72+.17*sin(w*3.)+(.61+.97*sin(16.*w))*(flutter+.68*alert)
    glow=.72+.15*sin(7.*w)+.13*sin(11.*w)
    light=.84+.17*sin(8.*w)+.12*sin(15.*w)+.07*cos(21.*w)
    coal=_point(Vector3(27.,-4.,1.))
    var mat:=sleeper.material as ShaderMaterial
    mat.set_shader_parameter("lantern",sleeper.transform.affine_inverse()*coal)
    mat.set_shader_parameter("ember",glow)
    mat.set_shader_parameter("flicker",light)
    queue_redraw()

func _halo(p:Vector2,r:float,c:Color,strength:float) -> void:
    for i in 12:
        var f:=1.-i/12.
        draw_circle(p,r*f,Color(c,.116*strength*(1.42-f)))

func _facet(a:Vector3,b:Vector3,c:Vector3,tint:Color) -> void:
    var shape:=PackedVector2Array([_point(a),_point(b),_point(c)])
    var area:float=(shape[1]-shape[0]).cross(shape[2]-shape[0])
    if absf(area)<.015:return
    draw_polygon(shape,PackedColorArray([tint,tint.lerp(IVORY,.24),tint.lerp(FOLD,.14)]))
    if (shape[0]-shape[1]).length_squared()>32.:
        draw_line(shape[0],shape[1],Color(INK,.62),.68,true)

func _sail(side:float) -> void:
    var root:=Vector3(-4.,0.,side*3.)
    var front:=Vector3(5.,-1.,side*2.)
    var rib:=Vector3(0.,0.,side).rotated(Vector3.RIGHT,-flap*side)
    var tip:=root+rib*26.+Vector3(-16.,-7.,0.)
    var elbow:=root+rib*14.+Vector3(1.,-5.,0.)
    var notch:=root+rib*18.+Vector3(-13.,0.,0.)
    var low:=root+rib*10.+Vector3(-16.,3.,0.)
    var mid:=root+rib*8.+Vector3(-8.,1.,0.)
    var lit:=clampf(.53-.34*sin(flap)+.16*side,.08,.97)
    _facet(front,elbow,tip,IVORY.lerp(GOLD,.41-.36*lit))
    _facet(front,tip,notch,SHADE.lerp(IVORY,lit*.84))
    _facet(front,notch,mid,FOLD.lerp(IVORY,lit))
    _facet(root,front,mid,IVORY)
    _facet(root,mid,low,SHADE.lerp(FOLD,lit))
    draw_line(_point(elbow),_point(tip),GOLD,.86,true)

func _folded() -> void:
    var near:=1. if cos(heading)>=0. else -1.
    _sail(-near)
    var base:=Vector3(-6.,2.,0.)
    var back:=Vector3(-9.,-3.,0.)
    for i in 8:
        var f:=(i+1)/8.
        var tip:=Vector3(-8.-24.*f,1.+7.*sin(f*4.-moment*TAU*3./PERIOD)*f,5.*f*sin(6.*f))
        var top:=tip-Vector3(0.,5.*(1.-f),0.)
        _facet(back,base,tip,SHADE.lerp(IVORY,f))
        _facet(tip,top,back,IVORY)
        base=tip
        back=top
    var breast:=Vector3(9.,5.,0.)
    var neck:=Vector3(10.,-12.,0.)
    var nose:=Vector3(24.,-6.,0.)
    var chin:=Vector3(17.,0.,0.)
    var spine:=Vector3(-11.,-4.,0.)
    _facet(spine,breast,Vector3(-3.,7.,0.),FOLD)
    _facet(spine,neck,breast,IVORY)
    _facet(breast,neck,chin,SHADE.lerp(IVORY,.59))
    _facet(neck,chin,nose,IVORY)
    for side:float in [-1.,1.]:
        _facet(neck,Vector3(2.,-22.,7.*side),Vector3(14.,-9.,side),GOLD)
    draw_circle(_point(Vector3(15.,-7.,near)),1.76,INK)
    draw_circle(_point(Vector3(15.3,-7.5,near)),.59,IVORY)
    _sail(near)

func _draw() -> void:
    var theta:=TAU*moment/PERIOD
    for i in 14:
        var u:=fposmod(i*.618+moment*(1+i%3)/PERIOD,1.)
        var pos:=Vector2(-190.+fposmod(i*51.,364.)+10.*sin(6.*u+i),83.-u*(117.+i%4*44.))
        if pos.x>21. and pos.x<119. and pos.y< -55.:continue
        var a:=pow(sin(u*PI),2.)*(.48+.18*sin(theta*5.+i))
        draw_line(pos,pos+Vector2(1.4,3.7),Color(GOLD,a),1.35,true)
    _halo(pin,29.,INK,.58)
    _halo(pin,37.,GOLD,.28*glow)
    _folded()
    _halo(coal,17.,GOLD,.84*glow)
    draw_circle(coal,2.4+.63*glow,IVORY)
    for i in 4:
        var ray:=Vector2.from_angle(i*PI*.5+theta*.5)
        draw_line(coal,coal+ray*(4.+4.*glow),Color(IVORY,glow),.85,true)
    if moment>3.64 and moment<4.12:
        var t:=(moment-3.64)/.48
        for i in 3:
            var ray:=Vector2.from_angle(-1.82-.4*i)
            var center:=Vector2(3.,-170.)
            draw_line(center+ray*(17.+23.*t),center+ray*(29.+19.*t),Color(IVORY,sin(t*PI)),2.6,true)

