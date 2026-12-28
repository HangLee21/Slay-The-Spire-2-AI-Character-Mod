extends "res://Liubai/scenes/moon_brush.gd"
# A pair of doors in one perspective space. Treat the heavy panels as solid slabs.
# The opposite leaf is slightly late and the brass edge has genuine depth.
const VANISH:=Vector2(640.,326.)
const HINGE:=556.
const FOCUS:=912.

static func _project(x:float,y:float,z:float) -> Vector2:
    return VANISH+Vector2(x,y)*(FOCUS/(FOCUS+z))

static func _joinery(s:float,a:float,u:float,v:float,offset:float) -> Vector2:
    return _project(s*(HINGE-HINGE*u*cos(a)-offset*sin(a)),v*720.-488.,u*HINGE*sin(a)-offset*cos(a))

func _leaf(side:float,theta:float,light:float,k:float) -> void:
    var corners:=PackedVector2Array()
    var coords:=PackedVector2Array()
    var colors:=PackedColorArray()
    var facing:=clampf(.35+.68*cos(theta-.13),.48,1.04)
    const N:=36
    for v:float in [0.,1.]:
        for i in N+1:
            var u:=i/float(N)
            var pt:=_joinery(side,theta,u,v,0.)
            var lev:=.81+.25*u+.2*light*pow(u,3.)
            corners.append(pt)
            coords.append(Vector2(8.+u,v))
            colors.append(Color(lev*facing+.13,lev*facing+.125,lev*facing+.17,k))
    _mesh(GATE,corners,coords,colors,_quad_grid(N,1))
    var a:=corners[N]
    var b:=corners[2*N+1]
    var c:=_joinery(side,theta,1.,1.,-21.)
    var d:=_joinery(side,theta,1.,0.,-21.)
    # Oiled bevel, sun on the inside edge and a sliver of the underside.
    _rect4(a,b,c,d,Color(HONEY,.9*k),Color(SUN,k),Color("924434",.91*k),Color(PEACH,.92*k))
    var pivot:=corners[N+1]
    _plane(pivot,b,c,_joinery(side,theta,0.,1.,-21.),Color("30182c",k),Color("924342",.88*k))
    _reed(a,b,2.4,FILM,k)
    _reed(b,c,2.1,HONEY,k)
    for j in 4:
        var y:=float(j)*.118+.35
        var p:=_joinery(side,theta,1.,y,0.)
        _light(p,Vector2(28.+light*43.,108.),SUN,k*light*.32)
    var edge:=a.lerp(b,.71)
    _light(edge,Vector2(135,244),GOLD,light*.22*k)
    var fac:=_joinery(side,theta,.81,.60,0.)
    _light(fac,Vector2(64,66),SUN,.23*light*k)
    if light>.1:_spark(fac,9.,FILM,.89*light*k,.68)

func _beam_road(a:Vector2,b:Vector2,za:Vector2,zb:Vector2,k:float) -> void:
    _rect4(a,b,zb,za,Color(FILM,k),Color(SUN,k),Color(SUN,0.),Color(PEACH,0.))

func _daybreak(t:float,k:float,focus:float) -> void:
    if k<.004:return
    var burst:=_beat(t,.166,.631,1.142)
    var reveal:=_swing((t-.03)/.98)
    var morning:=smoothstep(.23,1.,t)
    var plate_scale:=.984+.075*reveal+.023*t
    var landscape:=Vector2(1350.,708.)*plate_scale
    var center:=Vector2(640.,349.-32.*reveal)
    var world:=Rect2(center-landscape*.5,landscape)
    _poster(HARBOR,world,Color(1.,1.,1.,k),3.)
    var dir_l:=_swing((t-.108)/.824)
    var dir_r:=_swing((t-.158)/.934)
    var alarm:=-.017*_beat(t,.034,.121,.217)
    var a1:=.023+alarm+dir_l*1.636+sin((t-.76)*11.)*.042*exp(-maxf(t-.76,0.)*3.)*smoothstep(.63,.81,t)
    var a2:=.017+.86*alarm+dir_r*1.603+sin((t-.884)*10.)*.049*exp(-maxf(t-.884,0.)*3.3)*smoothstep(.68,.91,t)
    var p:=_joinery(-1.,a1,1.,1.,0.)
    var q:=_joinery(1.,a2,1.,1.,0.)
    var sun:=Vector2(643.,367.-morning*103.)
    var nr:=clampf((q.x-p.x)*.007,.0,1.)
    var sparkle:=k*nr
    _light(sun,Vector2(282.,191.),HONEY,.37*sparkle)
    for i in 13:
        var r:=i/12.
        var x:=lerpf(-313.,1590.,r)
        var v:=.21+.64*absf(r-.5)+.095*sin(5.43*i+t*2.69)
        _beam_road(sun+Vector2(-19,4),sun+Vector2(19,4),
            Vector2(x-60.-31.*sin(t*2.1+i),556.),Vector2(x+109.+23.*sin(i*.5+t),565.),sparkle*v*.37)
    # The jamb uses planks from the same material as the doors. Only the
    # hinge rail is nailed to it. A projecting reveal catches the dawn.
    for side:float in [-1.,1.]:
        var win:=Vector2(640.+side*HINGE,-24.)
        var base:=win+Vector2(0.,582.)
        var depth:=Vector2(98.*side,0.)
        var wood:=GATE.get_size()
        _surface(GATE,Rect2(Vector2(.095,.204)*wood,Vector2(.163,.231)*wood),
            PackedVector2Array([win,win+depth,base+depth+Vector2(0.,27.),base]),
            PackedColorArray([Color(.71,.64,.86,k),Color(.61,.67,.8,k),Color(.56,.54,.68,k),Color(.62,.62,.79,k)]))
        var rail:=Vector2(13.*side,0.)
        _plane(win,win+rail,base+rail,base,Color("171322",.75*k),Color("170f24",.72*k))
        _reed(win+rail,base+rail,1.4,PEACH,(.18+.28*morning)*k)
        _reed(win+rail*5.,base+rail*5.,2.,VIOLET,k*.22)
        _light(win+Vector2(0.,491.),Vector2(49.,125.),PEACH,k*morning*.13)
        _light(base,Vector2(211.,45.),INK,k*.61)
        for j in 3:
            var v:=win+Vector2(-3.*side,85.+j*191.)
            var bar:=Vector2(111.*side,0.)
            _surface(GATE,Rect2(Vector2(.036,.112)*wood,Vector2(.326,.067)*wood),
                PackedVector2Array([v,v+bar,v+bar+Vector2(0.,51.),v+Vector2(0.,54.)]),
                PackedColorArray([Color(.72,.7,.81,k)]))
    # Project the door's shadow onto the ground with the very same hinges.
    for pair:Vector2 in [Vector2(-1.,a1),Vector2(1.,a2)]:
        var foot:=_joinery(pair.x,pair.y,1.,1.,0.)
        var root:=_joinery(pair.x,pair.y,0.,1.,0.)
        _rect4(foot,root,root+Vector2(pair.x*204.,117.),foot+Vector2(pair.x*(55.+231.*nr),149.),
               Color("25203c",.88*k),Color("292442",k),Color("281b39",.02*k),Color("261c37",.21*k))
        _leaf(pair.x,pair.y,.61*burst+.24*morning+.16,k)
    var wash:=k*(.07+.34*burst+.18*nr)
    _beam_road(p,q,Vector2(p.x-155.,680.),Vector2(q.x+155.,680.),wash)
    _light(sun,Vector2(470.,284.),SUN,k*burst*.33)
    _light(sun,Vector2(140.,111.),FILM,sparkle*(.12+.43*burst))
    _light(Vector2(640.,338.),Vector2(36.+189.*burst,401.),SUN,.38*k*(1.-morning))
    _embers(t*.55,Vector2(640.,377.),Vector2(409.,204.),k*(.42+.56*nr),58,FILM)
    _embers(t*.86,Vector2(618.,412.),Vector2(520.,176.),k*nr*.9,33,HONEY)

