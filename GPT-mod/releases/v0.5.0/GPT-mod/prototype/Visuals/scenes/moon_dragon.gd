extends "res://Liubai/scenes/moon_gate.gd"
## R26. The face stays on one rigid bone. The spine, both shoulders and
## the trailing locks have their own local clocks and settle after the bow.
const SNOUT:=Vector2(137.,961.)
const OCCIPUT:=Vector2(810.,592.)
const TIE:=Vector2(834.,376.)
const KEEL:=Vector2(1163.,936.)
const ALULA:=Vector2(712.,482.)
const DEEPICE:=Color("5b76a2")

func _shoulder(origin:Vector2,t:float,side:float,k:float) -> void:
    var up:=_swing((t-.045)/.566)
    var brake:=_beat(t,.361,.672,1.094)
    var settle:=_swing((t-1.05)/.67)
    var sweep:=.92-.51*up+.22*brake-.31*settle+.037*sin(5.3*t)
    var twist:=.35-.64*up+.18*brake+.083*sin(t*5.3-1.2)+.28*settle
    var far:=side<0.
    var span:=.51 if far else .614
    var lum:=.57 if far else .692
    var points:=PackedVector2Array()
    var coords:=PackedVector2Array()
    var cols:=PackedColorArray()
    const RIBS:=15
    const CORDS:=5
    for j in CORDS+1:
        var v:=float(j)/CORDS
        for i in RIBS+1:
            var u:=float(i)/RIBS
            var p:=F_WING.position+F_WING.size*Vector2(u,v)
            var blade:=(p-ALULA)*Vector2(-1.,1.)*span
            # Each ray turns away from the screen. The flexible edge lags the wrist.
            var phi:=sweep+.30*(1.-u)+.18*(v-.6)
            var depth:=(blade.x*sin(phi)+sin(PI*u)*v*56.)+(.25 if far else -.19)*blade.y
            var cord:=Vector2(blade.x*cos(phi),blade.y)
            cord.y+=v*v*(1.-u)*(.6*blade.x*sin(t*4.7-3.*(1.-u))*.146+13.)
            cord=cord.rotated(twist+.29*(1.-u)*sin(5.04*t-1.65))
            var pt:=origin+Vector2(side*cord.x,cord.y)*(1070./(1070.+depth))
            var shade:=lum+.16*(1.-v)+.135*(1.-u)-.109*u
            points.append(pt)
            coords.append(p/PLUMES.get_size())
            cols.append(Color(.916*shade,.995*shade,1.129*shade,k))
    _mesh(PLUMES,points,coords,cols,_quad_grid(RIBS,CORDS))

func _vertebrae(a:Vector2,b:Vector2,c:Vector2,d:Vector2,t:float,k:float) -> void:
    var points:=PackedVector2Array()
    var uv:=PackedVector2Array()
    var cols:=PackedColorArray()
    const LINKS:=32
    const CROSS:=8
    for j in CROSS+1:
        var v:=float(j)/CROSS
        var s:=v*2.-1.
        for i in LINKS+1:
            var u:=float(i)/LINKS
            var p:=a.bezier_interpolate(b,c,d,u)
            var normal:=a.bezier_derivative(b,c,d,u).normalized().orthogonal()
            var w:=52.+48.*smoothstep(.01,.85,u)+3.6*sin(6.*t-6.*u)
            var pt:=p+normal*(1.-2.*v)*w
            var coord:=F_NECK.position+F_NECK.size*Vector2(u,.5+.5*s*absf(s)*.32+s*.33)
            var tone:=(.988-.266*smoothstep(.55,.91,u))*(1.-.13*s*s+.11*sin(v*PI))
            points.append(pt)
            uv.append(coord/PLUMES.get_size()+Vector2(14.,0.))
            cols.append(Color(tone*.931,tone*.992,tone*1.102,k*(1.-.15*s*s)))
            if i==0 and j==CROSS/2:_joint_end=pt
    _mesh(PLUMES,points,uv,cols,_quad_grid(LINKS,CROSS))

# Each mass of hair is fastened at one end. A chain of turning tangents
# preserves arc length; only the ends lift when the head changes direction.
func _sidelock(pin:Vector2,size:float,yaw:float,t:float,k:float,light:float) -> void:
    var points:=PackedVector2Array()
    var uv:=PackedVector2Array()
    var cols:=PackedColorArray()
    var start:=pin-Vector2((TIE.x-F_TRESSES.position.x)*size,0.).rotated(yaw)
    const SEGS:=18
    var last:=start
    for i in SEGS+1:
        var u:=i/float(SEGS)
        var theta:=yaw+(.173*sin(t*5.92-u*3.57)+.145*sin(t*3.47-u*2.13))*u
        theta+=.159*_beat(t-.14*u,.46,.849,1.27)*u
        var fwd:=Vector2.from_angle(theta)
        if i!=0:last+=fwd*F_TRESSES.size.x*size/SEGS
        for j in 2:
            var p:=F_TRESSES.position+F_TRESSES.size*Vector2(u,j)
            var lum:=light+.09*u-.072*j
            points.append(last-fwd.orthogonal()*(p.y-TIE.y)*size*.89)
            uv.append(p/PLUMES.get_size())
            cols.append(Color(lum*.96,lum,lum*1.069,k))
    _mesh(PLUMES,points,uv,cols,_quad_grid(1,SEGS))

func _barbels(m:Transform2D,t:float,k:float) -> void:
    # Anchor at the side of the snout, clear of the eye, with the ends
    # floating higher as the jaw dips into the updraft from the boat.
    var breath:=_beat(t,.73,1.024,1.43)
    var p:=m*Vector2(216.,957.)
    var q:=p+Vector2(51.,23.-15.*breath)
    var r:=p+Vector2(128.,27.+21.*sin(t*6.-.8))
    var s:=p+Vector2(205.,-28.+23.*sin(t*6.-1.55))
    var c:=s+(s-r)*.93
    var d:=s+Vector2(119.,-44.-22.*sin(t*5.-2.6))
    var e:=s+Vector2(167.,-76.-23.*sin(t*6.28-2.91))
    _stroke(p,q,r,s,1.75,Color(FILM,k),Color(TINT,k),21,.0,1.,.012)
    _stroke(s,c,d,e,1.27,Color(FILM,k),Color(TINT,k),19,.0,1.,.75)
    _silk(p,q,r,s,1.14,SILVER,k,1.,0.,26)
    _silk(s,c,d,e,.98,SILVER,k,1.,0.,26)
    var h:=m*Vector2(181.,906.)
    _stroke(h,h+Vector2(-36.,-8.),h+Vector2(-72.,-77.-19.*sin(t*4.6)),
        h+Vector2(-52.+24.*sin(t*5.65),-126.+22.*sin(t*3.6)),1.49,Color(SILVER,k*.89),Color(HONEY,k*.78),27,0.,1.,.61)

func _folded_light(boat:Vector2,t:float,k:float) -> void:
    var pulse:=_beat(t,.792,1.023,1.52)
    var sail:=_swing((t-.389)/.43)
    var rocking:=sin(t*11.25)*.053-.089*(1.-sail)+.064*pulse
    var scale_b:=.072+.12*sail
    var tint:=Vector2.ONE*scale_b
    var pool_k:=k*smoothstep(.689,.82,t)
    var thr:=_air(t,.333,.491,.729,1.011)*k
    if thr>.004:
        var knot:=boat+Vector2(-55.,-48.)*sail
        _silk(_hand,_hand+Vector2(93.,-17.),knot+Vector2(-97.,26.),knot,1.32,HONEY,thr,1.,0.,24)
        _spark(_hand,10.,FILM,thr,.14)
    if pool_k>.003:
        var water:=Vector2(boat.x,495.)
        _fixed(PLUMES,F_BOAT,water,KEEL,tint*Vector2(1.,-.91),-rocking,Color(1.,1.18,1.27,pool_k*.77),8.)
        _light(water,Vector2(163.,31.),GOLD,pool_k*(.38+.36*pulse))
        for j in 4:
            var wave:=fposmod((t-.59)*.817+.25*j,1.)
            var radius:=Vector2(318.,39.)*(.07+wave)
            var alpha:=pool_k*sin(PI*wave)*.91
            _rim(water,radius,.2,2.92,1.68,Color(SUN,alpha))
            _rim(water,radius,3.25,6.,1.23,Color(SILVER,.73*alpha))
    _light(boat-Vector2(0,29.),Vector2(98.,77.),GOLD,k*(.41+.55*pulse))
    _fixed(PLUMES,F_BOAT,boat,KEEL,tint,rocking,Color(1.06+.38*pulse,1.11+.42*pulse,1.28+.39*pulse,k))
    var wick:=boat+Vector2(0,-311.*scale_b).rotated(rocking)
    var star:=k*(.19+.81*pulse)
    _light(wick,Vector2(51.,69.),HONEY,star*.93)
    _spark(wick,18.+21.*pulse,FILM,star,.03+sin(t*6.)*.135)
    var trail:=k*_beat(t,.648,.944,1.358)
    if trail>.003:
        var radiance:=_nose.lerp(wick,_swing((t-.785)/.316))
        _light(radiance,Vector2(72.,43.),HONEY,.66*trail)
        _silk(_nose,_nose+Vector2(-17,12),wick+Vector2(28,-21),wick,2.02,FILM,trail,1.,0.,17)
        _spark(radiance,12.,SUN,.91*trail,t*.27)
    _embers(t*.915,wick+Vector2(1.,-23.),Vector2(192.,115.),star,28,HONEY)

func _moonrise(t:float,k:float,x:float) -> void:
    if k<.002:return
    var sail:=_swing((t-.389)/.43)
    var arrive:=_swing((t-.117)/.632)
    var greet:=_swing((t-.434)/.573)
    var rise:=_swing((t-1.047)/.738)
    var pulse:=_beat(t,.742,.995,1.285)
    var ready:=_swing((t-.086)/.499)
    var catchlight:=_beat(t,.164,.66,1.56)
    var angle:=.233-.327*greet+.214*rise+.012*sin(t*6.58)
    var scale_h:=.279+.084*arrive-.021*rise
    var dest:=Vector2(x-102.+37.*rise,491.-6.1*pulse+3.*sin(12.3*t))
    # The bow joins the same current after leaving the moving wrist. Its
    # arc is independent of which display frame sampled the release.
    var route:=_wake.lerp(Vector2(x-264.,366.),_swing((t-.405)/.243))
    _skiff_spot=route.lerp(dest,sail)+Vector2(13.,-25.)*sin(PI*sail)
    _nose=Vector2(x-37.+207.*(1.-arrive)+57.*(1.-greet)+78.*rise,
                 335.+167.*(1.-ready)+104.*greet-101.*rise+4.5*pulse+2.9*sin(t*5.27))
    var m:=Transform2D(angle,Vector2.ONE*scale_h,0.,_nose).translated_local(-SNOUT)
    _joint=m*OCCIPUT
    var k_body:=_air(t,.246,.459,1.516,1.936)*k
    var k_ship:=_air(t,.316,.414,1.59,1.945)*k
    var horizon:=Vector2(640.,299.-18.*arrive)
    var bg:=Vector2(1336.,680.)*(1.+.039*ready+.017*t)
    _poster(HARBOR,Rect2(horizon-bg*.5,bg),Color(1.,1.,1.,.966*k),1.)
    _embers(t*.69,Vector2(566.,280.),Vector2(966.,383.),k*.78,48,SILVER)
    var water:=Vector2(x+176.,486.)
    if k_body>.003:
        var spine:=_joint
        var swing:=_beat(t,.418,1.117,1.789)
        var b:=spine+Vector2(236.+32.*swing,-114.-32.*swing)
        var c:=Vector2(x+530.+46.*sin(t*4.33-.4),363.+7.*swing)
        var d:=water+Vector2(-12.,91.)
        var shoulder:=spine.bezier_interpolate(b,c,d,.395)
        _light(m*Vector2(504.,469.),Vector2(362.,325.),SILVER,k_body*.45)
        _shoulder(shoulder+Vector2(-13.,57.),t-.118,-1.,k_body*.862)
        _shoulder(shoulder+Vector2(36.,59.),t,1.,k_body)
        _vertebrae(spine,b,c,d,t,k_body)
        _sidelock(m*Vector2(837.,562.),.536,.342-.175*rise,t-.211,k_body,.846)
        _sidelock(m*Vector2(786.,425.),.482,-.304+.164*greet,t-.168,k_body,.96)
        _fixed(FACE,Rect2(Vector2.ZERO,FACE.get_size()),_nose,SNOUT,Vector2.ONE*scale_h,angle,
            Color(.978+.061*catchlight,1.,1.015,k_body),2.)
        _barbels(m,t,k_body)
        _shimmer(water,201,61,k_body,t,SILVER)
        _light(_nose,Vector2(74.,62.),SUN,k_body*pulse*.44)
    if k_ship>.002:_folded_light(_skiff_spot,t,k_ship)

