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
    var k:=r*_fade*(1.-.07*guard-.1*_dense)
    var lift:=sin(_time*1.23)*3.
    var at:=Vector2(-141.-36.*guard,-174.-16.*guard+lift+29.*(1.-arrive))
    var radius:=(63.-23.*guard-4.*_dense)*(.74+.26*arrive)
    var dawn:=at+Vector2(.09,-.42)*radius
    _light(at,Vector2.ONE*radius*1.62,DUSK,k*.6)
    _light(dawn,Vector2.ONE*radius*1.16,PEACH,k*(.32+.1*_breath+.22*_pulse_warm))
    # The original landscape becomes a round pool of dawn in a sliver of moon.
    # The atlas window leaves the doorway, hinges and stone threshold outside.
    var extent:=Vector2.ONE*radius
    var diagonal:=Vector2(radius,-radius)
    _surface(HOUSES,Rect2(239.,207.,192.,316.),PackedVector2Array([
        at-extent,at+diagonal,at+extent,at-diagonal]),PackedColorArray([Color(1.,1.,1.,k)]),11.)
    var glint:=.65+.19*_breath+.16*_pulse_warm
    _rim(at,extent*1.047,1.12,4.59,.68,Color(GILT,k*.93),.08*sin(_time))
    _rim(at,extent*1.102,1.96,3.98,.38,Color(FILM,k*.78),.14*sin(_time))
    _light(dawn,Vector2(26.,20.),SUN,k*(.13+.58*_pulse_warm))
    _spark(dawn,4.4+5.2*_pulse_warm,FILM,k*glint,.07)
    # Asymmetrical vapour catches the two differently coloured replies.
    for i in 2:
        var direction:=1. if i==0 else -1.
        var p:=at+Vector2(direction*(.68+.09*sin(_time*1.2+float(i)*2.)),.54-.98*i)*radius
        var q:=radius*(.00248-.00091*i)
        _fixed(SHORE,F_SPUME,p,Vector2(353.,282.),Vector2(direction*q,q*.72),-.09,
            Color(1.,.965,.947,k*(.88-.16*i)))
        _light(p,Vector2(35.,15.),AURORA,k*_pulse_cool*.52)
    var star:=at+Vector2.from_angle(1.95+.09*sin(_time*.87))*radius*1.054
    _spark(star,5.,HONEY,k,.21)
    var t:=(.08*sin(_time*1.85)+.18*(1.-arrive))
    var pivot:=star+Vector2(0.,radius*.059).rotated(t)
    _silk(star,star,pivot,pivot,1.15,GILT,k)
    _stamp(HOUSES,LAMP,Vector2(942.,47.),pivot,radius*.00158,t,k)
    _light(pivot+Vector2(0.,radius*.37).rotated(t),Vector2(15.,19.),SUN,k*glint*.66)
    _star_drift(at+Vector2(-.65,.6)*radius,1.94*radius,1.44*radius,k*.93,true,9)

# Twelve courses recede along a winding ridge. They are ornamental and
# deliberately do not claim to expose the current exhaust pile count.
func _ridge(t:float) -> Vector2:
    return Vector2(180.-381.*t,-1.-22.*t-7.*sin(3.*PI*t)*sin(PI*t))

func _citadel() -> void:
    var r:=_amt(Sign.RAMPART)
    if r<.001:return
    var k:=_fade*r
    var age:=_age[Sign.RAMPART]
    var guard:=_amt(Sign.WARDEN)
    var crest:=1.22-fposmod(age*.29,1.)*1.52
    var color:=Color("ffe8ac")
    var ash:=Color("b0aed1")
    var pts:=PackedVector2Array()
    var uv:=PackedVector2Array()
    var tint:=PackedColorArray()
    var ix:=PackedInt32Array()
    for j in 12:
        var i:=11-j

        var a:=float(i)/12.
        var b:=float(i+1)/12.
        var v:=(a+b)*.5
        var pos:=_ridge(v)
        var rise:=_swing((age-v*.54)/.48)
        var mixin:=k*rise
        if mixin<.003:continue
        var pulse:=exp(-pow((v-crest)*10.,2.))
        var left:=_ridge(b)-Vector2(1.,0.)
        var right:=_ridge(a)+Vector2(1.,0.)
        var breath:=(1.-.19*guard)*(1.-.11*_dense)
        var front:=right-Vector2(0.,(58.-33.*a+14.*sin(TAU*a)*sin(TAU*a))*breath*rise)
        var rear:=left-Vector2(0.,(58.-33.*b+14.*sin(TAU*b)*sin(TAU*b))*breath*rise)
        var tone:=Color.WHITE.lerp(ash,.04+v*.84)
        tone+=Color(.25,.17,.09,0.)*pulse
        var m:=pts.size()
        pts.append_array(PackedVector2Array([rear,front,right,left]))
        uv.append_array(PackedVector2Array([Vector2(219.,714.),Vector2(417.,714.),Vector2(417.,1218.),Vector2(219.,1218.)]))
        for n in 4:tint.append(Color(tone,mixin*(1.-.21*v)))
        ix.append_array(PackedInt32Array([m,m+1,m+2,m,m+2,m+3]))
        var cap:=rear.lerp(front,.5)+Vector2(0.,4.)
        _light(cap-Vector2(0.,3.),Vector2(20.,12.),color,pulse*mixin*.47)
        _spark(cap,4.3,color,pulse*mixin,.1)
    if pts.size()>0:
        for n in uv.size():uv[n]=uv[n]/HOUSES.get_size()+Vector2(2.,0.)
        _mesh(HOUSES,pts,uv,tint,ix)
    for i in 3:

        var t:float=[.991,.877,.047][i]
        var rise:=_swing((age-.48*t)/.61)
        var mixin:=k*rise
        var base:=_ridge(t)
        var p:=base+Vector2(0.,4.+23.*(1.-rise))
        var tower:float=[.071,.132,.19][i]*(1.-.13*guard)
        var a:=exp(-pow((t-crest)*6.,2.))
        _cast(base,226.*tower,mixin)
        if i==2:
            _crown(p,tower,mixin,a)
        else:
            _stamp(HOUSES,BEACON,Vector2(940.,1222.),p,tower,0.,mixin*(1.-.38*t),Color.WHITE.lerp(ash,t*.65),1.,true)
        var lamp:=p-Vector2(0.,293.)*tower
        _light(lamp,Vector2(116.,145.)*tower,HONEY,mixin*(.41+.16*_breath+.36*a))
        var fire:=p-Vector2(0.,573.)*tower
        _light(fire,Vector2(109.,149.)*tower,PEACH,mixin*(.45+.37*a))
        _spark(fire,33.*tower,HONEY,mixin*(.78+.2*a),.08)
        if i!=2:_star_drift(fire,174.*tower,131.*tower,mixin*.82,true,4)

# Only the sparks closest to the viewer may cross the actor. The stonework
# stays on the far plane even at the peak of a lunge.
func _beacon_ash() -> void:
    var r:=_amt(Sign.RAMPART)
    if r<.001:return
    var rise:=_swing((_age[Sign.RAMPART]-.48*.047)/.61)
    var tower:=.19*(1.-.13*_amt(Sign.WARDEN))
    var fire:=_ridge(.047)+Vector2(0.,4.+23.*(1.-rise)-573.*tower)
    _star_drift(fire,174.*tower,131.*tower,r*_fade*rise*.82,true,4)

func _crown(base:Vector2,s:float,k:float,wave:float) -> void:
    var center:=base+Vector2(0.,-406.)*s
    _stamp(HOUSES,BEACON,Vector2(940.,1222.),base,s,0.,k,Color(.934,.927,1.),1.)
    var stone:=Color("847493")
    for d in [-1.,1.]:
        var x:=Vector2(.726*s*float(d),0.)
        var y:=Vector2(0.,s*.705)
        var tip:=center+271.*x-201.*y
        var root:=center+27.*x+68.*y
        _pane(root,center+211.*x+114.*y,center+277.*x-49.*y,tip,
            root,center+72.*x-24.*y,center+187.*x-48.*y,tip,Color(stone,k),Color(FILM,k),12)
        _pane(root,center+221.*x+22.*y,center+210.*x-63.*y,tip,
            root,center+76.*x+38.*y,center+195.*x-79.*y,tip,Color(GILT,.48*k),Color(SILVER,.63*k),10)
        var lit:=center+145.*x
        _stroke(lit-Vector2(0.,4.),lit+Vector2(0.,-2.),lit+41.*x,lit+65.*x+26.*y,.92,Color(GOLD,.81*k),Color(PEARL,k),6)
        _silk(root,center+206.*x+77.*y,center+250.*x-41.*y,tip,1.6,SUN,k*(.58+.38*wave))
    _stamp(SHORE,F_SCALE,Vector2(940.,678.),center-Vector2(0.,39.)*s,s*.31,-.074,k,Color(.94,.955,1.))
    _light(center,Vector2(19.,19.),SUN,k*(.38+.32*wave))
    _spark(center,5.3,HONEY,k,.06)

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



