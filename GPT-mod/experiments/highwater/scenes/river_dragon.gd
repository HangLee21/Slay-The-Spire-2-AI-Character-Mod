extends "res://Liubai/scenes/horizon.gd"
## The dragon is built in three moving spaces: water, articulated neck, skull.
## The pupil stays on the skiff while the jaw, whiskers, crest and antlers turn.
const MILK := Color("fffcf3")
const LILAC := Color("bcbbea")
const PERIWINKLE := Color("807eb0")
const SHELL := Color("efc6c1")
const INDIGO := Color("312547")
const RIME := Color("eafaff")

func _crown_horn(m:Transform2D,k:float,far:bool) -> void:
    var pear:=Color(RIME if far else MILK,k)
    var ochre:=Color(PERIWINKLE if far else SHELL,k)
    var a:=m*Vector2(138,-185)
    var c:=m*Vector2(293,-347)
    _pane(a,m*Vector2(118,-277),m*Vector2(276,-257),c,
          m*Vector2(194,-156),m*Vector2(198,-226),m*Vector2(293,-242),c,pear,ochre)
    _pane(m*Vector2(170,-191),m*Vector2(191,-247),m*Vector2(278,-237),c,
          m*Vector2(192,-164),m*Vector2(200,-233),m*Vector2(301,-228),c,Color(SUN,.7*k),Color(PERIWINKLE,.64*k))
    for i in 7:
        var u:=.16+i*.105
        var e:=a.bezier_interpolate(m*Vector2(118,-277),m*Vector2(276,-257),c,u)
        var z:=(m*Vector2(194,-156)).bezier_interpolate(m*Vector2(198,-226),m*Vector2(293,-242),c,u)
        _stroke(e,e+Vector2(4,12),z-Vector2(4,6),z,1.45,Color(PERIWINKLE,.6*k),pear,7)
    _silk(a,m*Vector2(118,-277),m*Vector2(276,-257),c,2.3,SUN,k,1.,0.,21)

func _mane_lock(a:Vector2,b:Vector2,c:Vector2,d:Vector2,w:float,k:float,light:Color,dark:Color) -> void:
    _stroke(a,b,c,d,w,Color(light,k),Color(dark,k),17,0.,1.,.58)
    _stroke(a,b-Vector2(0,w*.92),c-Vector2(0,w*.51),d,1.93,Color(PEARL,.98*k),Color(SHELL,.33*k),14,.11,.99)

func _iris(m:Transform2D,t:float,k:float) -> void:
    var a:=m*Vector2(88,-86)
    var d:=m*Vector2(157,-139)
    var lid:=1.-.91*_beat(t,.785,.879,1.048)
    var s:=m*Vector2(109,-112)
    var h:=m*Vector2(107,-80)
    var b:=m*Vector2(94,-124)
    var c:=m*Vector2(132,-110)
    _stroke(a,m*Vector2(82,-120),c,d,12.,Color(PERIWINKLE,.77*k),Color(LILAC,.08*k))
    _pane(a,b,c,d,a,b.lerp(h,lid),c.lerp(m*Vector2(142,-104),lid),d,Color(INDIGO,k),Color(FILM,k))
    var l:=s+Vector2(-2,5.+lid*3.)
    if lid>.135:
        _pool(l,Vector2(12.8,11.6*lid),Color("bd90e6",k),Color(INDIGO,k),-.57,23)
        _pool(l,Vector2(4.6,10.*lid),Color("180f37",k),Color("493164",k),-.13,14)
        _pool(l+Vector2(-3,2)*lid,Vector2(3.23,2.6*lid),Color(PEARL,k),Color(SUN,k),0.,10)
        _light(l+Vector2(2,2),Vector2(11,10),SHELL,k*.42)
    _stroke(a,b,c,d,4.56,Color("261e40",k),Color("603861",k),24,0.,1.,-.27)
    _stroke(m*Vector2(82,-103),m*Vector2(95,-139),m*Vector2(135,-120),m*Vector2(174,-167),
        7.,Color(MILK,k),Color(SHELL,.8*k),19)
    _light(s+Vector2(-3,4),Vector2(40,16),LILAC,k*.27,-.5)

func _skull(m:Transform2D,t:float,k:float) -> void:
    # Underjaw and back ear are shaded by the closer plane of the crown.
    var muzzle:=m*Vector2(0,0)
    var corner:=m*Vector2(22,17)
    var poll:=m*Vector2(231,-189)
    var nape:=m*Vector2(253,-77)
    var jaw:=m*Vector2(130,-46)
    _crown_horn(m.translated_local(Vector2(-32,-16)).scaled_local(Vector2(.877,.91)),k,true)
    _pane(muzzle,m*Vector2(52,27),m*Vector2(148,-118),nape,
          corner,m*Vector2(49,28),m*Vector2(125,-38),nape,Color(LILAC,k),Color(SHELL,k),20)
    _pane(muzzle,m*Vector2(-17,-56),m*Vector2(98,-186),poll,
          corner,m*Vector2(83,12),m*Vector2(94,-70),nape,Color(PEARL,k),Color(LILAC,k),28)
    _pane(m*Vector2(52,-80),m*Vector2(63,-137),m*Vector2(169,-215),poll,
          m*Vector2(48,-32),m*Vector2(136,-33),m*Vector2(169,-106),nape,Color(MILK,k),Color("c1c1e9",k),24)
    _pane(m*Vector2(138,-158),m*Vector2(203,-182),m*Vector2(234,-183),m*Vector2(297,-187),
          jaw,m*Vector2(236,-88),m*Vector2(264,-38),m*Vector2(297,-187),Color(LILAC,k),Color(PERIWINKLE,.75*k),18)
    # Long swept cheek tufts and crest share the skull roots but not their tips.
    for i in 7:
        var u:=i/6.
        var blow:=sin(7.5*t+u*4.)
        var w:=Vector2(9.*cos(4.*t+i),blow*(7.+6.*u))
        var tip:=m*Vector2(348.-98.*u+37.*sin(i*9.),-271.+128.*u)+w
        _mane_lock(m*Vector2(97.+60.*u,-126.+61.*u),m*Vector2(177+22.*u,-235.+160.*u)+.16*w,
           m*Vector2(262.+sin(i*2.)*26.,-169.+109.*u)+.67*w,tip,23.-8.*u,k,MILK if i%3!=0 else RIME,PERIWINKLE if i%2 else LILAC)
    _stroke(m*Vector2(113,-60),m*Vector2(208,-105),m*Vector2(222,-81),m*Vector2(273,-146),
        13.,Color(RIME,k),Color(SHELL,k),19,.0,1.,.4)
    _stroke(m*Vector2(129,-69),m*Vector2(161,-96),m*Vector2(214,-109),m*Vector2(221,-145),
        15.,Color(MILK,k),Color(LILAC,.28*k),18)
    # The profile is a single S from the nostril to the hairline.
    _pane(muzzle,m*Vector2(-18,-51),m*Vector2(61,-52),m*Vector2(67,-105),
          corner,m*Vector2(6,-30),m*Vector2(70,-65),m*Vector2(82,-102),Color(FILM,k),Color(MILK,k))
    _silk(muzzle,m*Vector2(-18,-51),m*Vector2(61,-52),m*Vector2(67,-105),3.2,SUN,k)
    _stroke(muzzle,m*Vector2(13,14),m*Vector2(15,19),corner,1.72,Color(SUN,k),Color(FILM,k),6)
    _stroke(corner,m*Vector2(54,19),m*Vector2(89,-40),m*Vector2(141,-54),2.2,
        Color(DUSK,.96*k),Color("a8616f",.84*k),16,.055,.91,.54)
    _stroke(m*Vector2(12,-2),m*Vector2(8,-24),m*Vector2(23,-19),m*Vector2(26,-32),
        4.7,Color(DUSK,k),Color("a96c85",k),13)
    _light(m*Vector2(27,-8),Vector2(59,25),SUN,k*.35,-.37)
    _iris(m,t,k)
    for i in 3:
        var root:=m*Vector2(76.+14.*i,-110.-11.*i)
        var crest:=m*Vector2(83.+27.*i,-151.-16.*i)+Vector2(sin(t*8.+i)*5.,-2.*i)
        _mane_lock(root,m*Vector2(76.+19.*i,-135.-22.*i),crest-Vector2(26,-3),crest,
            9.+i*2.1,k,MILK,LILAC)
    _crown_horn(m.translated_local(Vector2(28,5)),k,false)
    # Six-petal clasp, just behind the near horn. Do not put the flower over the eye.
    var pin:=m*Vector2(242,-178)
    for i in 6:
        var arm:=Vector2.from_angle(i*TAU/6.+.35)*23.
        _stroke(pin,pin+arm*.2+arm.orthogonal()*.3,pin+arm*.7, pin+arm,6.9,
            Color(PEARL,k),Color(SHELL,k),8)
    _spark(pin,11.,GOLD,k,.54)
    for i in 2:
        var w:=float(i*2-1)
        var v:=sin(6.*t+i)*26.
        var tip:=m*Vector2(238.+w*34.,-3.+w*41.)+Vector2(cos(t*5.)*27.,v)
        _silk(m*Vector2(33,-25),m*Vector2(135,-129.+w*9.),m*Vector2(114.,65.+w*23.),tip,1.52,HONEY,k,.99,.0,29)
    _silk(m*Vector2(14,-5),m*Vector2(-18,-44),m*Vector2(-72,-9),m*Vector2(-68,-74+sin(t*5.)*15.),
        1.26,SILVER,.9*k,1.,.0,23)

func _neck(m:Transform2D,water:Vector2,t:float,k:float) -> void:
    var a:=m*Vector2(154,-172)
    var d:=water+Vector2(14,0)
    var side:=Vector2(14.*sin(t*4.8),7.*cos(t*5.))
    var b:=m*Vector2(452,-292)+side
    var c:=water+Vector2(396,23.)+side
    var e:=m*Vector2(171,-67)
    var f:=m*Vector2(301,-161)+.35*side
    var g:=water+Vector2(208,-76.)+side
    var h:=water+Vector2(-81.,0.)
    _pane(a,b,c,d,e,f,g,h,Color("bbbdf0",k),Color("64669b",k),39)
    _silk(a,b,c,d,5.,RIME,k,1.,.0,33)
    _silk(e,f,g,h,3.1,SHELL,k,.99,.0,31)
    for i in 6:
        var j:float=(i+.5)/7.
        var p:=a.lerp(e,j)
        var q:=b.lerp(f,j)
        var u:=c.lerp(g,j)
        var v:=d.lerp(h,j)
        _stroke(p,q,u,v,21.,Color(RIME,k*.45),Color(LILAC,.0),27,.0,.96)
        _stroke(p,q,u,v,1.,Color(MILK,k*.68),Color(LILAC,.0),17,.13,.97)
        for n in 9:
            var t0:=.27+.069*n+.026*(i%2)
            var pt:=p.bezier_interpolate(q,u,v,t0)
            var axis:=p.bezier_derivative(q,u,v,t0).normalized()
            var bevel:=axis.orthogonal()*8.
            var r:=16.+_seed(n*i)*5.
            var light:=k*(.5+.4*sin(t*6.-t0*21.))
            _facet(pt-axis*5.,pt+bevel,pt+axis*r,Color(MILK,.0),Color(MILK,.41*light),Color(MILK,.74*light))
            _facet(pt-axis*5.,pt-bevel,pt+axis*r,Color(VIOLET,.0),Color(VIOLET,.35*k),Color(FILM,.54*light))
    for i in 6:
        var u:=i/5.
        var root:=a.bezier_interpolate(b,c,d,.13+u*.34)
        _mane_lock(root-Vector2(9,0),root+Vector2(60,-69),root+Vector2(101,-42+46.*u),
           root+Vector2(155.-71.*u,-103.+101.*u+17.*sin(t*5.+i)),12.-5.*u,k*.89,RIME,PERIWINKLE)

func _lantern(m:Transform2D,k:float) -> void:
    var a:=m*Vector2(-49,-10)
    var b:=m*Vector2(51,-10)
    var c:=m*Vector2(-26,16)
    var d:=m*Vector2(28,16)
    var z:=m*Vector2(0,1)
    var top:=m*Vector2(0,-34)
    var glow:=Color(MILK,k)
    var body:=Color(SUN,k)
    var dark:=Color("cd682a",k)
    _light(z,Vector2(114,90),GOLD,k*.45)
    _light(z,Vector2(88,47),SUN,k*.54)
    _facet(top,z,m*Vector2(-24,-2),glow,body,Color(PEACH,k))
    _facet(top,z,m*Vector2(29,-4),glow,dark,body)
    _facet(z,c,d,body,dark,body)
    _facet(z,c,a,dark,Color(PEACH,k),glow)
    _facet(z,d,b,body,dark,glow)
    _reed(a,z,1.84,PEARL,k)
    _reed(z,b,2.11,PEARL,k)
    _reed(c,d,1.25,PEARL,k)
    _reed(top,z,1.85,PEARL,k)
    _spark(top,9.,HONEY,k,.26)

func _dragon(t:float,k:float,x:float) -> void:
    var arrive:=smoothstep(.204,.744,t)
    var rise:=smoothstep(.852,1.44,t)
    var float_up:=_beat(t,.71,.96,1.35)
    var sail:=smoothstep(.289,.787,t)
    var neck_k:=_air(t,.322,.518,1.056,1.415)*k
    var water:=Vector2(x+114.,481.)
    _twilight(t,k,x,true)
    var moon:=Vector2(x-16.,257.-78.*smoothstep(.11,.96,t))
    var radius:=68.+52.*sail+11.*rise
    _light(moon,Vector2(372,325),Color("81dce9"),.48*k)
    _round(moon,radius,Color("96d7f2",.27*k),Color(FILM,.69*k),84)
    for i in 3:
        _rim(moon,Vector2.ONE*(radius+8.+i*6.),-.1+i+.5*t,4.85+i+.45*t,1.16,Color(FILM,k*(.99-i*.28)),.0,47)
    _embers(t,Vector2(x,320),Vector2(998,365),k,46,FILM)
    var boat:=_wake.lerp(Vector2(x-66.+52.*rise,459.-7.*float_up),sail)+Vector2(13.,-29.)*sin(sail*PI)+Vector2(0,2.8*sin(13.*t))
    var muzzle:=Vector2(x+121.*(1.-arrive)-3.+107.*rise,417.-184.*(1.-arrive)-128.*rise+4.*float_up)
    var m:=Transform2D(.18*(1.-arrive)-rise*.128+.009*sin(8.*t),muzzle)
    m=m.scaled_local(Vector2.ONE*(.77+.23*arrive-.05*rise))
    if neck_k>.006:
        _light(m*Vector2(159,-96),Vector2(298,232),SILVER,.42*neck_k)
        _neck(m,water,t,neck_k)
        _skull(m,t,neck_k)
    _shimmer(water-Vector2(0,11),196,68,k,t,SILVER)
    var touch:=_beat(t,.564,.794,1.136)*k
    var skiff:=_air(t,.299,.413,1.19,1.514)*k
    var thread:=_air(t,.42,.59,.745,.94)*k
    if thread>.003:
        var point:=boat+Vector2(-24,-5)
        _silk(_hand,_hand+Vector2(73.,5.),point+Vector2(-67.,44.),point,
            1.39,GOLD,thread,1.,0.,18)
        _spark(_hand,10.,FILM,thread,.14)
    _shimmer(boat+Vector2(0,13),76,63,skiff,t,SUN)
    for i in 4:
        var f:=fposmod(.82*t+.25*i,1.)
        _rim(boat+Vector2(0,16),Vector2(267.,39.)*f,.2,6.,1.54,Color(SUN,skiff*sin(PI*f)),.0,43)
    _lantern(Transform2D(.064*sin(9.*t),boat).scaled_local(Vector2.ONE*(.50+.5*sail)),skiff)
    _light(muzzle+Vector2(-8,10),Vector2(75,58),SUN,.43*touch)
    _silk(muzzle,muzzle+Vector2(-11,28),boat+Vector2(46,-37),boat-Vector2(0,29),1.8,SUN,touch)
    _spark(muzzle-Vector2(7,-5),35.*touch,HONEY,touch,-.2)
