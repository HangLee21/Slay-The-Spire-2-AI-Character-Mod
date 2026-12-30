extends Node2D
## The paper nightingale is a folded model. Its two wings pivot about distinct
## creases. All particles have closed-form trajectories so hiding this panel
## or revisiting it never leaves a stale trail.
const SPAN:=3.72
const CREAM:=Color("fff5cd")
const GLINT:=Color("ffdfac")
const EXTRA:=preload("res://ClaudeLady/art/emotes/stamp.png")
var _t:=.0
var _watch:=Vector2.ZERO
var _tower:=Vector2.ZERO
var _cup:=Vector2.ZERO
var _flower:=Vector2.ZERO
var _progress:=0.
var _ring:=0.
var _hint:=0.
var _tea:=0.
var _bloom:=0.
var _gust:=0.
var _seal:=-1.
var _folds: Array=[]
var _turn:=Basis.IDENTITY
var _origin:=Vector2.ZERO
var _size:=1.
var _fade:=0.

static func path(u: float,from: Vector2,dial: Vector2) -> Vector2:
    # A single smooth loop past the clock. Equal position and velocity at
    # release and return, including when the camera moves mid-flight.
    var a:=TAU*u*u*(3.-2.*u)
    var ray:=.5-.5*cos(a)
    return from.lerp(dial+Vector2(-46.,-101.),ray)+Vector2(-98.*sin(a)-18.*sin(2.*a),74.*sin(a)-51.*sin(2.*a))

func show_light(t: float,watch: Vector2,tower: Vector2,cup: Vector2,flower: Vector2,
        progress: float,ring: float,hint: float,tea: float,bloom: float,gust: float,seal: float) -> void:
    _t=t
    _watch=watch
    _tower=tower
    _cup=cup
    _flower=flower
    _progress=progress
    _ring=ring
    _hint=hint
    _tea=tea
    _bloom=bloom
    _gust=gust
    _seal=seal
    queue_redraw()

func _glow(p: Vector2,r: float,a: float) -> void:
    if a<.01: return
    for j in 9:
        var f:=float(j)/9.
        draw_circle(p,r*(1.-.95*f),Color(1.,.61+.32*f,.29+.40*f,a*(.025+.14*f*f)),true,-1.,true)

func _spark(p: Vector2,r: float,alpha: float,twist: float=0.) -> void:
    if r<=.05 or alpha<.012: return
    var d:=Vector2.UP.rotated(twist)*r
    var a:=d.orthogonal()*.63
    if r<1.35:
        draw_circle(p,.55,Color(CREAM,alpha),true,-1.,true)
        return
    draw_set_transform(p)
    var pts:=PackedVector2Array([-d,a*.16,d,-a*.16])
    draw_colored_polygon(pts,Color(CREAM,alpha))
    draw_colored_polygon(PackedVector2Array([-a,d*.12,a,-d*.12]),Color(GLINT,.89*alpha))
    draw_set_transform(Vector2.ZERO)

func _petal(p: Vector2,f: float,s: float,alpha: float) -> void:
    var along:=Vector2.from_angle(f)*s
    var across:=along.orthogonal()*.43*sin(f*1.57)
    if absf(along.cross(across))<.12 or alpha<=.01: return
    draw_set_transform(p)
    draw_colored_polygon(PackedVector2Array([-along,across,along*.83+across*.61,
         along,along*.83-across*.61,-across]),Color(1.,.58,.35,.82*alpha))
    draw_line(-along,.77*along,Color(1.,.865,.67,.9*alpha),.97,true)
    draw_set_transform(Vector2.ZERO)

func _steam() -> void:
    for i in 2:
        var prev:=_cup+Vector2(i*6-4,-12)
        for j in range(1,24):
            var f:=float(j)/23.
            var turn:=_t*1.84+i*1.8
            var sway:=sin(f*5.-turn)+.5*sin(f*9.-turn*.67)
            var p:=_cup+Vector2(i*7.-5.+f*(11.*sway+8.),-12.-f*(49.+28.*_tea))
            draw_line(prev,p,Color(1.,.925,.844,(.117+.205*_tea)*sin(PI*f)),1.64+f*2.,true)
            prev=p
    _spark(_cup+Vector2(-15,-10),8.*_tea,.82*_tea,.16)

func _draw() -> void:
    _steam()
    var tw:=.5+.5*cos(_t*2.23)
    _glow(_watch,32.+20.*_ring,.22*_hint+.56*_ring)
    _spark(_watch+Vector2(9,-10),3.4+4.1*tw+7.*_hint,.44+.54*tw,.17)
    _spark(_flower+Vector2(-5,-3),3.+5.*(1.-tw),.94-.68*tw,.32)
    if _ring>.01:
        for i in 12:
            var pos:=_watch+Vector2.UP.rotated(i*PI/6.)*(23.+11.*(1.-_ring))
            _spark(pos,_ring*(5. if i%3==0 else 2.6),_ring,i*PI/6.)
        _glow(_tower,38.,_ring)
    for i in 27:
        var f:=fposmod(_t*(.032+(i%4)*.006)+i*.36,1.)
        var p:=Vector2(553.+1090.*f,82.+fposmod(i*281.3,741.)+35.*sin(4.27*f+i)+45.*f)
        var alpha:=sin(PI*f)*(.56+.36*cos(_t*1.75+i))
        alpha*=smoothstep(86.,159.,p.distance_to(_flower+Vector2(-25,27)))
        if i%6==1:
            _petal(p,i*3.78+_t*.94,4.7+i%3,alpha*.77)
        else:
            draw_circle(p,1.+1.1*alpha,Color(GLINT,.71*alpha),true,-1.,true)
    for i in 8:
        var f:=(_bloom-i*.051)/1.78
        if f>0. and f<1.:
            var s:=_flower+Vector2((146.+22.*i)*f,(-52.+16.*i)*sin(f*PI)+155.*f*f)
            _petal(s,_t*2.4+i,5.7+i%3,sin(PI*sqrt(f)))
        f=(_gust-i*.06)/1.33
        if f>0. and f<1.:
            var q:=_flower+Vector2(18.+479.*f,73.+34.*i-49.*sin(f*3.6+i))
            _petal(q,_t*3.7+i*3.3,6.2+i%3,sin(PI*f))
    if _seal>.08 and _seal<1.44:
        var u:=(_seal-.08)/1.36
        var a:=smoothstep(.0,.14,u)*(1.-smoothstep(.66,1.,u))
        var side:=88.+6.*sin(PI*u)
        var pt:=_flower+Vector2(164.,20.-u*18.)
        if (get_global_transform_with_canvas()*pt).x>get_viewport_rect().size.x-55.:
            pt=_watch+Vector2(-80.,-55.)
        draw_texture_rect(EXTRA,Rect2(pt-Vector2.ONE*.5*side,Vector2.ONE*side),false,Color(1.,1.,1.,a))
    if _progress>.0 and _progress<1.: _sing()

func _sing() -> void:
    var f:=_progress
    _fade=smoothstep(.0,.105,f)*(1.-smoothstep(.865,1.,f))
    var at:=path(f,_watch,_tower)
    var rise:=sin(PI*f)
    var departure:=smoothstep(.0,.31,f)
    var twist:=smoothstep(.392,.57,f)
    var advance:=path(minf(1.,f+.005),_watch,_tower)-path(maxf(.0,f-.005),_watch,_tower)
    _origin=at
    _size=(.56+.51*departure-.27*rise)*(.17+.83*sqrt(_fade))
    var wing:=TAU*(6.*f+.24*sin(TAU*f)-.11)
    var rock:=.089*sin(wing)-.27*rise
    var pitch:=clampf(-advance.y*.051,-.56,.57)*(.97-2.*twist)
    _turn=Basis(Vector3.BACK,pitch)*Basis(Vector3.RIGHT,rock)*Basis(Vector3.UP,PI*twist+.16)
    _glow(at,82.*_size,.83*_fade)
    for j in 32:
        var h:=float(j)/32.
        var trail:=path(maxf(.0,f-.183*h),_watch,_tower)
        trail+=Vector2(sin(j*9.+f*8.),cos(j*5.53+f*18.))*h*27.
        _spark(trail,(3.6+2.7*sin(5.*j+f*19.))*(1.-h*.61),_fade*(1.-h),j+f*3.)
    var call:=sin(wing)
    _folds.clear()
    var bill:=Vector3(-56.,-13.,0.)
    var crown:=Vector3(-34.,-20.,0.)
    var breast:=Vector3(-29.,5.,0.)
    var ridge:=Vector3(11.,-5.,0.)
    var belly:=Vector3(0.,16.,0.)
    var rump:=Vector3(27.,5.,0.)
    for sign_i in [-1.,1.]:
        var side:=Vector3(-13.,-4.,8.*sign_i)
        var ear:=Vector3(-35.,-7.,5.*sign_i)
        _panel(bill,crown,ear,"ffd380")
        _panel(crown,side,ear,"fff7dc")
        _panel(ear,side,breast,"ffbe80")
        _panel(side,belly,breast,"ffedd0")
        _panel(ridge,side,belly,"ffd4a1")
        _panel(ridge,belly,rump,"ffae65")
        var tail:=Vector3(58.,-6.+7.*cos(wing-.74),12.*sign_i)
        _panel(rump,tail,ridge,"ffcc7b")
        _panel(rump,belly,tail,"ff9959")
        # Separate left and right roots, a flexing elbow and trailing tip.
        var flex:=.51+.80*call
        var a:=Vector3(-13.,-4.,8.*sign_i)
        var b:=Vector3(19.,-2.,5.*sign_i)
        var bend:=a+Vector3(1.,-sin(flex)*33.,sign_i*cos(flex)*33.)
        var cover:=bend+Vector3(30.,7.,0.)
        var tip:=bend+Vector3(39.,-36.*sin(flex-.18+.22*cos(wing)),33.*sign_i*cos(flex))
        _panel(a,bend,b,"fff1b4")
        _panel(bend,cover,b,"ffc47c")
        _panel(bend,tip,cover,"fffde2")
        _panel(tip,b,cover+Vector3(11.,6.,1.*sign_i),"ffdf96")
    _folds.sort_custom(func(a,b):return a[0]<b[0])
    draw_set_transform(_origin)
    for face in _folds:
        draw_colored_polygon(face[1],face[2])
        draw_polyline(face[1],Color(1.,.97,.8,.42*_fade),1.,true)
    draw_set_transform(Vector2.ZERO)
    _spark(at+Vector2(-13.,-5.)*_size,7.*_size,_fade*.88,.19)

func _panel(a: Vector3,b: Vector3,c: Vector3,ink: String) -> void:
    var poly:=PackedVector2Array()
    var order:=0.
    for p: Vector3 in [a,b,c]:
        var q:=_turn*p
        order+=q.z
        poly.append(Vector2(q.x,q.y)*_size*(300./(300.-q.z)))
    if absf((poly[1]-poly[0]).cross(poly[2]-poly[0]))>.12:
        _folds.append([order,poly,Color(Color(ink),_fade)])
