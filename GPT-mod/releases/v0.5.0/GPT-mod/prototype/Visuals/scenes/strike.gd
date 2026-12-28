extends "res://Liubai/scenes/pen.gd"
## Transient ink marks at the actual receiver. The owner is the local
## combat VFX container. Never keep a reference to a model or an enemy.
const TEAL := Color("8ed8eb")
const DAWN := Color("f5b57b")
const PALE := Color("dbedff")
const OCHRE := Color("e89547")
const BURST := 0.41
enum Mark { CLAW, WING, TAIL, FROST, TEAR, SUN, RIFT, RAIN, ECHO, SHIELD }
var mark := Mark.CLAW
var code := ""
var age := 0.0
var life := BURST
var fatal := false
var variant := 0
var origin := Vector2.ZERO
var gain := 1.0
var _mirror := 1.
var _strong := false

static func kind(key: String) -> Mark:
    match key:
        "B03","U03","U06","U07","U11": return Mark.WING
        "C02","C07","C09","U12","M03": return Mark.TAIL
        "C08","C10","U01","U13","R07": return Mark.FROST
        "C04","C05","U05","R06": return Mark.TEAR
        "U04","U09","R02","R05": return Mark.SUN
        "U10","R01": return Mark.RIFT
        "R03","R04": return Mark.RAIN
        "C06","U02","U08","R08": return Mark.ECHO
        _: return Mark.CLAW

func setup(key: String, from: Vector2, blocked: bool, killed: bool, count: int, plus: bool) -> void:
    code = key
    variant = count%7
    _strong = plus
    mark = Mark.SHIELD if blocked else kind(key)
    fatal = killed and not blocked
    _mirror = -1. if from.x>0. else 1.
    origin = Vector2(_mirror*from.x,from.y)
    var repeat := key in ["C05","U13","R03","U02","U05","C01"]
    gain = (.78 if repeat else 1.) * (1.09 if plus else 1.)
    if key.begins_with("R") and not repeat:
        gain *= 1.1
    if blocked:
        life = .21
    elif key=="R02":
        life = .312 if variant!=2 else .378
    elif mark == Mark.SUN or mark == Mark.RIFT:
        life = .5
    elif repeat:
        life = .285
    if fatal:
        life += .089
    scale.x = _mirror
    sample(0.)

func sample(seconds: float) -> void:
    age = maxf(0.,seconds)
    queue_redraw()

func _process(dt: float) -> void:
    sample(age+dt)
    if age >= life:
        queue_free()

func _draw() -> void:
    _begin()
    var t := clampf(age/life,0.,1.)
    if t >= 1.:
        return
    var q := 1.-pow(1.-t,3.)
    var alpha := 1.-smoothstep(.16,.91,t)
    var core := 1.-smoothstep(.07,.51,t)
    var warm := HONEY if mark not in [Mark.FROST,Mark.RAIN,Mark.SHIELD] else TEAL
    var axis := -.13*PI + (.14 if variant%2 else 0.)
    if mark == Mark.SHIELD:
        var p := Vector2(-18,0)
        _curve(p+Vector2(16,0),Vector2(29,49)*(.79+.25*q),-.09,1.93,4.53,3.,TEAL,alpha)
        _spark(p+Vector2(-13,0),17.*core,PALE,core,axis)
        for n in 3:
            var a := 2.1+n*.93
            _scale(p+Vector2.from_angle(a)*(17.+q*29.),a,4.*alpha,alpha,ICE)
        _commit()
        return
    var radius := 38.*gain
    var offset := Vector2.ZERO
    if code in ["C05","R03","U13","U02"]:
        offset = Vector2.from_angle(variant*2.4)*9.
    var p := offset
    _spark(p,(27.+19.*core)*gain,warm,.64*core,axis)
    if code=="R02":
        var dir:=Vector2.from_angle([-.83,.65,-.278,-1.23,.764,-.57,1.06][variant])
        var dist:=gain*(122. if variant==2 else (89. if variant<3 else 70.))
        var tint:=HONEY if variant%2==0 else PALE
        var now:=1.-pow(1.-t,2.)
        var a:=p-dir*dist
        var b:=p-dir*dist*.27
        var c:=p+dir*dist*.41
        var d:=p+dir*dist*1.22
        _silk(a,b,c,d,7.4*gain,tint,alpha,.64+.36*now,smoothstep(.07,.79,t),18,true)
        _spark(p,(33.-21.*q)*gain,PEARL,alpha,dir.angle())
        for j in (13 if fatal else 7):
            var v:=dir.rotated(2.67*j+variant*.93)
            var edge:=p+v*(.15+now)*dist*(.4+.37*absf(sin(j*3.61)))+Vector2(0.,t*t*36.)
            _silk(edge-v*(1.-now)*17.,edge-v*8.,edge,edge+v*2.,1.77,tint,alpha,1.,0.,5,true)
        _commit()
        return
    match mark:
        Mark.CLAW:
            for i in 3:
                var s := t-i*.042
                var a := p+Vector2(-68+i*9,31+i*9)*gain
                var b := a+Vector2(24,-4)
                var d := p+Vector2(34+i*12,-62+i*12)*gain
                _silk(a,b,d+Vector2(-37,47),d,3.7-i*.42,HONEY,alpha,
                    .55+.45*smoothstep(-.02,.23,s),smoothstep(.08,.71,s),15,true)
        Mark.WING:
            var fold := smoothstep(.02,.6,t)
            for i in 4:
                var n := Vector2.from_angle(-.98+i*.35)
                var d := p + n*(97.-i*14.)*(.58+.5*q)*gain
                var end := d + n.orthogonal()*(8.+i*1.7)
                _facet(p,d,end,Color(PEARL,alpha*.58),Color(TEAL,alpha*.2),Color(ICE,.0))
                _silk(p.lerp(d,fold),p+n*26.,end,end+n*7.,2.3,ICE,alpha,1.,.18*fold,10,true)
            _silk(p+Vector2(-48,-46),p+Vector2(-50,-4),p+Vector2(-25,16),p+Vector2(37,36),3.,HONEY,alpha,1.,fold)
        Mark.TAIL:
            var turn := .5 if code=="C09" else -.28
            var extent := .88+.4*q
            _curve(p,Vector2(75,24)*extent*gain,turn,1.75,6.65,5.9,SILVER,alpha,.49+.51*q,.72*q*q)
            _curve(p,Vector2(72,34)*extent*gain,turn-.06,2.56,6.38,1.75,HONEY,alpha,.57+.43*q,.76*q*q)
            for i in 4:
                var a := i*.6+.56
                _scale(p+Vector2.from_angle(a)*Vector2(62,41)*q,a+q,7.*alpha,alpha)
        Mark.FROST:
            # A white hexagonal flower opens into thin crystalline facets.
            for i in 6:
                var a := i*TAU/6. + .17*variant + q*.15
                var n := Vector2.from_angle(a)
                var tip := p+n*radius*(.55+q)*1.14
                var joint := p.lerp(tip,.71)
                _silk(p,p+n*7.,joint,tip,2.65,ICE,alpha,1.,q*q*.65,10)
                for side: float in [-1.,1.]:
                    var branch := n.rotated(.81*side)
                    _silk(joint,joint+branch*4.,joint+branch*7.,joint+branch*14.,1.78,TEAL,alpha,1.,q*q*.6,6)
                _scale(tip+n*12.*t,a,7.5*(1.-t),alpha,TEAL)
        Mark.TEAR:
            var left := -1. if variant%2 else 1.
            var along := Vector2.from_angle(-.77*left)
            var perp := along.orthogonal()
            for side: float in [-1.,1.]:
                var off := perp*side*q*12.
                var a := p-along*86.*gain+off
                var d := p+along*94.*gain+off
                var thread := HONEY if side > 0 else TEAL
                _silk(a,a+along*48+perp*side*18.,d-along*56.,d,4.0,thread,alpha, .67+.33*q,q*q*.91)
                for i in 3:
                    var u := (i-1)*21.
                    var b := p+off+along*u
                    var c := b+perp*side*(7.+q*24.)
                    _facet(b,c,b+along*14.,Color(PEARL,alpha),Color(thread,.0),Color(thread,alpha*.47))
        Mark.SUN:
            var n := Vector2.from_angle(-.54)
            var past := p-n*radius*2.
            var end := p+n*radius*2.4
            _silk(past,past.lerp(p,.59),p,end,7.5*gain,HONEY,alpha,.73+.27*q,smoothstep(.04,.73,t))
            var circle := radius*(.59+q*.88)
            _curve(p,Vector2(circle,circle),.12+q*.47,0.,TAU,1.7,HONEY,alpha,.52+.48*q,smoothstep(.28,.94,t))
            _spark(p, (51.-17.*q)*gain,DAWN,alpha,-.19)
            if code=="U09":
                _scale(p+Vector2(-2,-69)*q,-1.6,14.,alpha,HONEY)
        Mark.RIFT:
            for i in 5:
                var a := TAU*(i+.18)/5.
                var v := Vector2.from_angle(a)*gain
                var k := p+v*(21.+17.*q)
                var j := k+v*13.+v.orthogonal()*(11.*cos(3*i))
                var tip := j+v*(22.+34.*q)
                _silk(p,k*.66,k*.9,k,3.8,PALE,alpha,1.,q*q)
                _silk(k,k,j,j,2.4,HONEY,alpha)
                _silk(j,j+v,tip-v*12.,tip,1.87,ICE,alpha)
                _facet(k,k-v.orthogonal()*6.,tip,Color(HONEY,.36*alpha),Color(PALE,.0),CLEAR)
            _curve(p,Vector2(42,43)*(q+.37),-q,0.,TAU,2.4,SILVER,alpha,.56+.44*q,q*q*.88)
        Mark.RAIN:
            for i in 6:
                var base := p+Vector2((i-2.5)*18.,cos(4.*i)*13.)
                var e := Vector2(-21.,60.)
                var f := t-i*.031
                var enter := smoothstep(-.12,.22,f)
                var stop := smoothstep(.09,.54,f)
                _silk(base-e*1.56,base-e,base,base+e*.62,2.25,TEAL,alpha,.24+.76*enter,stop,9,true)
            for i in 2:
                _curve(p+Vector2(0.,21.+9.*i),Vector2(67.-7.*i,14.+i*5.)*(.21+q),-.042,0.,TAU,2.1,ICE,alpha)
        Mark.ECHO:
            for i in 3:
                var r := (11.+q*64.-i*14.)*gain
                if r < 2.: continue
                _curve(p,Vector2(r,r*.78),.12*i,.6*i,.6*i+TAU,2.35-i*.44,HONEY if i==0 else ICE,alpha)
    # A single accent on the finishing blow. No second hit, no delay.
    var parts := 11 if fatal else (6 if _strong else 4)
    for i in parts:
        var a := 2.4*i+variant*1.12
        var n := Vector2.from_angle(a)
        var reach := (radius+fmod(i*27.,31.))*(.2+q)*(.82 if not fatal else 1.34)
        var at := p+n*reach+Vector2(0,22*t*t)
        if i%2 == 0:
            _scale(at,a+t,((6.7 if fatal else 4.1)+cos(i))*alpha,alpha,warm)
        else:
            _spark(at,4.5*alpha,warm,alpha)
    _commit()
