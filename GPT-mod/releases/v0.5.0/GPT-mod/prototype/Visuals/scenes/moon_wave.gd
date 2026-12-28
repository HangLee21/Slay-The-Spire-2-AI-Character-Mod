extends "res://Liubai/scenes/moon_dragon.gd"
## R03 and R04 share wet pigment and gravity, but use separate motion.
## The bucket spins around its lugs. A travelling wave rolls over its own lip.
const LUG:=Vector2(1328.,212.)
const OPENING:=Vector2(1327.,157.)
const TWILIGHT:=Color("344979")
const SEA_GLASS:=Color("65bde7")
const HORIZON_LINE:=523.

func _rim_water(m:Transform2D,k:float,spill:float,t:float) -> void:
    if k<.005:return
    var pts:=PackedVector2Array()
    var uv:=PackedVector2Array()
    var cols:=PackedColorArray()
    const LAYERS:=9
    const STEPS:=18
    # Cut the *projected* ellipse by gravity in screen space. The free
    # surface stays level while the vessel turns. Small waves die at the rim.
    var radii:=Vector2(244.,98.)
    var down:=(radii*Vector2(m.x.y,m.y.y)).normalized()
    var across:=down.orthogonal()
    var offset:=lerpf(-.348,.956,spill)+sin(15.*t)*.044
    for j in LAYERS+1:
        var v:=float(j)/LAYERS
        for i in STEPS+1:
            var u:=float(i)/STEPS
            var s:=2.*u-1.
            var level:=lerpf(offset,.999,v)
            var extent:=sqrt(maxf(0.,1.-level*level))
            var slosh:=.053*cos(t*17.+u*8.)*(1.-s*s)*pow(1.-v,3.)
            var p:=radii*(s*extent*across+(level+slosh)*down)
            pts.append(m*(OPENING+p))
            uv.append(Vector2(10.+u*.368,.237+v*.686))
            var lum:=.821+.255*v-.071*sin(u*3.91+t)
            var shine:=.36 if j==0 else .0
            cols.append(Color(lum*.94+shine,lum+shine,lum*1.05+shine,k*.941))
    _mesh(WATER,pts,uv,cols,_quad_grid(STEPS,LAYERS))
    var l:=pts[0]
    var r:=pts[STEPS]
    _stroke(l,pts[5],pts[12],r,1.78,Color(FILM,.92*k),Color(ICE,.79*k),15)
    _rim(m*OPENING,Vector2(247.,102.)*m.x.length(),-.72,1.177,1.3,Color(FILM,k*.85),m.x.angle())

func _bail(a:Vector2,d:Vector2,k:float,t:float) -> void:
    # A brass bail hangs from both studs. Gravity lets the bow lag the roll.
    var lean:=sin(9.*t)*.24+_beat(t,.26,.43,.79)*.22
    var arm:=Vector2(-223.,16.).rotated(lean)
    var b:=a+arm+Vector2(0.,18.)
    var c:=d+arm+Vector2(0.,24.)
    _stroke(a,b,c,d,4.89,Color("82452d",k),Color("512436",k),35)
    _stroke(a,b,c,d,3.65,Color("f2c27e",k),Color("b16f40",k),35)
    _stroke(a,b,c,d,1.65,Color(FILM,.84*k),Color(HONEY,.92*k),13,.15,.63)
    for i in 13:
        var u:=.12+.764*i/12.
        var rad:=a.bezier_derivative(b,c,d,u).normalized().orthogonal()
        var q:=a.bezier_interpolate(b,c,d,u)
        var w:=sqrt(sin(u*PI))*3.9
        _reed(q-rad*w,q+rad*w,1.24,PEACH,k*.59)
        if i%4==1:_light(q+rad*w*.5,Vector2(4.,7.),FILM,k*.8,rad.angle(),7)

# Interpolate the whitewater along a tangent. Longitudinal pressure runs
# outwards so that each piece of foam moves with the stream.
func _spume(a:Vector2,b:Vector2,c:Vector2,d:Vector2,width:float,op:float,
        low:float,high:float,lane:float,t:float) -> void:
    if op<.008 or high-low<.017:return
    var pts:=PackedVector2Array()
    var uv:=PackedVector2Array()
    var cols:=PackedColorArray()
    const COUNT:=17
    for i in COUNT+1:
        var r:=float(i)/COUNT
        var u:=lerpf(low,high,r)
        var fwd:=a.bezier_derivative(b,c,d,u).normalized()
        var p:=a.bezier_interpolate(b,c,d,u)
        var shift:=width*(lane+.079*sin(5.6*u+t*11.))
        for v in 2:
            pts.append(p+fwd.orthogonal()*(shift+width*(.49-v)))
            uv.append((F_WAKE.position+Vector2(r,v)*F_WAKE.size)/FALLS.get_size()+Vector2(12.,0.))
            cols.append(Color(.976,1.,1.,op))
    _mesh(FALLS,pts,uv,cols,_quad_grid(1,COUNT))

func _ballistic(a:Vector2,b:Vector2,c:Vector2,d:Vector2,t:float,width:float,
        lag:float,k:float,phase:float) -> void:
    if k<.003:return
    var pts:=PackedVector2Array()
    var uv:=PackedVector2Array()
    var cols:=PackedColorArray()
    const SECTIONS:=29
    const LANES:=9
    var high:=smoothstep(.016,.193,t)
    var low:=_swing((lag-.322)/.315)
    if high-low<.008:return
    for i in SECTIONS+1:
        var u:=lerpf(low,high,i/float(SECTIONS))
        var p:=a.bezier_interpolate(b,c,d,u)
        var ny:=a.bezier_derivative(b,c,d,u).normalized().orthogonal()
        var surge:=sin(PI*u)
        var wave:=.56*sin(u*18.3-15.81*t+phase)+.44*sin(u*23.-12.*t+phase)
        var thread:=width*(.577+.52*surge+.29*u+wave*.146)
        var umbra:=1.-.85*pow(clampf(1.-(high-u)*12.,0.,1.),2.)*(1.-smoothstep(.75,1.,high))
        for j in LANES+1:
            var v:=j/float(LANES)
            var s:=1.-2.*v
            var wrinkle:=sin(u*32.+s*8.5-t*17.+phase)
            var r:=s*thread*(.91+.25*u)+(.148*wave+.052*wrinkle)*thread*surge
            var lum:=.72+.452*(1.-v)+wave*.04
            var alpha:=(.975-.273*s*s)*umbra*k
            alpha*=lerpf(1.,.015+.985*smoothstep(low,low+.138,u),smoothstep(0.,.033,low))
            if i==0:alpha*=.046
            if i==1:alpha*=.57
            if j==0 or j==LANES:alpha*=.26
            pts.append(p+ny*r)
            uv.append(Vector2(10.+.84*u+.045*surge*s,.19+.56*v+.047*wave))
            cols.append(Color(.91*lum,lum,1.028*lum,alpha))
    _mesh(WATER,pts,uv,cols,_quad_grid(LANES,SECTIONS))
    if phase<.1:_water_tip=a.bezier_interpolate(b,c,d,high)
    for j in 4:
        var head:=fposmod(.345*j+1.94*t+.061*phase,1.46)
        var rail:=.54 if j%2==0 else -.51
        var spread:=.481+.14*sin(j*11.)
        var u0:=maxf(head-spread,low)
        var u1:=minf(head,high)
        var opacity:=k*(.78+.16*sin(7.*t+j))*smoothstep(.0,.195,u1-u0)
        _spume(a,b,c,d,width*(1.17-.19*(j%2)),opacity,u0,u1,rail,t)
    for j in 11:
        var u:=fposmod(.1719*j+2.97*t+phase,1.)
        if u<low or u>high:continue
        var f:=a.bezier_derivative(b,c,d,u).normalized()
        var side:=1. if j%2 else -1.
        var loc:=a.bezier_interpolate(b,c,d,u)+f.orthogonal()*(width*side*(.43+(1.22+.58*_seed(j))*sin(PI*u)))
        _fleck(loc,f*(6.+12.*_seed(j*3)),1.+1.85*_seed(j+2),Color(PEARL,k*.91),Color(SEA_GLASS,k*.63))

func _crash(p:Vector2,age:float,k:float,strength:float,phase:float) -> void:
    if age<0. or age>.766 or k<.002:return
    var lift:=_beat(age,-.012,.131,.581)
    var s:=_swing(age/.433)
    var scale_c:=Vector2((.21+.42*s)*strength,(.11+.551*lift)*strength)
    var opacity:=k*_air(age,-.042,.091,.306,.631)
    var bias:=cos(phase*3.82)*42.
    var where:=p+Vector2(s*bias,9.+14.*s-15.*lift)
    _light(where,Vector2(233.,63.)*strength,SEA_GLASS,opacity*.48)
    _rim(where,Vector2(288.,30.)*(.47+s),.134,3.11,1.5,Color(SILVER,opacity*.67))
    _fixed(FALLS,F_SURF,where,Vector2(430,849),scale_c,.049*phase-.063,
           Color(.952,1.015,1.055,opacity),6.)
    for side:float in [-1.,1.]:
        var q:=where+Vector2(57.*side*strength,-5.)
        _splinters(q,age,k,Vector2((277.+bias)*side,-192.)*strength,
            Vector2(138.,273.)*strength,17,1382.,SEA_GLASS)

func _flow(t:float,k:float,points:PackedVector3Array,count:int) -> void:
    var lag:=points[-1].z
    var enter:=.16+.84*smoothstep(.0,.097,t)
    var arrive:=_swing(t/.168)
    var drag:=_swing((lag-.293)/.403)
    var return_k:=_swing((lag-.335)/.408)
    var tone:=k*enter
    var shift:=_beat(t,.046,.145,.337)
    var strength:=minf(3.,count-1.+smoothstep(.0,.128,lag))
    var pulse:=0.
    var prev:=-8.
    var destinations:=PackedVector3Array()
    for i in range(points.size()-1,-1,-1):
        var hit:=points[i]
        var p:=Vector2(hit.x,hit.y)
        if absf(prev-hit.z)>.038:
            pulse+=_beat(hit.z,.0,.079,.244)
            prev=hit.z
        var distinct:=destinations.size()<4
        for prev_hit in destinations:
            if Vector2(prev_hit.x,prev_hit.y).distance_squared_to(p)<1500.:distinct=false
        if distinct:destinations.append(hit)
    # Draw the nearest stream last. Keep the same depth order even if
    # combat notifies recipients in a different order on the next beat.
    for i in range(1,destinations.size()):
        var candidate:=destinations[i]
        var slot:=i
        while slot>0 and destinations[slot-1].x>candidate.x:
            destinations[slot]=destinations[slot-1]
            slot-=1
        destinations[slot]=candidate
    var theta:=.311+.916*arrive+.107*shift+.087*pulse-.874*drag-.022*sin(12.*t)
    var center:=Vector2(538.+25.*arrive-26.*drag,177.-93.*(1.-arrive)+14.*pulse-63.*return_k+6.*sin(10.*t))
    var nudge:=clampf(789.-destinations[0].x,0.,85.)*.874
    center.x-=nudge
    var size_v:=.337+.070*arrive-.032*return_k
    var m:=Transform2D(theta,center).scaled_local(Vector2.ONE*size_v).translated_local(-LUG)
    var shine:=tone*(1.-smoothstep(.48,.762,lag))
    _wash(301.,342.,Color("24204a"),tone*.78)
    _light(center+Vector2(128.,164.),Vector2(456.,322.),TWILIGHT,tone*.93)
    _light(center+Vector2(-6.,-57.),Vector2(264.,226.),Color("c1786b"),shine*.46)
    _light(center+Vector2(137.,32.),Vector2(266.,172.),SEA_GLASS,shine*.51)
    _wash(516.,134.,TWILIGHT,tone*.61)
    if shine>.003:
        # Chain from the hand to the near pivot, and the far loop behind the rim.
        var x1:=m*Vector2(1028,208)
        var x2:=m*Vector2(1627,208)
        var hook:=center+Vector2(-147.+18.*sin(t*8.),-62.+18.*sin(t*6.))
        var handle:=_air(t,.012,.121,.364,.664)*shine
        _bail(x1,x2,shine,t)
        _fixed(FALLS,F_PAIL,center,LUG,Vector2.ONE*size_v,theta,Color(1.09,1.056,1.125,shine))
        _rim_water(m,shine*(1.-smoothstep(.21,.432,lag)),smoothstep(.19,.451,lag),t)
        var twist:=_beat(t,.061,.184,.44)
        _silk(_hand,_hand+Vector2(41.,54.),hook-Vector2(23.,-43.),x1,1.58,SUN,handle,1.,0.,26)
        _spark(_hand,10.,FILM,handle,.14)
        _spark(x1,7.+13.*twist,HONEY,shine*.94,.18)
        _light(x1,Vector2(34.,32.),HONEY,.46*shine)
    # The last parcel has already left the lip by the time the bucket rights itself.
    var frozen:=clampf((lag-.307)/.102,0.,1.)
    var start:=m*Vector2(1417.,134.)
    start=start.lerp(Vector2(606.-nudge,211.),frozen)
    for i in range(destinations.size()-1,-1,-1):
        var v:=destinations[i]
        var p:=Vector2(v.x,v.y)
        var strike:=p+Vector2(-12.,clampf(479.-p.y,34.,161.))
        var delta:=strike-start
        var proximity:=1.-smoothstep(93.,343.,absf(delta.x))
        var launch:=Vector2(delta.x*.486,lerpf(-43.,86.,proximity)+21.*sin(t*10.7+i)-15.*pulse)
        var land:=Vector2(-.197*delta.x,-161.-14.*cos(11.44*t+i))
        var radius_v:=(50.+3.2*strength+6.5*pulse)*(1.-.456*proximity)*(.78 if destinations.size()>1 else 1.)
        var alpha:=tone*(.916 if i>0 else 1.)
        _light(strike,Vector2(186.,88.),SEA_GLASS,alpha*.6)
        _ballistic(start,start+launch,strike+land,strike,t,radius_v,v.z,alpha,float(i))
    if shine>.001:
        var flow_k:=_air(t,.022,.101,4.,5.)*(1.-smoothstep(.246,.427,lag))*shine
        _fixed(FALLS,F_WAKE,start+Vector2(33.,3.),Vector2(1336.,729.),Vector2(.164,.172),
            .019+.068*sin(12.*t),Color(1.,1.,1.,flow_k*.926),6.)
        _splinters(start,lag,flow_k,Vector2(260.,-134.),Vector2(178.,147.),16,1360.,SEA_GLASS)
    # Do not restart the entire splash on every hit. Its previous spray
    # continues in free fall while the front of the next impact rises.
    var shown:=0
    for i in range(points.size()-1,-1,-1):
        var hit:=points[i]
        if hit.z>.76 or shown>=6:break
        var origin:=Vector2(hit.x-19.,hit.y+clampf(481.-hit.y,42.,168.))
        var step:=float((i+count-points.size()+9)%3)
        var amp:=.87+.166*step
        _crash(origin,hit.z,k*.945,amp*(.765 if destinations.size()>1 else 1.),step)
        shown+=1


## In R04 the surface advances ahead of the crest. Heights are evaluated
## on a grid in world space; each row has a different depth and phase.
func _estuary(x:float,front:float,k:float,t:float,weight:float) -> void:
    var pts:=PackedVector2Array()
    var uv:=PackedVector2Array()
    var cols:=PackedColorArray()
    const BREAKS:=52
    const DEPTH:=10
    for j in DEPTH+1:
        var z:=float(j)/DEPTH
        var squash:=z/(1.+1.14*(1.-z))
        for i in BREAKS+1:
            var u:=i/float(BREAKS)
            var p:=lerpf(-179.,front+28.*cos(3.*z+t*9.),u)
            var distance_x:=(p-x)*.0039
            var current:=weight*exp(-distance_x*distance_x)
            var steep:=sin(PI*z)
            var a:=p*.016-11.8*t+3.12*z
            var b:=p*.032-6.94*z-7.21*t
            var swell:=sin(a)*10.+4.9*sin(b)
            var height:=current*43.
            var q:=Vector2(p+cos(a)*10.+cos(b)*6.4,411.+207.*squash-height+swell*(.87-.34*z)+sin(u*42.-14.*t)*3.)
            var alpha:=smoothstep(.0,.31,z)*(1.-smoothstep(.78,1.,z))*(1.-smoothstep(.878,1.,u))
            var l:=.575+.241*z+.179*steep+.161*current
            pts.append(q)
            uv.append(Vector2(18.+1.39*u+.047*cos(a),.091+.77*z+.038*sin(a)))
            cols.append(Color(.958*l,1.01*l,1.07*l,alpha*k))
    _mesh(WATER,pts,uv,cols,_quad_grid(BREAKS,DEPTH))

# A breaking crest carries orbiting water parcels forward. The low
# apron has the shallow-water velocity. The protruding overhang
# launches away from the face of the wave before falling under gravity.
static func _parcel(u:float,v:float,t:float,x:float,w:float,h:float,kink:float) -> Vector2:
    var y:=1.-v
    var shelf:=smoothstep(.438,.953,u)*smoothstep(.047,.691,y)
    var tongue:=smoothstep(.596,.926,u)*smoothstep(.19,.693,y)
    var phase:=4.5*y-6.2*u+9.54*t
    var px:=x+w*(u-.845)+shelf*w*(.157*kink+.088*sin(6.02*t-2.))
    var orbital:=.055*w*(.75+sin(PI*u)*.21)*(.24+.76*y)
    px+=cos(phase)*orbital+sin(v*5.-4.*t)*8.*y
    var run:=maxf(.0,t-.394)
    var py:=HORIZON_LINE+10.-h*(.983-v)
    py+=sin(phase)*orbital*.604+7.*sin(u*8.6-t*12.)
    py+=minf(1.08*h,run*run*2386.)*(tongue*.81+shelf*.26)
    py+=12.*sin(10.13*t-u*17.97)*y*y
    var depth:=sin(v*PI)*(u-.5)*58.+47.*cos(phase)*y
    return Vector2(640.,375.)+Vector2(px-640.,py-375.)*(1280./(1280.+depth))

func _breaker(t:float,k:float,x:float,w:float,h:float,kink:float) -> void:
    if k<.005:return
    var pts:=PackedVector2Array()
    var uv:=PackedVector2Array()
    var cols:=PackedColorArray()
    const PANES:=30
    const SHEETS:=13
    for j in SHEETS+1:
        var v:=float(j)/SHEETS
        for i in PANES+1:
            var u:=float(i)/PANES
            var p:=_parcel(u,v,t,x,w,h,kink)
            pts.append(p)
            uv.append((F_PEAK.position+Vector2(u,v)*F_PEAK.size)/FALLS.get_size()+Vector2(12.,0.))
            var alpha:=k*(1.-.95*smoothstep(.912,1.,v))*(1.-smoothstep(518.,577.,p.y))
            var foamlight:=.87+.177*(1.-v)+.127*smoothstep(.37,.67,u)
            cols.append(Color(.982*foamlight,foamlight,1.027*foamlight,alpha))
    _mesh(FALLS,pts,uv,cols,_quad_grid(PANES,SHEETS))
    _water_tip=_parcel(.902,.198,t,x,w,h,kink)
    var arc:=_parcel(.64,.139,t,x,w,h,kink)
    var jaw:=_parcel(.879,.269,t,x,w,h,kink)
    var base:=_parcel(.184,.723,t,x,w,h,kink)
    # A thin separate, faster tongue rolls into the hollow of the wave.
    var flow:=_air(t,.231,.457,.603,.806)*k
    var c:=jaw+Vector2(-27.+104.*kink,43.+kink*87.)
    _spume(arc,arc+Vector2(w*.252,-38.),jaw+Vector2(20.,0.),c,63.,flow,
        .1,.82+.18*kink,.06,t)
    var s:=sin(t*9.)
    _spume(base,base+Vector2(w*.16,-s*19.),arc+Vector2(-w*.243,-12.),arc,
        82.,.86*k,.0,.5+.486*_swing((t-.168)/.418),.12,t)

func _coastal_spray(t:float,x:float,h:float,w:float,kink:float,k:float) -> void:
    if t<.113 or t>.955:return
    var intensity:=k*_air(t,.125,.291,.527,.851)
    var curl:=_parcel(.776,.128,t,x,w,h,kink)
    var back:=_parcel(.495,.143,t,x,w,h,kink)
    var tip:=_parcel(.888,.238,t,x,w,h,kink)
    _light(curl,Vector2(183.,86.),PEARL,.244*intensity)
    _splinters(curl,t-.242,intensity,Vector2(347.,-182.),Vector2(184.,208.),24,1801.,ICE)
    _splinters(back,t-.171,intensity,Vector2(-116.,-96.),Vector2(286.,184.),26,1496.,SEA_GLASS)
    _splinters(tip,t-.375,intensity,Vector2(178.,89.),Vector2(221.,176.),24,1212.,SILVER)
    for j in 7:
        var age:=t-.231-.212*_seed(j)
        if age<0.:continue
        var off:=Vector2(420.*age,-181.*age+711.*age*age)
        var p:=curl.lerp(back,float(j)/7.)+off
        var tick:=intensity*.82*_beat(age,.0,.092,.44)
        var direction:=Vector2(414.,-178.+1443.*age)
        _pool(p,Vector2(8.,3.)*(.7+_seed(j*7)),Color(PEARL,tick),Color(SILVER,tick*.16),direction.angle(),8)

const BREACH:Texture2D=preload("res://Liubai/art/moon/breach.png")
const CLIFF_L:=Rect2(6,0,826,662)
const CLIFF_R:=Rect2(887,0,884,662)
const STONE_A:=Rect2(154,681,346,206)
const STONE_B:=Rect2(726,679,312,208)
const STONE_C:=Rect2(1258,688,335,199)

func _causeway(t:float,mid:float,k:float,side:float) -> void:
    # The broken lips fall, with the right buttress yielding slightly later.
    # Surface mist covers the foundations instead of exposing an atlas cut.
    var dt:=t-(.036 if side>0. else .0)
    var slip:=_swing((dt-.037)/.416)
    var unload:=_beat(dt,.0,.149,.379)
    var shift:=smoothstep(.0,1.411,t)
    var direction:=.5+.5*side
    var p:=Vector2(mid+side*(30.+111.*slip+33.*shift),482.+29.*slip+8.*shift)
    var source:=CLIFF_L if side<0. else CLIFF_R
    var corner:=Vector2(789.,633.) if side<0. else Vector2(923.,633.)
    var gravity:=Vector2(0.,47.*slip)
    var stain:=.818-.11*shift+.066*sin(dt*11.)*unload
    var zoom:=Vector2(1.019+.021*shift,.766+.064*shift)
    var slope:=-side*(.017+.10*slip+.02*unload)
    _fixed(BREACH,source,p+gravity,corner,zoom,slope,Color(stain*.92,stain*.994,stain*1.144,k),10.)
    var crack:=p+Vector2(side*(140.+20.*direction),-246.+37.*slip)
    _light(crack,Vector2(139.,163.),PEACH,.39*k*unload)
    for i in 11:
        var j:=i+int(direction*39.)
        var delay:=.006+.155*_seed(j*5)
        var age:=dt-delay
        if age<0. or age>.861:continue
        var dx:=_seed(j+778)
        var z:=.19+.85*_seed(j+47)
        var scale_s:=(.023+.149*dx*dx)*z
        var launch:=Vector2((.21-.95*_seed(j+25))*side*477.,-154.-268.*z)
        var offset:=Vector2(mid+side*(82.+146.*dx),241.+98.*_seed(j+80))
        var stone:=offset+launch*age+Vector2(0.,789.*age*age)
        var alpha:=k*_air(age,.0,.07,.429,.767)*(1.-smoothstep(412.,479.,stone.y))
        var face:Rect2=[STONE_A,STONE_B,STONE_C][i%3]
        var brightness:=.691+.405*z
        var spin:=side*(.451+4.7*age)*(1.+dx)
        if alpha>.012:
            _fixed(BREACH,face,stone,face.get_center(),Vector2.ONE*scale_s,spin,
                   Color(brightness,brightness,brightness*1.109,alpha))
            if dx>.76:
                _fleck(stone+Vector2(12.*side,-7.),Vector2(3.,5.),2.,Color(FILM,alpha),Color(GOLD,.3*alpha))

func _breach(t:float,mid:float,k:float) -> void:
    var bg:=Vector2(1324.,711.)*(1.+.096*smoothstep(.0,1.194,t))
    _poster(HARBOR,Rect2(Vector2(640.,287.)-bg*.5,bg),Color(.89,.84,1.,k*.96),0.)
    _wash(267.,384.,TWILIGHT,.284*k)
    var opening:=_beat(t,.037,.22,.62)
    _light(Vector2(mid,249.),Vector2(310.,232.),HONEY,.42*opening*k)
    _causeway(t,mid,k,-1.)
    _causeway(t,mid,k,1.)
    _embers(t*1.311,Vector2(mid,302.),Vector2(694.,265.),k*opening,41,FILM)
    _wash(421.,162.,Color("716999"),k*.46)

func _surge(t:float,k:float,from:Vector2,target:Vector2,lag:float,count:int,impacts:PackedVector3Array) -> void:
    var height:=.13+.87*smoothstep(.0,.347,t)
    var cover:=k*(.106+.894*smoothstep(.0,.176,t))
    var run:=smoothstep(-.103,.652,t)
    var collapse:=_swing((t-.41)/.429)
    var drag:=smoothstep(.481,.971,t)
    var pulse:=_beat(lag,.0,.086,.271)
    var extra:=minf(2.,count-1.+smoothstep(.0,.124,lag))
    var mid:=clampf(lerpf(from.x,target.x,.51),541.,704.)
    var x:=lerpf(from.x+174.,target.x+131.,run)+73.*drag
    var width:=464.+254.*height+73.*drag
    var tall:=(351.+24.*extra+12.*pulse)*height*(1.-.84*collapse)
    var kink:=_swing((t-.274)/.336)
    var front:=maxf(lerpf(from.x+524.,1594.,smoothstep(-.05,.49,t)),x+133.)
    var rush:=k*_air(t,.013,.131,.65,.851)
    var ground:=k*_air(t,.0,.122,.942,1.456)
    var light:=cover*(1.-.61*smoothstep(.67,1.28,t))
    _breach(t,mid,light)
    _wash(490.,186.,Color("2e5990"),.68*ground)
    _light(Vector2(x,407.),Vector2(453.,317.),SPRAY,.39*light)
    _estuary(x-76.,front,ground,t,height*(1.-.8*drag))
    # The first wake starts at the tail. It runs ahead along the floor.
    for i in 3:
        var tau:=t-.171*i
        if tau<0.:continue
        var s:=smoothstep(-.132,.715,tau)
        var drift:=lerpf(from.x+16.,1394.,s)
        var pos:=Vector2(drift,507.+35.*sin(7.7*tau+2.*i))
        var amp:=ground*_air(tau,-.031,.094,.531,.841)
        var zoom:=Vector2(.72+.279*s,.326+.108*sin(8.12*tau))
        _fixed(FALLS,F_WAKE,pos,Vector2(1393.,760.),zoom,.139*sin(tau*9.32),
            Color(.85,.986,1.023,amp*.94),6.)
    _breaker(t,rush,x,width,tall,kink)
    _coastal_spray(t,x,tall,width,kink,ground)
    var landing:=Vector2(target.x-7.,clampf(target.y+156.,429.,523.))
    # A single main front and a low spray over each confirmed position.
    # Keep two generations on falling arcs when another hit arrives.
    var recent:=PackedVector2Array()
    for i in range(impacts.size()-1,-1,-1):
        var hit:=impacts[i]
        if hit.z>.609:continue
        var at:=Vector2(hit.x,hit.y)
        var frontmost:=at.distance_squared_to(target)<1500.
        var recurring:=false
        for other in recent:
            if other.distance_squared_to(at)<1500.:recurring=true
        var deposit:=Vector2(at.x-7.,clampf(at.y+156.,429.,523.))
        var gain:=k*(1.-smoothstep(.357,.609,hit.z))
        if frontmost:
            _crash(deposit,hit.z,gain*(.61 if recurring else 1.),1.151,2.)
        elif not recurring:
            _crash(deposit,hit.z,gain*.86,.722,1.)
        recent.append(at)
    _crash(landing+Vector2(82.,17.),t-.48,k,1.74,1.)
    _crash(landing-Vector2(231.,9.),t-.565,k*.91,1.191,3.)
    _splinters(landing-Vector2(92.,108.),t-.529,k,Vector2(451.,-147.),Vector2(268.,263.),38,1611.,ICE)
    var last:=ground*_air(t,.389,.674,.914,1.377)
    if last>.005:
        var q:=Vector2(902.+451.*smoothstep(.489,1.37,t),524.+17.*sin(9.5*t))
        _fixed(FALLS,F_WAKE,q,Vector2(1321.,772.),Vector2(.866,.347),-.014,Color(1.,1.,1.,last*.91),6.)
