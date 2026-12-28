extends "res://Liubai/scenes/river_pen.gd"
## Hand-built silhouettes, a waterline, and two leaves turning on separate hinges.
## Sky and gate vanish first, while reflected light outlives them.
func _wash(y:float,r:float,col:Color,k:float) -> void:
    _plane(Vector2(-620,y-r),Vector2(1900,y-r),Vector2(1900,y),Vector2(-620,y),Color(col,0),Color(col,k))
    _plane(Vector2(-620,y),Vector2(1900,y),Vector2(1900,y+r),Vector2(-620,y+r),Color(col,k),Color(col,0))

func _tower(x:float,bottom:float,h:float,r:float,m:Color,k:float,t:float) -> void:
    var y:=bottom-h
    var a:=Vector2(x-r,y)
    var b:=Vector2(x+r,y)
    var head:=Vector2(x,y-r*2.56)
    _plane(a,b,Vector2(x+r,bottom),Vector2(x-r,bottom),Color(m,k),Color(m,k*.26))
    _facet(a-Vector2(r*.35,0),head,b+Vector2(r*.35,0),Color(m,k),Color(m,k),Color(m,k))
    _reed(a,head,1.45,FILM,.70*k)
    _reed(a,Vector2(x-r,bottom),1.35,PEACH,.73*k,.22)
    _reed(head+Vector2(0,3),head-Vector2(0,r*1.58),1.,FILM,k,.14)
    for i in 3:
        var p:=a+Vector2(.62*r,18.+i*h*.218)
        var lit:=smoothstep(.13+i*.047,.25+i*.047,t)*k
        _light(p,Vector2(r*.64,11),SUN,lit*.35)
        _pool(p,Vector2(1.35,4),Color(FILM,lit),Color(SUN,lit),.0,8)

func _bluffs(c:Vector2,spread:float,scale:float,drift:float,dark:Color,light:Color,k:float) -> void:
    var last:=Vector2(c.x-spread,c.y)
    var n:=50
    for i in n+1:
        var u:=float(i)/n
        var x:=u*2.-1.
        var hill:=absf(x)*.66+.15+.12*sin(x*22.)+.078*sin(x*38.+1.)+.19*_seed(41+i)
        var p:=c+Vector2(x*spread+drift,-scale*hill)
        if i:
            var under:=Color(dark,k*.22)
            _plane(last,p,Vector2(p.x,c.y+24),Vector2(last.x,c.y+24),Color(dark,k),under)
            _facet(last,p,Vector2(last.x-27.,c.y+13.),Color(light,k*.29),Color(light,k*.07),Color(dark,0.))
        last=p

func _bridge(mid:Vector2,height:float,length:float,ink:Color,line:Color,k:float) -> void:
    var w:=length*.16667
    for i in 6:
        var a:=mid+Vector2((i-3)*w,0)
        var b:=a+Vector2(w,0)
        var h:=height-7.*absf(i-2.5)
        var d:=Vector2(0,h)
        _pane(a,a.lerp(b,.333),a.lerp(b,.667),b,
            a+d,a-Vector2(0,h*.17),b-Vector2(0,h*.17),b+d,Color(ink,k),Color(ink,k*.92),18)
        _plane(a+d-Vector2(3.,h),a+d+Vector2(3.,-h),a+d+Vector2(3.,13),a+d+Vector2(-3.,13),Color(ink,k),Color(ink,k*.18))
        _reed(a,b,1.35,line,k,.46)
        _pool(a-Vector2(0,4),Vector2(1.7,3.),Color(FILM,.92*k),Color(line,k*.53),0.,6)

func _shimmer(c:Vector2,w:float,h:float,k:float,t:float,light:Color) -> void:
    if k<.005:return
    _light(c+Vector2(0,h*.31),Vector2(w*.67,h*.89),light,.29*k)
    for i in 46:
        var q:=fposmod(_seed(i+1)+t*(.21+.16*_seed(i-7)),1.)
        var a:=k*_seed(i+13)*sin(q*PI)
        var p:=c+Vector2((.3+.71*q)*w*(2.*_seed(i+71)-1.)+8.*sin(t*6.+i),h*q)
        var spread:=Vector2(4.+(h*.4+7.)*_seed(i-16),.62*cos(t*9.+i))
        _reed(p-spread,p+spread,.6+1.9*_seed(i+44),FILM.lerp(light,q),a,.51)

func _twilight(t:float,k:float,x:float,night:bool) -> void:
    var coral:=Color("faa77e") if not night else Color("9ea6e0")
    var floor_line:=Vector2(x,438.)
    _wash(255.,408.,ABYSS,k*.88)
    _light(floor_line-Vector2(0,157),Vector2(712,355),VIOLET,.52*k)
    _light(floor_line-Vector2(0,66),Vector2(564,250),coral,.66*k)
    _bluffs(floor_line,805.,202.,-18.*t,Color("3b3a67"),coral,.78*k)
    _bridge(floor_line+Vector2(-27,-93),79.,512.,Color("595178"),FILM,.84*k)
    for side:float in [-1.,1.]:
        var v:=floor_line+Vector2(232.*side,-20.)
        _tower(v.x,v.y,144.,19.,BLUE,k,t)
        _tower(v.x+side*36.,v.y+6.,103.,13.,DUSK,.89*k,t)
    _bluffs(floor_line+Vector2(0,24),941.,130.,22.*t,BLUEBLACK,VIOLET,.91*k)
    _wash(491,71,INKBLUE,k*.88)
    _shimmer(Vector2(x,440),123.,92.,k,t,coral)

func _gate(side:float,x:float,width:float,openness:float,k:float) -> void:
    # The lintel, cross-braces and gilded handles share the change of perspective.
    var foot := Vector2(x+side*(width+37.*openness),517.+52.*openness)
    var summit := Vector2(x+side*(width+37.*openness),-22.-140.*openness)
    var fixed := Vector2(x+side*535,508.)
    var high := Vector2(fixed.x,-40.)
    for i in 8:
        var u:=i/8.
        var v:=(i+1)/8.
        var top_l:=summit.lerp(high,u)
        var base_l:=foot.lerp(fixed,u)
        var m:=BLUEBLACK.lerp(DUSK,.18+_seed(i)*.3)
        _plane(top_l,summit.lerp(high,v),foot.lerp(fixed,v),base_l,
            Color(m,k*(1.-.45*u)),Color(ABYSS,k*(1.-u*.86)))
        _reed(top_l,base_l,2.4,ABYSS,k*(1.-u))
        _reed(top_l+Vector2(5.*side,0),base_l+Vector2(5.*side,0),1.35,TINT,k*(1.-u)*.31)
    for i in 2:
        var u:=.34+i*.43
        var a:=summit.lerp(foot,u)
        var b:=high.lerp(fixed,u)
        var v:=Vector2(0,17.+openness*4.)
        _plane(a-v,b-v*.6,b+v*.6,a+v,Color(ABYSS,.91*k),Color(BLUE,.54*k))
        _reed(a-v,b-v*.6,1.9,SUN,.77*k,.12)
        for j in 4:
            var p:=a.lerp(b,.07+j*.17)
            _pool(p,Vector2(5,7),Color(SUN,.74*k),Color(ABYSS,k),0.,6)
    _light(foot.lerp(summit,.44),Vector2(76,377),SUN,.42*k)
    _reed(summit,foot,11.,PEACH,k,.69)
    _silk(summit,summit.lerp(foot,.3),summit.lerp(foot,.7),foot,4.5,HONEY,k)
    _spark(foot.lerp(summit,.42),31.,HONEY,.9*k,PI*.25)

func _dawn(t:float,k:float,x:float) -> void:
    var swing:=smoothstep(.133,.75,t)
    var aperture:=.6+3.*smoothstep(.0,.14,t)+428.*swing
    var center:=Vector2(x,381.-106.*swing)
    _twilight(t,k,x,false)
    _light(center,Vector2(476,282),PEACH,.88*k)
    _light(center,Vector2(220,188),SUN,.91*k)
    _round(center,24.+46.*swing,Color(PEARL,k),Color(FILM,k),62)
    var gate_k:=k*(1.-smoothstep(.52,.98,t))
    for s:float in [-1.,1.]:
        _gate(s,x,aperture,swing,gate_k)
    var bloom:=_beat(t,.16,.416,.93)*k
    _light(center,Vector2(49.+432.*swing,138.),SUN,bloom*.66)
    _light(center,Vector2(22.+73.*swing,491.),PEARL,bloom*.78)
    for i in 13:
        var u:=_seed(i)
        var length:=133.+314.*_seed(i+235)
        var tip:=center+Vector2.from_angle((u-.5)*3.69-.5*PI)*length
        _facet(center+Vector2(-33,0),tip,center+Vector2(33,0),
            Color(FILM,.36*bloom),Color(FILM,0.),Color(FILM,.43*bloom))
    var horizon:=Vector2(x,433.)
    for j in 5:
        var z:=_seed(j+55)
        var reach:=Vector2((z-.51)*1106.,101.+z*24.)
        _facet(horizon-Vector2(aperture*.45,0),horizon+reach,horizon+Vector2(aperture*.45,0),
            Color(SUN,k*.21),Color(PEARL,0.),Color(FILM,k*.21))
    _embers(t,Vector2(x,388.),Vector2(670.*swing,304.),bloom,47,SUN)
    _shimmer(horizon,99.+96.*swing,119.,k,t,FILM)
    _reed(center-Vector2(700.*swing,0),center+Vector2(700.*swing,0),4.,PEARL,bloom,.5)
    _spark(center,112.*bloom,HONEY,bloom,.028)
