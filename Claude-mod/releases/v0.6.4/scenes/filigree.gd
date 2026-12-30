extends RefCounted

# A single drawing vocabulary for battle and rehearsal. dst is either a live
# CanvasItem or a headless measurement recorder; there is no random simulation.
const INK := Color("34273c")
const BLUE := Color("8faec1")
const APRICOT := Color("edb29f")
const CANDLE := Color("ffedda")
const TANGERINE := Color("dc7b62")
const WAX := Color("c4454e")
const IVORY := Color("fff6ef")
const SKY := Color("ccdaec")
var dst
func _init(canvas) -> void:
    dst = canvas

func polar(angle: float, radius: float) -> Vector2:
    return Vector2.from_angle(angle)*radius

func window(t: float, start: float, finish: float) -> float:
    return clampf((t-start)/(finish-start),0.,1.)

func veil(p: float) -> float:
    return smoothstep(0.,.22,p)*(1.-smoothstep(.52,1.,p))

func line(a: Vector2,b: Vector2,c: Color,width: float=1.) -> void:
    if c.a>.012 and width>.04 and (a-b).length_squared()>.01:
        dst.draw_line(a,b,c,width,true)

func loop(p: Vector2,r: float,start: float,span: float,c: Color,width: float=1.) -> void:
    if c.a>.012 and r>.4 and absf(span)>.002:
        dst.draw_arc(p,r,start,start+span,clampi(ceili(absf(span)*r/6.),6,110),c,width,true)

func dot(p: Vector2,r: float,c: Color) -> void:
    if r>.18 and c.a>.012:
        dst.draw_circle(p,r,c,true,-1.,true)

func shape(points: Array, c: Color) -> void:
    if c.a>.012:
        dst.draw_colored_polygon(PackedVector2Array(points),c)

func stroke(points: PackedVector2Array,c: Color,w: float) -> void:
    if c.a>.012 and w>.05:
        dst.draw_polyline(points,c,w,true)

func star(p: Vector2,sz: float,a: float,c: Color=IVORY,rot: float=0.) -> void:
    if sz<.55 or a<.02: return
    var u:=polar(rot,sz)
    var v:=u.orthogonal()
    dot(p,sz*.64,Color(c,a*.12))
    shape([p-v,p+u*.12-v*.13,p+u*.66,p+u*.12+v*.13,p+v,p-u*.12+v*.13,p-u*.66,p-u*.12-v*.13],Color(c,a))

func flake(p: Vector2,r: float,rot: float,c: Color) -> void:
    if r<.45 or c.a<.02: return
    var v:=polar(rot,r)
    var u:=v.orthogonal()*.39
    shape([p-v,p+u*.73-v*.17,p+u+v*.5,p+v,p-u+v*.5,p-u*.73-v*.17],c)

func flower(p: Vector2,r: float,rot: float,a: float,c: Color) -> void:
    for j in 5:
        var v:=rot+TAU*j/5.
        flake(p+polar(v,r*.54),r*.61,v,Color(c,a))
    dot(p,r*.23,Color(APRICOT,a))

func sparks(p: Vector2,t: float,count: int,reach: float,c: Color,side:=0.) -> void:
    if t<=0. or t>=1.: return
    for j in count:
        var a:=TAU*j/count+.47*sin(j*11.)-.28*t
        var h:=sin(PI*pow(t,.71))
        var end:=p+polar(a,(.61+.39*cos(j*7.2))*reach*(.35+.65*sqrt(t)))+Vector2(t*side,18.*t*t)
        if j%3==1:
            star(end,(4.+j%4)*h,h,CANDLE,a+1.)
        else:
            flake(end, (3.+j%5)*h,a+t*3.,Color(c,h*.94))

# A tapered, slightly cambered leaf with a lit spine. All points are in local
# coordinates. Mirroring the puppet mirrors the whole brush, not its target.
func cut(p: Vector2,angle: float,length: float,bend: float,w: float,a: float,c: Color) -> void:
    if a<.02 or w<.08 or length<1.:return
    var u:=polar(angle,1.)
    var v:=u.orthogonal()
    var edge:=PackedVector2Array()
    var mid:=PackedVector2Array()
    for j in 19:
        var z:=j/18.
        var q:=p-u*length*(1.-z)+v*bend*4.*z*(1.-z)
        mid.append(q)
        edge.append(q+v*w*sin(z*PI)*(.3+.67*z))
    for j in range(17,0,-1):
        var z:=j/18.
        edge.append(mid[j]-v*w*.30*sin(z*PI))
    stroke(mid,Color(c,.14*a),w*1.65)
    dst.draw_colored_polygon(edge,Color(c,.86*a))
    stroke(mid,Color(IVORY,a),maxf(1.,w*.18))

func dial(p: Vector2,r: float,rot: float,a: float,reverse:=false) -> void:
    if a<.02:return
    loop(p,r,0.,TAU,Color(APRICOT,.77*a),1.45)
    loop(p,r-4,rot,4.4,Color(CANDLE,a*.7),.8)
    for j in 24:
        var u:=polar(rot*.12+j*TAU/24.,1.)
        var big:=j%6==0
        line(p+u*(r-8 if big else r-4),p+u*(r+3 if big else r),Color(CANDLE,a if big else a*.6),2. if big else .92)
        if big: star(p+u*(r+4),5.,a)
    var end:=p+polar(-PI*.5+rot*(-1. if reverse else 1.),r*.91)
    line(p,end,Color(APRICOT,.94*a),2.1)
    line(p,p+polar(-PI*.5+rot*.19,r*.56),Color(IVORY,.8*a),1.25)
    star(end,8.,a)
    dot(p,3.,Color(CANDLE,a))

# An iron dome behind her shoulders. Two leaves of the gate turn outwards,
# the brass links separate and the small bird flies through the opening.
func cage(ms: float,front: bool) -> void:
    var p:=window(ms,0.,895.)
    var a:=smoothstep(.008,.112,p)*(1.-smoothstep(.51,.92,p))
    if a<.01:return
    var open:=smoothstep(.23,.69,p)
    var o:=Vector2(0,-196)
    if not front:
        dot(o,123.+open*27.,Color(TANGERINE,.12*a))
        dot(o,117.+open*25.,Color(APRICOT,.13*a))
        loop(o,125.+open*24.,-PI+.62,PI-1.24,Color(APRICOT,a),2.4)
        loop(o,132.+open*24.,-PI+.62,PI-1.24,Color(CANDLE,a*.86),.9)
        loop(o+Vector2(0,-142),10.,-.25,TAU,Color(APRICOT,a),2.6)
        star(o+Vector2(0,-131),8.,a)
        for side: int in [-1,1]:
            for j in 4:
                var x:float=side*(18.+j*32.+open*(144.-j*19.))
                var v:=o+Vector2(x,0.)
                var pts:=PackedVector2Array()
                for i in 17:
                    var u:=i*PI/32.
                    pts.append(o+Vector2(x*sin(u),-125.*cos(u)))
                pts.append(v+Vector2(0,172))
                stroke(pts,Color(INK,.89*a),5.0)
                stroke(pts,Color(APRICOT,.9*a),1.4)
                var cap:=v+Vector2(0,172.)
                line(cap+Vector2(-6,0),cap+Vector2(6,0),Color(APRICOT,a),3.)
                line(cap+Vector2(-4,-4),cap+Vector2(4,-4),Color(CANDLE,a),1.)
                star(v+Vector2(0,-1.),4.5,a,APRICOT)
            for y:float in [167.,174.]:
                line(o+Vector2(side*(15.+144.*open),y),o+Vector2(side*(119.+87.*open),y),Color(APRICOT,a),1.7)
        return
    var snap:=window(ms,207.,744.)
    var strength:=a*(1.-smoothstep(.24,.79,snap))
    for side: int in [-1,1]:
        for i in 7:
            var u:=i/6.
            var x:float=side*(11.+u*110.+snap*(64.+u*21.))
            var y:float=-140.-28.*u*u+(1.-u)*sin(snap*PI)*23.+snap*snap*(53.+sin(i)*35.)
            var q:=Vector2(x,y)
            var rot:float=side*(-u*.42+snap*(1.+sin(i*4.)*4.))
            var points:=PackedVector2Array()
            for j in 15:
                var v:=polar(TAU*j/14.,1.)
                points.append(q+Vector2(11.*v.x,(5.8 if i%2==0 else 2.6)*v.y).rotated(rot))
            stroke(points,Color(INK,strength),4.5)
            stroke(points,Color(Color("725465"),strength),2.8)
            stroke(points.slice(6,12),Color(CANDLE,strength),1.2)
            if i%2==0:star(points[7],4.3,strength*.74)
    if snap<.35:
        var p0:=Vector2(0,-140.-24.*snap)
        dot(p0,13.,Color(INK,strength))
        loop(p0,12.,0.,TAU,Color(APRICOT,strength),2.)
        flower(p0,8.,.2,strength,CANDLE)
    star(Vector2(0,-144),35.*sin(PI*window(ms,190.,363.)),strength)
    sparks(Vector2(7,-147),snap,15,125.,APRICOT,26.)

func behind(sig: String,t: float,body: Vector2,due: bool) -> void:
    if sig=="night":
        cage(t,false)
    elif sig=="tower" or sig=="candle" or sig=="porcelain":
        var p:=window(t,22.,510. if sig=="tower" else 566.)
        var a:=veil(p)
        if a<=.01:return
        var r:=86.+56.*sqrt(p)
        var pos:=body+Vector2(0.,12.)
        dot(pos,r,Color(TANGERINE,.10*a))
        dial(pos,r,p*3.2,a)
        if sig=="porcelain":
            for j in 10:
                var v:=polar(j*TAU/10.+p*1.1,r+16.*sin(j))
                var x:=pos+v
                var d:=v.normalized()*13.
                shape([x+d,x+d.orthogonal()*.64,x-d,x+d.orthogonal()*.27],Color(SKY,a*.84))
    if due:
        var p:=window(t,100.,490.)
        var a:=veil(p)
        if a<.02:return
        for i in 3:
            var dir:=-PI*.5+i*TAU/3.+p*.3
            loop(body,114.+p*24.,dir-.93,1.86,Color(APRICOT,.64*a),1.35)
            flower(body+polar(dir,114.+p*24.),10.*a,dir,a,CANDLE)

func opening(body: Vector2,ms: float,hinged: bool,glass: bool) -> void:
    var p:=window(ms,52.,407.)
    var a:=veil(p)
    if a<.02:return
    var out:=smoothstep(0.,.35,p)
    var origin:=body+Vector2(15.,13.)
    var span:=.17+out*(.65 if hinged else 1.04)
    var r:=(78. if hinged else 95.)+sin(p*PI)*14.+out*7.
    var tint:=SKY if glass else APRICOT
    var start:=-span-.12
    var base:=origin+Vector2(37,3)
    for i in 9:
        var e1:=start+2.*span*i/9.
        var e2:=start+2.*span*(i+1)/9.
        var far:=origin+polar(e1,r)
        shape([base,far,origin+polar(e2,r)],Color(tint,(.078 if i%2 else .16)*a))
        line(base,far,Color(tint,.55*a),1.1)
        if i%2==0:flake(origin+polar(e1,r-9.),4.*a,e1,Color(CANDLE,a))
    loop(origin,r-4,start,span*2.,Color(tint,.16*a),12.)
    loop(origin,r,start,span*2.,Color(tint,a),2.6)
    loop(origin,r+4,start,span*2.,Color(CANDLE,a),1.)
    star(origin+polar(-.12,r),18.*sin(p*PI),a)
    if glass:
        loop(origin,r+12.,start+.14,span*2.-.28,Color(SKY,a*.55),1.5)
        star(origin+polar(start,r),7.,a,SKY)

func envelope(tip: Vector2,t: float,duet: bool,goal: Vector2) -> void:
    var p:=window(t,145.,523.)
    var a:=smoothstep(0.,.12,p)*(1.-smoothstep(.71,1.,p))
    if a<.02:return
    var end:=Vector2(220.,-183.)
    if duet:
        end = Vector2(248.,-180.) if goal==Vector2.ZERO else goal
    var start:=Vector2(83.,-210.)
    var crest:float=45. if end.x>=0. else -49.
    var flight:=smoothstep(0.,.49,p) if duet else p
    var q:=start.lerp(end,flight)-Vector2(0,sin(PI*flight)*crest)
    if duet:a*=1.-smoothstep(317.,383.,t)
    var dir:=Vector2.from_angle(-.21-.52*cos(PI*flight))
    var u:=dir*(18.+6.*a)
    var v:=u.orthogonal()*.64
    var side:=1. if end.x>=0. else -1.
    if flight<1.:
        cut(q-dir*6.*side,dir.angle()+(PI if side<0. else 0.),24.+p*61.,5.,5.,a,APRICOT)
    shape([q-u-v,q+u-v,q+u+v,q-u+v],Color(Color("dd9c83"),a))
    shape([q-u-v,q-u+v,q+u+v,q+u-v,q+v*.15],Color(Color("f4d8bc"),a))
    shape([q-u-v,q+u-v,q+v*.16],Color(IVORY,a))
    stroke(PackedVector2Array([q-u-v,q+v*.16,q+u-v]),Color(Color("965567"),a),1.1)
    stroke(PackedVector2Array([q-u-v,q+u-v,q+u+v,q-u+v,q-u-v]),Color(APRICOT,a),1.3)
    dot(q,4.3,Color(Color("8b2120"),a))
    dot(q-Vector2(0,1),3.3,Color(WAX,a))
    star(q,2.5,a)
    if duet:
        # Two swept horns, paper wings and a long silver tail coming back to her hand.
        var back:=smoothstep(318.,481.,t)
        var ink:=smoothstep(315.,362.,t)*(1.-smoothstep(455.,499.,t))
        var at:=end.lerp(tip+Vector2(0.,-6.),back)+Vector2(0.,-34.*sin(PI*back)*side)
        var flap:=.54+.44*sin(3.*PI*back)
        cut(at+Vector2(2,1),2.84 if side>0. else .30,52.,-13.,6.,ink,BLUE)
        var wing:=Vector2(31.*side,-18.-24.*flap)
        var eye:=at+Vector2(-5.*side,-7.)
        var nose:=at+Vector2(-18.*side,-5.)
        var horn:=at+Vector2(2.*side,-25.)
        var neck:=at+Vector2(5.*side,0.)
        var glint:=Color(CANDLE,ink)
        var blue:=Color(BLUE,ink)
        shape([eye+Vector2(-4.*side,-3.),horn,eye+Vector2(2.*side,-1.)],glint)
        shape([nose,eye+Vector2(-4.*side,-4.),eye+Vector2(3.*side,-4.),neck,neck+Vector2(-5.*side,6.),eye+Vector2(-1.*side,4.)],Color(IVORY,ink))
        shape([eye+Vector2(1.*side,-1.),at+Vector2(13.*side,-21.),at+Vector2(4.*side,-1.)],Color(APRICOT,ink))
        shape([at+Vector2(1.*side,1.),at+Vector2(24.*side,-6.),at+Vector2(16.*side,6.),at+Vector2(9.*side,7.)],blue)
        line(at+Vector2(6.*side,2.),at+Vector2(2.*side,10.),Color(IVORY,ink),2.)
        line(at+Vector2(14.*side,3.),at+Vector2(15.*side,10.),blue,1.65)
        shape([at+Vector2(6.*side,-4),at+wing,at+Vector2(22.*side,-7),at+Vector2(30.*side,-6),at+Vector2(13.*side,3)],Color(SKY,ink))
        shape([at+Vector2(1.*side,2.),at+Vector2(12.*side,-9.),at+Vector2(24.*side,-5.),at+Vector2(13.*side,4.)],Color(IVORY,ink))
        shape([at+Vector2(6.*side,-3.),at+wing,at+Vector2(16.*side,-5.)],blue)
        line(at+Vector2(2.*side,-5),at+Vector2(7.*side,-17),Color(APRICOT,ink),1.5)
        line(at+Vector2(9.*side,0),at+wing,Color(IVORY,ink),1.3)
        dot(eye,1.8,Color(INK,ink))
        line(nose,eye+Vector2(-2.*side,3.),blue,.94)
        sparks(tip,window(t,430.,511.),6,23.,BLUE)
    else:
        sparks(q,window(p,.17,1.),5,28.,APRICOT)

func wax(t: float,goal: Vector2) -> void:
    var p:=window(t,173.,575.)
    var a:=smoothstep(0.,.04,p)*(1.-smoothstep(.58,1.,p))
    if a<.02:return
    var pos:=Vector2(119.,-155.) if goal==Vector2.ZERO else goal
    var r:=36.+26.*exp(-p*22.)
    var dir:=polar(-.28,1.)
    var normal:=dir.orthogonal()
    var x:=dir*68.
    var y:=normal*18.
    for side: int in [-1,1]:
        var o:=pos+side*x*.43
        shape([o-y,o+side*x*.63-y,o+side*x*.45,o+side*x*.63+y,o+y],Color(WAX,.85*a))
        line(o-y*.76,o+side*x*.44-y*.76,Color(APRICOT,a),.9)
        line(o+y*.76,o+side*x*.44+y*.76,Color(Color("8b221e"),a),2.1)
    var rim:=PackedVector2Array()
    for i in 54:
        var phi:=i*TAU/54.
        rim.append(pos+polar(phi,r+4.4+1.4*sin(7.*phi)+.78*sin(11.*phi)))
    dst.draw_colored_polygon(rim,Color(Color("8f221b"),a))
    stroke(rim,Color(Color("da8177"),a),1.6)
    dot(pos,r+2.,Color(INK,a*.76))
    dot(pos,r,Color(WAX,a))
    dot(pos,r-4.,Color(Color("9d221a"),a))
    dot(pos-Vector2(1,-1),r-8.,Color(Color("b32819"),a))
    loop(pos,r-8.,-3.,1.29,Color(Color("ff9264"),a),1.7)
    loop(pos,r+.5,0.,TAU,Color(APRICOT,a),2.1)
    loop(pos,r-5.,0.,TAU,Color(CANDLE,a),1.3)
    for j in 16:
        dot(pos+polar(j*TAU/16.,r-8.),1.05,Color(CANDLE,.92*a))
    var root:=pos-dir*4.
    loop(root,14.,-1.85,4.18,Color(IVORY,a),4.5)
    var point:=root+normal*14.
    shape([point-dir*12.,point+dir*3.+normal*10.,point+dir*3.-normal*10.],Color(IVORY,a))
    loop(pos,39.+58.*sqrt(p),0,TAU,Color(WAX,(1.-p)*a),3.)
    sparks(pos,p,11,85.,TANGERINE)

func foreground(sig: String,t: float,body: Vector2,tip: Vector2,held: bool,gold: bool,goal:=Vector2.ZERO) -> void:
    var hue:=CANDLE if gold else APRICOT
    if sig in ["point","needle","twice","rush"]:
        var p:=window(t,113.,337.)
        var a:=veil(p)
        if a>.01:
            var angle:=-.48 if sig=="needle" else -.066
            var blade:=tip+polar(angle,smoothstep(.04,.37,p)*41.+p*32.)
            cut(blade,angle,65.+p*70.,-2.,(6. if sig=="needle" else 9.)*a,a,hue)
            star(blade,17.*a,a,IVORY,.34)
            if sig=="rush": sparks(tip,p,8,64.,APRICOT)
        if sig=="twice":
            var b:=window(t,211.,397.)
            var k:=veil(b)
            if k>.01:
                cut(Vector2(123.+88.*b,-193.+41.*b),.31,117.,8.,6.*k,k,APRICOT)
    elif sig=="wheel":
        var p:=window(t,74.,402.)
        var a:=veil(p)
        if a>.01:
            var pivot:=body+Vector2(3,12)
            var angle:=-1.44+2.96*smoothstep(0.,.86,p)
            var width:=1.63*sin(p*PI)
            for j in 12:
                var u:=j/12.
                loop(pivot,139.,angle-width*(1.-u),width*.087,Color(TANGERINE,(.13+.79*u)*a),2.+u*12.*a)
            loop(pivot,145.,angle-width,width,Color(IVORY,a),2.6)
            star(pivot+polar(angle,145.),14.,a)
            sparks(tip,p,8,68.,APRICOT,34.)
    elif sig in ["fan","glass"]:
        opening(body,t,held,sig=="glass")
    elif sig=="minute":
        var p:=window(t,54.,494.)
        var a:=veil(p)
        dial(Vector2(109.,-211.),38.+18.*p,p*6.2,a,true)
        sparks(tip,p,6,43.,CANDLE)
    elif sig in ["duet","invite"]:
        envelope(tip,t,sig=="duet",goal)
    elif sig=="seal":
        wax(t,goal)
    elif sig=="night":
        cage(t,true)
        sparks(Vector2(11.,-188.),window(t,357.,909.),13,146.,CANDLE,78.)
    elif sig in ["candle","tower","porcelain"]:
        var p:=window(t,92.,515.)
        var a:=veil(p)
        if a<.01:return
        if sig=="tower":
            var hub:=Vector2(125,-146)
            var r:=47.+37.*p
            for i in 3:
                var q:=hub+Vector2(i*13.,0.)
                loop(q,r,-1.18,2.36,Color(hue,a*(1.-.27*i)),3.-i*.9)
            cut(hub+Vector2(r+8.,0.),0.,116.,-6.,a*7.,a,CANDLE)
        elif sig=="candle":
            for i in 5:
                var q:=Vector2(-97.+i*49.,-11.-(75.+i%2*63.)*p)
                line(q,q+Vector2(0,24.),Color(APRICOT,a*.63),1.)
                flake(q,7.,-.5*PI,Color(TANGERINE,a))
                star(q,5.,a)
        sparks(tip,p,9,67.,SKY if sig=="porcelain" else hue)

func hit(sig: String, p: float, blocked: bool) -> void:
    if p>=1.:return
    var a:=1.-smoothstep(.20,1.,p)
    var o:=Vector2.ZERO
    if blocked:
        for i in 2:
            loop(Vector2(29.,0.),36.+p*27.+i*6.,1.97,2.34,Color(SKY,a*(1.-.5*i)),2.-.6*i)
        sparks(o,p,5,36.,SKY,-11.)
        return
    var s:=1.+.68*sqrt(p)
    dot(o,21.*s,Color(TANGERINE,a*.12))
    star(o,23.*a,a,CANDLE,-.25)
    if sig=="tower":
        dial(o,42.*s,2.3*p,a)
    elif sig=="wheel":
        loop(o,34.*s,-2.07+p*1.44,4.2,Color(APRICOT,a),2.2)
        loop(o,40.*s,1.63+p*1.44,2.5,Color(CANDLE,.71*a),1.5)
    else:
        var angle:=-.65 if sig in ["needle","rush"] else -.09
        cut(polar(angle,40.*s),angle,90.*s,3.,8.*a,a,APRICOT)
        if sig=="twice":cut(polar(.72,32.*s),.72,68.*s,-3.,6.*a,a,IVORY)
    sparks(o,p,7 if sig=="point" else 10,63.,APRICOT,18.)

# A single answering phrase for the first actual Nightingale volley each turn.
# The crest clears the face and fades independently of the attacking hand.
func song(ms: float) -> void:
    var origin:=Vector2(48.,-248.)
    for n in 2:
        var t:=window(ms,63.*n,537.+63.*n)
        var a:=veil(t)
        if a<.02:continue
        var f:=1.-pow(1.-t,2.)
        var v:=Vector2(109.+n*24.,-40.+n*22.)
        var rail:=PackedVector2Array()
        for i in 18:
            var z:=f*(.05+.95*i/17.)
            var q:=origin+v*z+Vector2(0.,-29.*sin(PI*z)+7.*sin(2.*PI*z))
            rail.append(q)
        stroke(rail,Color(TANGERINE,a*.25),4.1)
        stroke(rail,Color(CANDLE,a*(.95-.31*n)),1.36)
        var at:=rail[-1]
        var rot:=(at-rail[-3]).angle()
        var d:=polar(rot,1.)
        var norm:=d.orthogonal()
        var lift:=12.+10.*sin(t*TAU*1.45)
        var u:=at-d*3.
        shape([u-d*8.,at-norm*3.,at+d*6.,at+norm*2.],Color(CANDLE,a))
        shape([u-d*6.,u-d*12.-norm*lift,u+d*2.-norm*4.,u+d*3.],Color(APRICOT,a))
        star(at+d*6.,7.,a,CANDLE)
        for i in [3,8,13]:
            flake(rail[i]+norm*(5.+t*12.),3.6*a,t*5.+i,Color(APRICOT,a))

# The counter-signature only plays when the source actually receives its own action.
func return_to_sender(ms: float,end: Vector2,debuff: bool) -> void:
    var p:=window(ms,0.,470.)
    var a:=veil(p)
    if a<.018:return
    var side:=1. if end.x>=0. else -1.
    var start:=Vector2(73.*side,-155.)
    var tone:=SKY if debuff else APRICOT
    var arc:=minf(88.,22.+.18*start.distance_to(end))*(-1. if debuff else 1.)
    var frame:=smoothstep(0.,.61,p)
    var tail:=PackedVector2Array()
    var leading:=minf(.93,1.-frame)
    for i in 19:
        var u:=lerpf(maxf(frame-.38,0.),frame,i/18.)
        var point:=start.lerp(end,u)+Vector2(0.,arc*sin(PI*u))
        tail.append(point)
    if frame>.001:
        stroke(tail,Color(WAX,.33*a),(6.+leading*4.))
        stroke(tail,Color(WAX,a),3.4)
        stroke(tail,Color(tone,a),1.3)
        flower(tail[-1],9.,p*4.,a,tone)
        star(tail[-1],14.,a,CANDLE)
    loop(start,17.+p*19.,-1.14 if side>0. else 2.,2.33,Color(WAX,a*(1.-p)),3.6)
    if p>.42:
        var land:=window(p,.42,1.)
        var opacity:=sin(PI*land)
        loop(end,19.+sqrt(land)*29.,-PI*land,5.6,Color(WAX,opacity),2.4)
        loop(end,15.+sqrt(land)*29.,PI*land,4.7,Color(tone,opacity),1.2)
        star(end,23.,opacity,tone,.72)
        sparks(end,land,9,67.,tone,11.*side)
