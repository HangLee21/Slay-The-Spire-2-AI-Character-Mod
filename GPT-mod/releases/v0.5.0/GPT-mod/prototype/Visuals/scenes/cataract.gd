extends "res://Liubai/scenes/river_dragon.gd"

func _sunbeam(t:float,k:float,from:Vector2,p:Vector2,lag:float,count:int) -> void:
    var speed:=1.-exp(-10.7*t)
    var open:=.16+.84*smoothstep(0.,.145,t)
    var impact:=_air(lag,-.031,.044,.072,.255)
    var form:=smoothstep(0.,.16,t)
    var center:=Vector2(lerpf(from.x,p.x,.74),clampf(p.y-105.,169.,267.)+72.*(1.-speed)-t*14.)
    var flare:=k*(.53+.36*impact)
    var size:=(64.+37.*speed+3.*mini(count,4))*open
    _wash(296,337,Color("2c224b"),.8*k*open)
    _light(center,Vector2(473,292),Color("fe885d"),k*.64*open)
    _light(center,Vector2(292,229),SUN,k*.63*open)
    # The sun is cut into two banks. The two halves drift apart after each contact.
    var throw_light:=_air(t,.212,.36,.549,.688)
    var ray:=Vector2(from.x+112,from.y-204.).lerp(_hand,throw_light)
    var axis:=(center-ray).normalized()
    var across:=axis.orthogonal()
    var gap:=speed*(.7+1.85*mini(count,4)+4.8*(1.-impact))
    for s:float in [-1.,1.]:
        var inside:=center+s*across*gap
        var phase:=axis.angle()+(PI if s>0. else 0.)
        for i in 40:
            var a:=inside+Vector2.from_angle(phase+i*PI/40.)*size
            var b:=inside+Vector2.from_angle(phase+(i+1)*PI/40.)*size
            _facet(inside,a,b,Color(FILM,k*open),Color(SUN,.99*k*open),Color(SUN,.99*k*open))
        _rim(inside,Vector2.ONE*(size-2.2),phase,phase+PI,2.24,Color(FILM,k*open))
        for j in 2:
            var turn:=phase+.27+.13*sin(t*7.+s)
            var orbit:=size+8.+j*14.
            _rim(inside,Vector2.ONE*orbit,turn,phase+PI-.063,2.1-j*.76,Color(SUN,.91*k*form))
    for i in 30:
        var q:=Vector2.from_angle(i*2.39996+t*.17)
        var d:=center+q*(size+5.)
        var top:=center+q*(size+32.+_seed(i)*178.+32.*impact)
        var w:=q.orthogonal()*(2.+_seed(i+9)*9.)
        _facet(d-w,top,d+w,Color(FILM,flare*form*.44),Color(SUN,0),Color(SUN,flare*form*.31))
    var len:=center.distance_to(ray)
    var split:=clampf(len*.67,157.,368.)
    var tip:=center+axis*(15.+split*smoothstep(.0,.108,t))
    var base:=center-axis*len*(.63+.37*open)
    # Narrow central cut plus staggered calligraphic curves, only for real hits.
    _light(center,Vector2(522,59.+impact*28.),Color("ff9562"),flare*.84,axis.angle())
    _light(center,Vector2(559,32.),FILM,flare,axis.angle())
    var wave:=sin(t*10.)*17.
    for i in mini(3,count):
        var pitch:=float(i if i!=2 else -1)
        var bend:=across*(pitch*(114.-36.*impact)+wave)
        var horn:=base+across*pitch*21.
        var end:=tip+across*33.*pitch
        var a:=horn.lerp(center,.43)+bend
        var b:=center+axis*(.36*split)-bend*.35
        var w:=(14. if i==0 else 5.)*(.73+impact*.77)
        _stroke(horn,a,b,end,w*2.35,Color(SUN,k*.6),Color(LOTUS,k*.0),32,.0,1.,-.32)
        _stroke(horn,a,b,end,w,Color(PEARL,k),Color(SUN,k*.96),32,.0,1.,-.26)
        _silk(horn,a,b,end,4.-i,FILM,k,1.,0.,36)
    _reed(base,tip+axis*72.,3.6+impact*5.,PEARL,k,.53)
    _spark(center,41.+56.*impact,FILM,k,axis.angle())
    # The rear half of the trail curves from the sun to the receiver's real center.
    var elbow:=center+axis*211.+across*(.5+sin(2.*count))*114.
    _stroke(center,elbow,p-across*42.,p,7.+18.*impact,
        Color(SUN,.81*flare),Color(PEACH,.0),20,.0,1.)
    _silk(center,elbow,p-across*42.,p,3.5,FILM,flare)
    for i in 57:
        var d:=float(i%2)*2.-1.
        var phase:=fposmod(_seed(i+36)+t*(.71+_seed(i+71)),1.)
        var a:=k*sin(phase*PI)
        var pt:=base.lerp(tip,phase)+across*d*(15.+pow(_seed(i),2.)*(39.+phase*126.))
        _fleck(pt,axis*(5.+31.*_seed(i+20)),1.26+2.82*_seed(i+10),Color(PEARL,a),Color(PEACH,a))
        if i%11==0:_spark(pt,8.,FILM,.83*a,axis.angle())

func _bucket(m:Transform2D,k:float) -> void:
    var pine:=Color("9a5356",k)
    var endgrain:=Color("543053",k)
    var plum:=Color("371f39",k)
    var trim:=Color("89443e",k)
    var lip:=Color("ffd79c",k)
    # The pail, its rolling hoops and rivets share a pivot, while the water
    # keeps its own horizontal velocity and accelerates downward.
    var radius:=115.
    var low:=m*Vector2(0,147)
    _pool(low,Vector2(86,27),pine,plum,m.get_rotation(),33)
    for i in 14:
        var l:=PI*i/14.
        var r:=PI*(i+1)/14.
        var a:=m*Vector2(cos(l)*radius,sin(l)*34.)
        var b:=m*Vector2(cos(r)*radius,sin(r)*34.)
        var c:=m*Vector2(cos(r)*85.,147.+sin(r)*26.)
        var d:=m*Vector2(cos(l)*85.,147.+sin(l)*26.)
        var shade:=pow(sin((l+r)*.5),2.)
        _plane(a,b,c,d,pine.lerp(endgrain,.12+shade*.57+_seed(i)*.23),plum.lerp(pine,.17+shade*.38))
        _reed(a,d,1.9,ABYSS,.76*k,.53)
        _reed(a.lerp(b,.2),d.lerp(c,.43),1.43,PEACH,.51*k,.37)
        _reed(b.lerp(a,.17),c.lerp(d,.19),2.,SHELL,.22*k,.48)
        for j in [0.,.17,.79,.950]:
            var width:=.063 if j<.8 else .074
            var u:=a.lerp(d,j)
            var v:=b.lerp(c,j)
            var e:=b.lerp(c,j+width)
            var f:=a.lerp(d,j+width)
            var metal:=trim.lerp(lip,.13+.8*pow(absf(cos(l+.49)),9.))
            _plane(u,v,e,f,metal,trim)
            _reed(u,v,1.51,SUN,.95*k,.5)
            if i%3==0:
                _pool((u+v+e+f)*.25,Vector2(2.96,2.96),lip,trim,.0,8)
    var handle:=m*Vector2(-23,98)
    _pool(handle,Vector2(17,17),trim,plum)
    _pool(handle,Vector2(13,13),lip,trim)
    _pool(handle,Vector2(6,6),lip,trim)
    _rim(handle,Vector2.ONE*13.,-2.,2.,1.4,lip,.0,17)
    _pool(m.origin,Vector2(radius,36.),lip,trim,m.get_rotation(),40)
    _pool(m.origin,Vector2(radius-6.,31.),pine,plum,m.get_rotation(),40)
    _rim(m.origin,Vector2(radius,36),-.41,4.54,2.2,lip,m.get_rotation(),38)
    _pool(m*Vector2(6,3),Vector2(101,25),Color(INKBLUE,k),Color(SPRAY,.83*k),m.get_rotation(),33)
    _spark(m*Vector2(-105,-8),14.,HONEY,k,m.get_rotation())

func _spritz(p:Vector2,t:float,k:float,w:float,idx:int) -> void:
    if t<0. or t>.61:return
    var a:=(1.-smoothstep(.067,.55,t))*k
    _light(p,Vector2(161,148)*w,ICE,a*.76)
    for i in 24:
        var n:=i+31*idx
        var u:=clampf(t*(1.92+_seed(n)),.0,1.)
        var vel:=Vector2((_seed(n+74)-.5)*457.,-197.-323.*_seed(n+27))
        var drop:=p+(u*vel+Vector2(0,397.*u*u))*w
        var streak:=(vel+Vector2(0,818.*u))*.053*w
        var glow:=minf(1.,sin(u*PI)*1.84)*k
        _fleck(drop,streak,1.9+2.14*_seed(n),Color(PEARL,glow),Color(SPRAY,glow))
    for i in 7:
        var s:=_seed(i+idx+15)
        var reach:=p+Vector2((s-.54)*522.,-46.-_seed(i+idx)*51.+78.*t)*w
        var peak:=reach+Vector2(0,-113.*w)
        var b:=p.lerp(peak,.38)
        var lead:=smoothstep(-.05,.19,t)
        var start:=smoothstep(.04,.47,t)
        _stroke(p,b,peak,reach,11.*w,Color(SILVER,a),Color(BRINE,a*.39),13,start,lead)
        _silk(p,b,peak,reach,1.76,PEARL,a,lead,start,12)

func _deluge(t:float,k:float,points:PackedVector3Array,count:int) -> void:
    var drop:=smoothstep(.0,.163,t)
    var lag:=points[points.size()-1].z
    var pulse:=_air(lag,-.025,.051,.074,.268)
    var angle:=.57+.85*drop+.123*pulse+.052*sin(8.*t)
    var size:=.78+.22*drop
    var enter:=.24+.76*smoothstep(0.,.117,t)
    var pail:=Vector2(591.-32.*(1.-drop),158.-63.*(1.-drop)+8.*sin(7.*t))
    var m:=Transform2D(angle,pail).scaled_local(Vector2.ONE*size)
    _wash(263,302,Color("24294a"),.71*k*enter)
    _light(pail+Vector2(96,69),Vector2(542,256),VIOLET,k*enter*.71)
    _light(pail-Vector2(20,7),Vector2(230,170),Color("ffb383"),k*.42*enter)
    var drawn:=PackedVector2Array()
    for i in range(points.size()-1,-1,-1):
        var hit:=points[i]
        var p:=Vector2(hit.x,hit.y)
        var strike:=p+Vector2(-23.,clampf(439.-p.y,44.,144.))
        var dup:=false
        for earlier in drawn:
            if earlier.distance_squared_to(p)<1500.:dup=true
        if dup or drawn.size()>=4:continue
        drawn.append(p)
        _spritz(strike,hit.z,k,.96 if drawn.size()==1 else .77,i+count-points.size())
    var knot:=m*Vector2(-23,98)
    var sling:=_air(t,.219,.398,.55,.792)*k
    if sling>.005:
        _silk(_hand,_hand+Vector2(48.,26.),knot-Vector2(120.,22.),knot,2.4,SUN,sling,1.,0.,15)
        _spark(_hand,14.,HONEY,sling,-.24)
    _bucket(m,k*enter)
    var lips:=m*Vector2(24,1)
    var pour:=k*enter*(1.-smoothstep(.19,.43,lag))
    for i in 8:
        var s:=_seed(i)-.5
        var foam:=lips+Vector2(-8.+12.*sin(t*9.+i),s*133.)
        _pool(foam,Vector2(24.,19.+8.*s),Color("c8fcfc",.65*pour),Color(LAKE,0.),-.35,13)
    # Each distinct target gets a branch. Repeated hits thicken the main stream.
    var swell:=minf(4.,float(count-1)+smoothstep(.0,.091,lag))
    for j in drawn.size():
        var end:=drawn[j]+Vector2(0,clampf(443.-drawn[j].y,44.,166.))
        var run:=end.x-lips.x
        var a:=lips
        var b:=a+Vector2(run*.58,-44.+16.*sin(t*12.))
        var c:=end+Vector2(-run*.14,-174.)
        var side:=Vector2(22.,68.)*(.72+.12*swell)*(.63 if j>0 else 1.)
        var h:=Vector2(118.-8.*j,-4.)*(.76+.15*swell)*(.76 if j>0 else 1.)
        var lead:=smoothstep(-.068,.132,t)
        var tail:=smoothstep(.27,.64,lag)
        _pane(a-side,b-side*1.25,c+h,end+h,a+side,b+side*.83,c-h,end-h,
              Color("7edaf0",.7*k),Color("606eaf",.96*k),27,tail,lead)
        for i in (16 if not j else 6):
            var s:=_seed(i)*2.-1.
            var slide:=sin(t*13.+i)*14.
            var v:=a+side*s
            var w:=b+side*s+Vector2(4.,slide)
            var u:=c-h*s+Vector2(slide,-5.)
            var z:=end-h*s+Vector2(sin(i*3.)*13.,32.+19.*sin(t*13.+i))
            var pale:=FILM if i%5==0 else SPRAY
            _stroke(v,w,u,z,6.6+_seed(i+45)*16.,Color(pale,.61*k),Color(LAKE,.29*k),18,tail,lead)
            var slide_t:=fposmod(_seed(i+93)+t*(1.82+_seed(i)),1.)
            var cut:=maxf(tail,slide_t-.4)
            var head:=minf(lead,slide_t+.04)
            _silk(v,w,u,z,1.11+4.*_seed(i+26),PEARL,.97*k,head,cut,15)
            if slide_t>=tail and slide_t<lead:
                var stream:=v.bezier_interpolate(w,u,z,slide_t)
                var flow:=v.bezier_derivative(w,u,z,slide_t).normalized()
                _fleck(stream+flow.orthogonal()*s*43.,flow*22.,3.3,Color(PEARL,k),Color(ICE,.9*k))
        var froth:=k*enter*smoothstep(.021,.136,t)*(1.-smoothstep(.41,.68,lag))
        for i in (22 if not j else 9):
            var v:=_seed(i+11)*2.-1.
            var age:=fposmod(t*(2.3+_seed(i))+.03*i,1.)
            var dot:=end+Vector2(v*h.x*1.13,-13.+41.*age+14.*sin(i*71.+t*10.))
            var w:=8.+24.*_seed(i+72)
            var ai:=froth*(.56+.44*sin(PI*age))
            _pool(dot,Vector2(w*1.32,w),Color(RIME,.97*ai),Color(SPRAY,.32*ai),.36*v,11)
            if i%3==1:_light(dot,Vector2(70,56),RIME,.19*ai,0.,8)
        for y in 3:
            var r:=fposmod(t*1.93+y*.337,1.)
            _rim(end+Vector2(0,31),Vector2(286,27)*r,-.4,5.74,3.57,Color(ICE,sin(r*PI)*k))
    for i in 24:
        var age:=fposmod(t*1.26+_seed(i+15),1.)
        var p:=lips+Vector2(age*(_seed(i-11)*326.+27.),-63.*_seed(i)+age*age*396.)
        var d:=Vector2(5.+_seed(i+23)*9.,31.*age)
        _fleck(p,d,2.+2.5*_seed(i),Color(FILM,k*sin(age*PI)),Color(ICE,k*.7))
    _light(lips,Vector2(61,141),FILM,.47*enter*k,-.36)
    _shimmer(Vector2(829,480),382,53,k,t,ICE)

func _breakwater(t:float,k:float,from:Vector2,p:Vector2,lag:float,count:int) -> void:
    var birth:=.18+.82*smoothstep(.0,.151,t)
    var path:=smoothstep(.0,.61,t)
    var x:=lerpf(from.x,p.x,.56)
    var ink:=k*birth
    _wash(323.,375.,BLUEBLACK,.74*ink)
    _light(Vector2(x,282.),Vector2(527.,303.),VIOLET,.53*ink)
    _light(Vector2(x,302.),Vector2(382.,214.),SUN,.6*ink)
    _bridge(Vector2(x,239.),128.,937.,BLUEBLACK,PEACH,ink*.81)
    _pier(Vector2(x,282),t,ink,-1.)
    _pier(Vector2(x+231.,251.),t,ink,1.)
    # A tail strike starts a sweeping front. Subsequent hits add weight,
    # not additional curtains that could conceal an enemy's intent.
    var rim:=lerpf(from.x+242.,p.x+146.,path)
    var swell:=maxi(mini(count-1,2),0)
    var height:=260.+32.*(maxi(swell-1,0)+minf(1.,swell)*(smoothstep(.0,.144,lag) if count<4 else 1.))
    var fall:=smoothstep(.48,.93,t)
    var crest:=Vector2(rim,501.-birth*height+fall*199.-12.*sin(t*6.))
    var weight:=.49+.51*birth-.44*fall
    var start:=Vector2(minf(-210.,from.x-380.),519.)
    var a:=Vector2(lerpf(start.x,crest.x,.69),498.)
    var b:=crest+Vector2(-291.,13.)*weight
    var inner:=crest+Vector2(-21.,99.)*weight
    var shelf:=Vector2(crest.x+48.,578.)
    var bowl:=inner+Vector2(-243.,3.)*weight
    var sea:=start+Vector2(135.,63.)
    var c:=crest+Vector2(123.,-9.)*weight
    var curl:=crest+Vector2(184.,114.)*weight
    var tip:=crest+Vector2(109.-118.*fall,182.+85.*fall)*weight
    var core:=inner+Vector2(78.,-6.)*weight
    var throat:=inner+Vector2(106.,47.)*weight
    _wash(507.,102.,Color("2a7092"),.87*ink)
    # The inner and outer boundaries of the lip share position and tangent.
    _pane(start,a,b,crest,sea,shelf,bowl,inner,Color("a6ddec",ink),Color("18436e",ink),42)
    _pane(crest,c,curl,tip,inner,core,throat,tip,Color("a6ddec",ink),Color("18436e",ink),28)
    for i in 10:
        var f:=(i+.5)/10.
        var s:=start.lerp(sea,f)
        var u:=a.lerp(shelf,f)
        var v:=b.lerp(bowl,f)
        var z:=crest.lerp(inner,f)
        var e:=c.lerp(core,f)
        var g:=curl.lerp(throat,f)
        var wind:=Vector2(sin(t*10.+i)*17.,sin(t*7.+i)*13.)
        var q:=fposmod(_seed(i+24)+t*1.141,1.43)
        var pale:=Color("abffff",.49*ink) if i%4 else Color("faedce",.59*ink)
        var width:=13.+_seed(i)*26.
        _stroke(s,u,v+wind,z,width,pale,Color(LAKE,.0),27,.03,1.,-.21)
        _stroke(z,e,g+wind*.4,tip,width*.59,pale,Color(LAKE,.0),19,.0,1.)
        _silk(s,u,v+wind,z,.92+_seed(i+3)*2.92,RIME,ink*.9,minf(1.,q+.49),q,22)
        if q>.51:
            _silk(z,e,g+wind*.4,tip,2.3,FILM,ink*.75,minf(1.,(q-.51)*2.),maxf(0.,(q-1.)*2.),17)
    _silk(start,a,b,crest,7.,RIME,ink,1.,.16,38)
    _silk(crest,c,curl,tip,11.,RIME,ink,1.,0.,23)
    # Drifts of spindrift, torn from the crest as its inner rim curls under.
    for i in 35:
        var y:=_seed(i+38)
        var z:=fposmod(_seed(i+10)+t*(.61+.44*y),1.45)
        var point:Vector2
        var axis:Vector2
        if z<.45:
            point=start.bezier_interpolate(a,b,crest,z+.55)
            axis=start.bezier_derivative(a,b,crest,z+.55).normalized()
        else:
            point=crest.bezier_interpolate(c,curl,tip,z-.45)
            axis=crest.bezier_derivative(c,curl,tip,z-.45).normalized()
        var col:=ink*minf(1.,sin(z*PI/1.45)*3.3)
        var r:=(3.+12.*y)*weight
        var spit:=point+axis.orthogonal()*r*(y*2.-.7)+Vector2(0.,3.*sin(t*13.+i))
        var pearl:=FILM if i%3==0 else RIME
        _pool(spit,Vector2(r*1.79,r),Color(pearl,col),Color(SPRAY,.41*col),axis.angle(),10)
        if i%4==0:
            var foot:=spit+axis*r*(2.+y*2.)+Vector2(14.,21.+y*39.)
            _stroke(spit,spit+axis*44.,foot+Vector2(11.,-33.),foot,5.+r*.32,
                Color(MILK,col),Color(SPRAY,col*.33),12,.0,1.,.36)
            _pool(foot,Vector2(3.3,4.6)*weight,Color(MILK,col),Color(SPRAY,.87*col),.16,7)
    for i in 33:
        var u:=fposmod(_seed(i)+t*1.36,1.)
        var v:=.61+.39*_seed(i+11)
        var q:=start.bezier_interpolate(a,b,crest,v)
        var vel:=Vector2(56.+156.*_seed(i+4),-177.*_seed(i+54))
        var d:=q+vel*u+Vector2(0.,151.*u*u)
        _fleck(d,(vel+Vector2(0.,284.*u))*.084,2.+3.*_seed(i+27),Color(PEARL,k*sin(u*PI)),Color(SPRAY,ink*.73))
    _light(crest,Vector2(154,96),RIME,.46*ink)
    _light(tip,Vector2(76,48),ICE,.38*ink)
    for j in 14:
        var z:=fposmod(_seed(j+23)+t*1.92,1.)
        var splash:=tip+Vector2(-71.+160.*_seed(40+j),49.+54.*z)*z+Vector2(0.,87.*z*z)
        _pool(splash,Vector2(3.4,6.1),Color(RIME,ink*(1.-z)),Color(ICE,.65*ink*(1.-z)),.517-_seed(j),7)
    _spritz(p+Vector2(4,clampf(465.-p.y,43.,199.)),lag,k,1.23,count+3)
    for j in 4:
        var f:=fposmod(.93*t+.25*j,1.)
        var y:=Vector2(0,16.+41.*f)
        var q:=Vector2(210.+458.*f,479.)
        _stroke(q-y,q+Vector2(313.,-86.*f),q+Vector2(618.,141.-136.*f),q+Vector2(746.,-3.),
            24.*sin(PI*f),Color(SPRAY,ink*.49),Color(LAKE,0.),17)
        _silk(q-y,q+Vector2(313.,-86.*f),q+Vector2(618.,141.-136.*f),q+Vector2(746.,-3.),2.4,MILK,ink*sin(PI*f),1.,.0,24)

func _pier(p:Vector2,t:float,k:float,dir:float) -> void:
    var y:=Vector2(0,392.)
    var sliding:=smoothstep(.0,.44,t)
    var slab:=p+Vector2(dir*sliding*59.,sliding*65.)
    var q:=p+Vector2(709.*dir,-186.)
    var foot:=q+y
    _plane(slab,q,foot,slab+y,Color(DUSK,k),Color(ABYSS,0.))
    var lip:=Vector2(0,32.)
    _plane(slab-lip,q-lip,q,slab,Color("706585",k),Color(INK,k))
    _reed(slab-lip,q-lip,3.,SUN,k,.3)
    for j in 13:
        var u:=float(j)/13.
        var high:=slab.lerp(q,u)
        _reed(high,high+y,5.,BLUEBLACK,.79*k,.31)
        _reed(high+Vector2(6.,0),high+y,1.84,TINT,.5*k,.43)
        var arch:=high+Vector2(23.*dir,111.)
        _pool(arch,Vector2(18.,48.),Color(ABYSS,k),Color(BLUEBLACK,.78*k),.0,14)
        _rim(arch,Vector2(18.,48.),-3.67,.91,1.94,Color("ada4c7",.62*k))
    for j in 9:
        var phase:=maxf(0.,t-.076*_seed(j))
        var from:=p+Vector2((_seed(j+69)-.5)*132,22.*_seed(j))
        var v:=Vector2(dir*(36.+413.*_seed(j-4)),-184.-_seed(j+5)*261.)
        var pos:=from+v*phase+Vector2(0.,673.*phase*phase)
        var a:=Vector2.from_angle(phase*(4.+9.*_seed(j)))*(_seed(j+31)*15.+8.)
        var b:=a.orthogonal()*.75
        var glint:=Color(SHELL,k)
        var shade:=Color(BLUEBLACK,k)
        _plane(pos-a,pos+b,pos+a,pos-b,Color(DUSK,k),shade)
        _facet(pos-a,pos+b,pos-a*.5+b*1.31,glint,Color(VIOLET,k),glint)
        _reed(pos-a,pos+b,2.7,FILM,k,.51)
