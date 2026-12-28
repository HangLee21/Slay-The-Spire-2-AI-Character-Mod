extends "res://Liubai/scenes/moon_wave.gd"
## White rainbow. One long golden cut; the earlier lift and return cross at
## the sun. Every extra stroke belongs to its own confirmed receiver.
const CORONA:Texture2D=preload("res://Liubai/art/glow/corona.png")
const VAULT:Texture2D=preload("res://Liubai/art/glow/vault.png")
const ORB_FRAME:=Rect2(36,65,541,556)
const ORB_ORIGIN:=Vector2(316.5,340.)
const CLOUD_FRAME:=Rect2(578,148,676,397)
const CORONA_AXIS:=Vector2(.962,-.273)
const CORONA_UP:=Vector2(-.273,-.962)
var sun_pos:=Vector2.ZERO
var split_age:=-1.
var origins:=PackedVector2Array()
var arrivals:=PackedFloat32Array()
var _streaks:=0

# Surface of a dry brush, parameterised by distance along a cubic. Each bit of
# paint stays where the nib left it. The two cursors cut into the strip, not
# the brush's UV range, so the texture doesn't slide when the stroke recedes.
func _swash(a:Vector2,b:Vector2,c:Vector2,d:Vector2,px:float,warm:bool,intensity:float,
        lead:=1.,tail:=0.,lod:=30) -> void:
    if lead-tail<.003 or intensity<.005 or px<.05:return
    _streaks+=1
    var points:=PackedVector2Array()
    var tex:=PackedVector2Array()
    var ink:=PackedColorArray()
    var cols:=lod+1
    points.resize(cols*2)
    tex.resize(cols*2)
    ink.resize(cols*2)
    var selector:=8. if warm else 10.
    var rim:=float(71 if warm else 53)
    for i in cols:
        var u:=lerpf(tail,lead,float(i)/lod)
        var center:=a.bezier_interpolate(b,c,d,u)
        var normal:=a.bezier_derivative(b,c,d,u).normalized().orthogonal()
        var xx:=lerpf(24.,1226. if warm else 1198.,u)
        var yy:=788.+211.*pow(maxf(0.,.715-u),2.03)+111.*pow(maxf(0.,u-.773),1.68) if warm else 1067.+185.*pow(maxf(0.,.543-u),2.12)+98.*pow(maxf(0.,u-.527),2.1)
        var fade:=smoothstep(tail-.018,tail+.080,u)*(1.-smoothstep(lead-.062,lead+.003,u))
        var width:=px*(.44+.56*sin(PI*pow(u,.76)))
        for side in 2:
            var n:=i+side*cols
            var up:=1.-side*2.
            points[n]=center+normal*(up*width)
            tex[n]=Vector2(selector+xx/1254.,(yy-up*rim)/1254.)
            ink[n]=Color(1.,1.,1.,intensity*fade)
    _mesh(CORONA,points,tex,ink,_quad_grid(lod,1))

func _skydome(t:float,k:float,part:float,hit:float) -> void:
    var rise:=smoothstep(0.,.235,t)
    if rise<=.001:return
    var approach:=1.-rise
    var cloud_gate:=_swing(t/.47)+part
    _poster(VAULT,Rect2(-55.-t*17.,-55.+27.*approach,1410.+t*35.,684.),Color(1.,1.,1.,k*rise*.927),1.)
    # The distant clouds part slower than those which conceal the disc.
    var sky_weight:=k*rise
    _fixed(CORONA,CLOUD_FRAME,sun_pos+Vector2(-469.-cloud_gate*71.,-31.+12.*approach),Vector2(878,399),
        Vector2(-1.19,.96),-.018,Color(.93,.89,1.,sky_weight*.55),6.)
    _fixed(CORONA,CLOUD_FRAME,sun_pos+Vector2(368.+cloud_gate*97.,270.-cloud_gate*42.),Vector2(898,387),
        Vector2(1.35,1.25),-.209,Color(1.,1.,1.,sky_weight*.81),6.)
    var radius:=96.+8.*rise+9.*hit+12.*part
    _light(sun_pos,Vector2(366,291)*(1.+hit*.21),PEACH,sky_weight*(.38+.19*hit))
    _light(sun_pos,Vector2(188,185),HONEY,sky_weight*(.39+.13*hit))
    var tint:=Color(1.,.993,.991,sky_weight)
    var zoom:=Vector2.ONE*(radius/249.)
    var shift:=CORONA_UP*(part*29.)+CORONA_AXIS*(part*18.)
    if part<.00005:
        _fixed(CORONA,ORB_FRAME,sun_pos,ORB_ORIGIN,zoom,.0,tint)
    else:
        _fixed(CORONA,ORB_FRAME,sun_pos-shift,ORB_ORIGIN,zoom,-part*.075,tint,2.)
        _fixed(CORONA,ORB_FRAME,sun_pos+shift,ORB_ORIGIN,zoom,part*.042,tint,3.)
    # A sunlit cloud bank initially laps the lower limb, then tears loose.
    _fixed(CORONA,CLOUD_FRAME,sun_pos+Vector2(63.+268.*cloud_gate,119.+77.*cloud_gate),Vector2(904,347),
        Vector2(.94,.77),-.095,Color(1.,.991,1.,sky_weight*.95),6.)
    _fixed(CORONA,CLOUD_FRAME,sun_pos+Vector2(-238.-249.*cloud_gate,94.+145.*cloud_gate),Vector2(850,367),
        Vector2(-1.12,.95),.022,Color(.96,.937,.973,sky_weight*.86),6.)

func _fissure(k:float,t:float,part:float) -> void:
    if t<.03:return
    var pulse:=_air(t,.039,.12,.194,.47)*k
    if pulse>.003:
        _light(sun_pos,Vector2(452.,45.),SUN,pulse*.8,-.278)
        _light(sun_pos,Vector2(297.,10.),FILM,pulse*.9,-.278)
        _spark(sun_pos,47.*pulse,FILM,pulse,-.278)
    var cracks:=part*k*(1.-smoothstep(.365,.57,t))
    for i in 2:
        var sign_y:=1.-2.*i
        var origin:=sun_pos+(CORONA_UP*29.+CORONA_AXIS*18.)*part*sign_y
        var length:=108.+part*19.
        var dir:=CORONA_AXIS.rotated(part*(.042 if i==0 else -.075))
        _silk(origin-dir*length,origin-dir*44.,origin+dir*42.,origin+dir*length,3.2+1.6*pulse,FILM,cracks*.98)
    # Short gold splinters peel from the cut; no alternating full-frame flash.
    for i in 38:
        var seed:=_seed(i+78)
        var phase:=(t-.093-seed*.094)/(.42+.42*_seed(i+93))
        if phase<0. or phase>1.:continue
        var alpha:=k*_air(phase,.0,.078,.485,1.)
        var p:=sun_pos+CORONA_AXIS*((seed-.5)*196.)
        var u:=(1. if i%2 else -1.)
        var v:=CORONA_AXIS*(278.*(seed-.43))+CORONA_UP*u*(56.+161.*_seed(i+15))
        p+=v*(1.-pow(1.-phase,2.08))+Vector2(0.,94.*phase*phase)
        var length:=3.6+16.*_seed(i+18)
        if i%4==0:_spark(p,length*.57,HONEY,alpha,1.7*phase)
        else:_fleck(p,v.normalized()*length*(1.-phase),2.13,Color(PEARL,alpha),Color(SUN,alpha*.43))

func _perihelic(t:float,k:float,caster:Vector2,receipts:PackedVector3Array,now:float) -> void:
    _streaks=0
    var n:=mini(receipts.size(),arrivals.size())
    if n==0:return
    # The sun never chases a moving dummy. Only the last reflections seek it.
    var x:=clampf(caster.x+532.,734.,789.)
    var lifted:=smoothstep(-.016,.298,t)
    sun_pos=Vector2(x,207.+46.*(1.-lifted))
    split_age=now-arrivals[2] if n>2 else -1.
    var part:=.83*_swing((split_age-.087)/.39)+.44*smoothstep(.25,1.34,split_age)
    var flare:=_beat(split_age,.054,.127,.363)
    _skydome(t,k,part,flare)
    _fissure(k,split_age,part)
    var incoming:=origins[0]
    var lead:=_swing((t+.012)/.136)
    var pull:=smoothstep(.105,.415,t)
    var a:=incoming
    var b:=a+Vector2(117.,-39.)
    var c:=sun_pos+Vector2(-231.,-32.)
    var d:=sun_pos+Vector2(49.,.0)
    var pos:=a.bezier_interpolate(b,c,d,lead)
    _light(pos,Vector2(108,58),HONEY,k*(1.-pull)*.72,-.44)
    _swash(a,b,c,d,32.,true,k*(1.-pull),lead,pull*.72)
    _silk(a,b,c,d,3.5,HONEY,k*(1.-pull),lead,pull,24)
    _spark(pos,21.,PEARL,k*(1.-pull),.53+t*3.)
    if n>1:
        var age:=now-arrivals[1]
        var step:=_swing((age+.007)/.157)
        var end:=smoothstep(.114,.356,age)
        if step>.002 and end<.998:
            a=sun_pos+Vector2(134.,-46.)
            b=sun_pos+Vector2(-64.,-52.)
            d=origins[1].lerp(origins[2],smoothstep(.09,.18,age)) if origins.size()>2 else origins[1]
            c=d+Vector2(143.,-129.)
            _swash(a,b,c,d,24.,false,k*(1.-end),step,end*.71)
            _silk(a,b,c,d,3.7,SILVER,k*(1.-end),step,end*.65,25)
            _spark(a.bezier_interpolate(b,c,d,step),15.,SILVER,k*(1.-end),-.22)
    if split_age>=0.:
        lead=_swing((split_age+.008)/.153)
        var stop:=smoothstep(.253,.826,split_age)
        var op:=k*(1.-stop)
        a=origins[2]+Vector2(0.,12.)
        d=sun_pos+CORONA_AXIS*454.-CORONA_UP*27.
        # Exact interpolation through the sun irrespective of arm reach.
        var middle:=sun_pos+(2.*sun_pos-a-d)/6.
        b=middle-CORONA_AXIS*176.
        c=middle+CORONA_AXIS*176.
        _light(a,Vector2(54,44),HONEY,k*(1.-smoothstep(.027,.195,split_age))*.68)
        _spark(a,16.,FILM,k*(1.-smoothstep(.06,.167,split_age)),.31)
        _swash(a,b,c,d,42.+16.*flare,true,op,lead,stop*.67,46)
        _silk(a,b,c,d,3.55+2.3*flare,FILM,.86*op,lead,stop*.72,37)
        pos=a.bezier_interpolate(b,c,d,lead)
        _spark(pos,33.,FILM,k*(_air(split_age,0.,.047,.108,.216)),.53)
        _splinters(pos,split_age,k*(1.-smoothstep(.132,.291,split_age)),Vector2(-85.,32.),Vector2(162.,146.),12,431.,HONEY)
    for j in range(3,n):
        var age:=now-arrivals[j]
        if age<0. or age>.34:continue
        var turn:=j-3
        var s:=1. if turn%2==0 else -1.
        var hit:=Vector2(receipts[j].x,receipts[j].y)
        var span:=108.+float(turn)*21.
        var port:=sun_pos+CORONA_UP*s*(part*31.+3.)+CORONA_AXIS*(22.*turn-27.)
        var path:=hit-port
        var v:=path.normalized().orthogonal()*s
        var start:=port
        var top:=port+path*.18+v*span*.9
        var arc:=hit-path*.4+v*span*.58
        var tip:=hit+path.normalized()*39.
        var taper:=smoothstep(.057,.315,age)
        var head:=_swing((age+.017)/.125)
        var opacity:=k*(1.-taper)
        _light(port,Vector2(67,44),HONEY if s>0. else SILVER,opacity*.61,-.28)
        _spark(port,15.*opacity,FILM,opacity,-.28)
        _swash(start,top,arc,tip,19.,s>0.,opacity,head,taper,17)
        _silk(start,top,arc,tip,3.1,HONEY if s>0. else ICE,opacity,head,taper,18)
        _spark(start.bezier_interpolate(top,arc,tip,head),12.,FILM,opacity,.45)
    if split_age>.324:
        var life:=clampf((split_age-.324)/.95,0.,1.)
        for j in 71:
            var dt:=life-.721*_seed(j+7)
            if dt<=0. or dt>.44:continue
            var side:=1. if j%2 else -1.
            var lum:=k*_air(dt,0.,.053,.201,.413)
            var across:=_seed(j+257)*2.-1.
            var rim:=sun_pos+CORONA_AXIS*(across*102.+18.*part*side)
            rim+=CORONA_UP*side*(part*29.+_seed(j+7)*83.*sqrt(1.-across*across))
            var wind:=Vector2(115.+119.*_seed(j+84),-76.*side-44.+211.*dt)
            var chip:=rim+wind*dt
            if j%5==0:_spark(chip,3.2+5.4*_seed(18+j),HONEY,lum,1.7*dt)
            else:_fleck(chip,wind.normalized()*(2.+7.*_seed(j+224)),2.11,Color(FILM,lum),Color(SUN,.38*lum))
    # Downstream wind is independent of the hits. Each mote has one lifetime.
    _embers(t*.82,sun_pos+Vector2(-95.,66.),Vector2(580.,213.),k*lifted*.64,25,FILM)

