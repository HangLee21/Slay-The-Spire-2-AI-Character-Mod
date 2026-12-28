extends "res://Liubai/scenes/place_clock.gd"
## Architecture is anchored to the actor's floor. Rise through the floor
## in overlapping beats; torches and water continue after it settles.
func _footprint() -> void:
    var frost:=_amt(Sign.FLOE)
    if frost<.001:return
    var k:=frost*_fade
    var open:=_glide(Sign.FLOE)
    var p:=Vector2(14.,-5.)
    _light(p,Vector2(174.,18.),BRINE,k*.47)
    _fixed(SHORE,F_ICE,p,Vector2(332.,940.),Vector2(.516,.178)*(.61+.39*open),
        0.,Color(.97,1.02,1.1,.949*k),5.)
    var touch:=.34+.29*_breath+.34*_pulse_cool
    _light(Vector2(55.,-7.),Vector2(57.,9.),ICE,k*touch*.37)
    for i in 13:
        var a:=_seed(i+31)
        var t:=fposmod(_time*.234+_seed(i+226),1.)
        var center:=Vector2((-1. if i%2 else 1.)*(64.+a*77.),-3.-t*(13.+a*19.))
        _fleck(center,Vector2(1.,-3.*a-1.),.95,Color(PEARL,k*sin(PI*t)*.83),Color(ICE,k*.17))
    for i in 4:
        var f:=fposmod(_time*.43+.267*i,1.)
        var sparkle:=_air(f,.08,.22,.26,.51)
        _spark(p+Vector2([47.,-121.,114.,76.][i],[-3.,-4.,-6.,2.][i]),3.8+1.4*open,AURORA,k*sparkle,.09)

func _high_pass() -> void:
    var r:=_amt(Sign.RUIN)
    if r<.001:return
    var age:=_age[Sign.RUIN]
    var door:=_amt(Sign.DOOR)
    var shade:=_fade*r*(1.-.25*_dense)
    for i in 2:
        var rise:=_swing((age-i*.158)/.68)
        var x:=-124. if i==0 else 112.
        var p:=Vector2(x,-10.+58.*(1.-rise))
        var k:=shade*rise*(1.-.96*door if i==0 else 1.)
        var h:=(.396 if i==0 else .316)-.058*_dense
        _cast(Vector2(x,-9.),61.,k)
        _stamp(SHORE,F_RUIN,Vector2(949.,598.),p,h,.0,k*.93,Color(.82,.88,1.04),1.,i==1)
        _light(p+Vector2(-13.,-506.*h),Vector2(47.,32.),SUN,k*(.127+.064*_breath),-.51)
        _star_drift(p-Vector2(0.,h*439.),57.,48.,k*.62,true,6)
    var drift:=fposmod(_time*.274,.999)
    var pass_a:=_air(drift,0.,.129,.38,.565)*shade
    if pass_a>.002:
        var trail:=Vector2(-133.,-101.)
        var top:=Vector2(-27.,-42.)
        var below:=Vector2(57.,-233.)
        var far:=Vector2(151.,-190.)
        var tip:=_swing(drift/.45)
        var tail:=_swing((drift-.13)/.4)
        _silk(trail,top,below,far,1.55,FILM,pass_a*.89,tip,tail,24)
        _spark(trail.bezier_interpolate(top,below,far,tip),4.9,FILM,pass_a,.21)

func _sun_door() -> void:
    var r:=_amt(Sign.DOOR)
    if r<.001:return
    var arrive:=_glide(Sign.DOOR)
    var guard:=_amt(Sign.WARDEN)
    var g:=.442-.134*guard-.039*_dense
    var k:=r*_fade*(1.-.093*guard-.057*_dense)
    var landing:=Vector2(-95.+2.*guard,-17.-11.*_amt(Sign.RAMPART)+6.*guard)
    var at:=landing+Vector2(0.,38.*(1.-arrive))
    var day:=at+Vector2(9.,-343.)*g
    var brightness:=.23+.10*_breath+.34*(_pulse_warm+_pulse_cool)
    _cast(landing,102.,k)
    _light(day,Vector2(116,113),PEACH,k*brightness*.66)
    _stamp(HOUSES,ARCH,Vector2(337.,614.),at,g,.0,k,Color(.89,.948,.994),2.)
    _light(day,Vector2(32.,28.),SUN,k*brightness)
    _spark(day,4.8+3.2*brightness,FILM,k,.176)
    var sill:=at-Vector2(0.,77.)*g
    var reach:=Vector2(24.,-8.)
    var flame:=k*arrive*(.61+.36*_breath)
    _plane(sill-Vector2(29.,0.),sill+Vector2(28.,0.),reach+Vector2(36.,0.),reach-Vector2(79.,0.),
        Color(HONEY,.46*flame),Color(PEACH,0.))
    _star_drift(sill,138.,58.,k*.74,true,10)
    # The lantern is hinged on the moulding; its pool stays attached to the
    # glass, not to the background. The ring hangs clear of the door handle.
    var root_point:=at+Vector2(-195.,-379.)*g
    var angle:=.071*sin(_time*2.4)+.19*(1.-arrive)+.134*_pulse_warm
    var lamp_size:=g*.251
    var glass:=root_point+Vector2(0.,240.*lamp_size).rotated(angle)
    _stamp(HOUSES,LAMP,Vector2(942.,47.),root_point,lamp_size,angle,k)
    _light(glass,Vector2(24.,27.),HONEY,k*(.23+brightness*.51))

func _citadel() -> void:
    var r:=_amt(Sign.RAMPART)
    if r<.001:return
    var k:=_fade*r
    var stack:=_age[Sign.RAMPART]
    # A shallow, open horseshoe. Side walls recede from the viewer. The
    # central arch is left unbuilt so the feet and the step stay readable.
    var spread:=1.-.048*_dense
    var well:=Color(.922,.917,.978)
    var feet:=-1.-2.*_amt(Sign.FLOE)
    for i in 2:
        var side:=-1. if i==0 else 1.
        var foot:=Vector2(side*(178. if i==0 else 164.)*spread,feet-5.)
        var inner:=Vector2(side*47.*spread-3.,feet)
        var corner:=inner.lerp(foot,.56)+Vector2(0.,-1.)
        for j in 2:
            var a:=inner if j==0 else corner
            var b:=corner if j==0 else foot
            var lift:=_swing((stack-.087*j)/.507)
            var on:=k*lift
            var delta:=Vector2(0.,(1.-lift)*52.)
            var h0:float=[36.,48.][j]*spread
            var h1:float=[48.,58.][j]*spread
            var u:=a+delta-Vector2(side*3.86,0.)
            var v:=b+delta+Vector2(side*3.86,0.)
            var front:=u-Vector2(0.,h0)
            var rear:=v-Vector2(0.,h1)
            _cast(a.lerp(b,.5),35.,on*.74)
            var stones:=PackedVector2Array([front,rear,v,u])
            _surface(HOUSES,Rect2(36.,715.,572.,505.),stones,PackedColorArray([Color(well,on)]),1.)
        # A shadowed return on each inner edge closes the thickness of the wall.
        var close:=_swing(stack/.507)
        var base:=inner+Vector2(-side*3.86,(1.-close)*52.)
        var cap:=base-Vector2(0.,35.*spread)
        var step:=Vector2(-side*5.,-3.)
        _surface(HOUSES,Rect2(69.,736.,58.,464.),PackedVector2Array([cap,cap+step,base+step,base]),
            PackedColorArray([Color(.525,.488,.621,k*close)]),1.)
        var lift:=_swing((stack-.174-float(i)*.094)/.534)
        var on:=k*lift
        var p:=foot+Vector2(0.,4.+95.*(1.-lift))
        var tower:=(.172 if i==0 else .194)*spread
        _cast(foot,tower*257.,on)
        _stamp(HOUSES,BEACON,Vector2(940.,1222.),p,tower,.0,on,Color(.97,.97,1.),1.,i==1)
        var lantern:=p+Vector2(0.,-293.)*tower
        _light(lantern,Vector2(20,22),HONEY,on*(.43+.22*_breath+.25*_pulse_cool))
        _star_drift(lantern,56.,31.,on*.61,true,5)

func _cloud_breath() -> void:
    var plume:=_amt(Sign.CLOUD)
    if plume<.001:return
    for j in 3:
        var u:=fposmod(_time*.211+float(j)*.333333,1.)
        var r:=_air(u,0.,.178,.636,1.)*plume*_fade*(1.-.43*_dense)
        var start:=Vector2(20.,-211.)
        var front:=start+Vector2(174.*u,-62.*sin(PI*u)+21.*u)
        var size:=.064+.137*u
        _stamp(SHORE,F_SPUME,Vector2(324.,305.),front,size,-.44+.852*u,r*.971,Color(.963,1.,1.))
        _light(front,Vector2(43.,17.),SILVER,r*.201,-.44+.852*u)
        _silk(start,Vector2(42.,-226.),front-Vector2(25.,6.),front,1.28,SILVER,r*.71,1.,u*.947)
    _star_drift(Vector2(113.,-209.),59.,90.,plume*_fade*.47,false,8)

func _ferry() -> void:
    var ship:=_amt(Sign.SKIFF)
    if ship<.001:return
    var pos:=Vector2(110.+13.*sin(_time*1.36),-22.+2.4*sin(_time*3.31))
    pos.x+=34.*_amt(Sign.PILLOW)
    pos.y+=11.*_amt(Sign.PILLOW)
    pos.x+=74.*(1.-_glide(Sign.SKIFF))
    var k:=ship*_fade
    _light(pos,Vector2(68.,12.),BRINE,k*.49)
    for i in 3:
        var u:=fposmod(_time*.63+i*.326,1.)
        var rad:=Vector2(31.+u*36.,2.+u*6.)
        _rim(pos,rad,.03,2.9,1.4,Color(ICE,k*_air(u,.012,.21,.38,1.)*.886),0.,19)
    _stamp(LIBRARY,F_FERRY,Vector2(938.,1078.),pos,.136,.087*sin(_time*2.66),k)
    _spark(pos-Vector2(0.,31.),5.1,HONEY,k*(.74+.24*_breath),.43)
