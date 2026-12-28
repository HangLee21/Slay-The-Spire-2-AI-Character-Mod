extends "res://Liubai/scenes/pen.gd"
## Geometry for the wide brush effects. Units are inkboard pixels (1280 × 720).
## Position and scale only come from the actor and the gameplay viewport.
const ABYSS := Color("101930")
const BLUE := Color("263657")
const BLUEBLACK := Color("141f34")
const INKBLUE := Color("233665")
const LAKE := Color("345985")
const BRINE := Color("357b9a")
const SPRAY := Color("9cf4f4")
const PEACH := Color("ff9963")
const SUN := Color("ffcc77")
const FILM := Color("fff3d8")
const VIOLET := Color("7d79b4")
const LOTUS := Color("ffa790")
const DUSK := Color("423963")
const INK := Color("2d2645")
const TINT := Color("aaaedd")
var _hand:=Vector2.ZERO
var _wake:=Vector2.ZERO
# Ruled ribbons share pairwise joins. Cache them across the combat layer.
static var _rail:=PackedInt32Array()

func _band(n:int) -> int:
    var k:=_xy.size()
    if k%2:
        _vertex(_xy[-1],CLEAR)
        k+=1
    var first:=k*3
    var stop:=first+n*6
    if stop>_rail.size():
        var i:=_rail.size()
        _rail.resize(stop+6*40)
        while i<_rail.size():
            var row:=i/3
            _rail[i]=row
            _rail[i+1]=row+1
            _rail[i+2]=row+2
            _rail[i+3]=row+1
            _rail[i+4]=row+2
            _rail[i+5]=row+3
            i+=6
    _tris.append_array(_rail.slice(first,stop))
    _xy.resize(k+2*n+2)
    _ink.resize(_xy.size())
    return k

static func _air(t:float,a:float,b:float,c:float,d:float) -> float:
    return smoothstep(a,b,t)*(1.0-smoothstep(c,d,t))

static func _seed(n:int) -> float:
    return fposmod(float(n*59 + n*n*337 + 77)*.001973145,1.)

func _rect4(a:Vector2,b:Vector2,c:Vector2,d:Vector2,
            ca:Color,cb:Color,cc:Color,cd:Color) -> void:
    var i := _xy.size()
    _vertex(a,ca)
    _vertex(b,cb)
    _vertex(c,cc)
    _vertex(d,cd)
    _tri(i,i+1,i+2)
    _tri(i,i+2,i+3)

func _plane(a:Vector2,b:Vector2,c:Vector2,d:Vector2,top:Color,base:Color) -> void:
    _rect4(a,b,c,d,top,top,base,base)

func _pool(p:Vector2,r:Vector2,c:Color,edge:Color,angle:=.0,n:=24) -> void:
    if r.x<.02 or r.y<.02 or (c.a<.003 and edge.a<.003):
        return
    var k:=_xy.size()
    var f:=_tris.size()
    _xy.resize(k+1+n)
    _ink.resize(_xy.size())
    _tris.resize(f+3*n)
    _xy[k]=p
    _ink[k]=c
    var a:=Vector2.from_angle(angle)
    var x:=a*r.x
    var y:=-a.orthogonal()*r.y
    for i in n:
        var u:=Vector2.from_angle(TAU*i/n)
        _xy[k+1+i]=p+x*u.x+y*u.y
        _ink[k+1+i]=edge
        _tris[f]=k
        _tris[f+1]=k+1+i
        _tris[f+2]=k+1+((i+1)%n)
        f+=3

func _light(p:Vector2,r:Vector2,c:Color,alpha:float,a:=.0,n:=24) -> void:
    _pool(p,r,Color(c,alpha),Color(c,0.),a,n)

func _round(p:Vector2,r:float,c:Color,e:Color,n:=40) -> void:
    _pool(p,Vector2.ONE*r,c,e,0.,n)

# Ribbon between two paths. Keep the brush edge crisp on one side.
func _pane(a:Vector2,b:Vector2,c:Vector2,d:Vector2,e:Vector2,f:Vector2,g:Vector2,h:Vector2,
    top:Color,base:Color,n:=20,start:=0.,end:=1.) -> void:
    if (top.a < .005 and base.a < .005) or start>=end:
        return
    var k:=_band(n)
    for i in n+1:
        var t := lerpf(start,end,float(i)/n)
        _xy[k]=a.bezier_interpolate(b,c,d,t)
        _xy[k+1]=e.bezier_interpolate(f,g,h,t)
        _ink[k]=top
        _ink[k+1]=base
        k+=2

func _stroke(a:Vector2,b:Vector2,c:Vector2,d:Vector2,thick:float,
        top:Color,base:Color,n:=14,tail:=0.,lead:=1.,taper:=0.) -> void:
    if (top.a<.005 and base.a<.005) or lead-tail<.003 or thick<=0.:
        return
    var k:=_band(n)
    for i in n+1:
        var u:=float(i)/n
        var t:=lerpf(tail,lead,u)
        var p:=a.bezier_interpolate(b,c,d,t)
        var w:=thick*sqrt(maxf(0.,sin(PI*u)))*lerpf(1.+taper,1.-taper,u)
        var nor:=a.bezier_derivative(b,c,d,t).normalized().orthogonal()*w
        _xy[k]=p+nor
        _xy[k+1]=p-nor
        _ink[k]=top
        _ink[k+1]=base
        k+=2

func _reed(a:Vector2,b:Vector2,w:float,tint:Color,alpha:float,edge:=.8) -> void:
    if alpha < .003 or w<=.01:
        return
    var n:Vector2=(b-a).orthogonal().normalized()*w
    var mid:Vector2=a.lerp(b,edge)
    _rect4(a,mid+n,b,mid-n,Color(tint,alpha*.02),Color(tint,alpha),Color(tint,alpha*.24),Color(tint,alpha*.74))

func _rim(p:Vector2,r:Vector2,from:float,to:float,width:float,color:Color,rad:=.0,n:=30) -> void:
    if color.a < .004 or width<.001 or to<=from:
        return
    var k:=_band(n)
    for i in n+1:
        var u:=float(i)/n
        var v:=Vector2.from_angle(lerpf(from,to,u))
        var thick:=width*sqrt(maxf(0.,sin(PI*u)))
        _xy[k]=p+((r+Vector2.ONE*thick)*v).rotated(rad)
        _xy[k+1]=p+((r-Vector2.ONE*thick)*v).rotated(rad)
        _ink[k]=color
        _ink[k+1]=color
        k+=2

func _fleck(pos:Vector2,vel:Vector2,w:float,bright:Color,base:Color) -> void:
    var ortho:=vel.normalized().orthogonal()*w
    _rect4(pos-vel,pos+ortho,pos+vel*.48,pos-ortho,Color(base,0.),base,bright,bright)

func _embers(now:float,origin:Vector2,spread:Vector2,k:float,amount:int,col:Color) -> void:
    if k<=.008:return
    for i in amount:
        var age:=fposmod(_seed(i+103)+now*.72,1.)
        var d:=_seed(i+11)
        var p:=origin+Vector2((_seed(i)-.5)*spread.x+sin(d*13.+age*3.)*29.,(_seed(i+34)-.5)*spread.y-age*96.)
        var a:=sin(age*PI)*k
        var lean:=Vector2(sin(age*PI*1.65+d*21.)*3.,-1.-6.*d)
        _fleck(p,lean,1.+2.*d,Color(PEARL,a),Color(col,a*.68))
        if i%7==0:
            _light(p,Vector2(12,15),col,a*.52,0.,9)
