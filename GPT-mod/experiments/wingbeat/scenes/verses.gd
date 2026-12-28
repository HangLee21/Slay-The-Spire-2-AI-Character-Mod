extends "res://Liubai/scenes/pen.gd"
## Accents from the picture and the previous turn. C# supplies the beat
## already chosen by the card rules. Drawing never recomputes the answer.
var _code := ""
var _opened := 0
var _answer := 0
var _upgraded := false

func begin_card(code: String, opened: int, answer: int, upgraded: bool) -> void:
    _code = code
    _opened = opened
    _answer = answer
    _upgraded = upgraded

func _unthread(t: float, hip: Vector2) -> void:
    if _answer == 0 or _opened == 0 or t < 12 or t >= 318:
        return
    var k := _beat(t,12,88,301)
    var travel := smoothstep(21,230,t)
    var from := hip+Vector2(-10,5)
    var vector := Vector2(58,-21)
    var tint := HONEY if _opened == 1 else ICE
    if _answer == 1:
        # Continuation. A claw pulls three threads in the same direction;
        # a wing spreads them along the hem like folded feathers.
        for i in 3:
            var u := float(i-1)
            var d := from + (vector+Vector2(12.,u*9.)) if _opened==1 else from+Vector2(-36.-11.*u,43.-21.*u)
            var b := from+Vector2(-21,32+u*4.)
            var c := d + Vector2(-26.,32.) if _opened==1 else d+Vector2(-6.,-34.)
            _silk(from,b,c,d,1.24,tint,k,.18+.82*travel,smoothstep(121,294,t),10)
    else:
        # Change. A warm line crosses a cold one and turns into a page.
        for i in 2:
            var v := 1. if i==0 else -1.
            _silk(from,from+Vector2(-24*v,37),from+Vector2(47,16*v),
                from+Vector2(69,10),1.7,HONEY if i==0 else ICE,k,.1+.9*travel,smoothstep(155,293,t))
        _page(from+Vector2(28+48*travel,1+28.*sin(PI*travel)),travel*.9,6.0*k,tint,k)
    _spark(from,7.*k,tint,k)

func _page(p: Vector2, tilt: float, r: float, edge: Color, a: float) -> void:
    var u := Vector2.from_angle(tilt)*r
    var v := u.orthogonal()*1.32
    var top := p+u+v
    var fold := p+u-v*.46
    var bottom := p-u-v
    _facet(top,p-u+v,bottom,Color(PEARL,a),Color(PEARL,a*.9),Color(edge,a*.67))
    _facet(bottom,top,fold,Color(PEARL,a),Color(PEARL,a),Color(SILVER,a*.55))
    _facet(bottom,fold,p+u*.38-v,Color(SILVER,a*.7),Color(PEARL,a),Color(edge,a))
    _silk(p-u*.49+v*.1,p-u*.21+v*.04,p+u*.1+v*.01,p+u*.5+v*.12,.75,edge,a)

func _reading(t: float, p: Vector2, book: bool) -> void:
    var k := _beat(t,42,161,382)
    var f := smoothstep(106,374,t)
    var scale := .45+.55*smoothstep(55,151,t)
    var n := 2 if book else 3
    for i in n:
        var side := i-.5 if book else i-1.
        var a := side*1.35 if book else side*.61
        var q := p+Vector2(21.*side*scale+34.*f,-38.*f-absf(side)*4.)
        _page(q,a*(.7+f),12.*scale,HONEY,k)
        _spark(q+Vector2(-14*side,-19),4.*k,ICE,k)
    if book:
        _silk(p-Vector2(29.,-.0),p-Vector2(13,5),p+Vector2(12,-5),p+Vector2(29.,0.),1.8,HONEY,k)

# True when the card has a dedicated cast shape instead of a default skiff.
func _special_cast(t: float, palm: Vector2, hip: Vector2) -> bool:
    var p := Vector2(maxf(palm.x+14.,hip.x+59.),palm.y-16.)
    var k := _beat(t,45,173,381)
    var f := smoothstep(67,334,t)
    match _code:
        "C13","U18","U20","U24","R12","R13","R14","R16":
            _reading(t,p,false)
        "C12","C15","U19","U22","R10","R15","U27":
            for i in 3:
                var q := p + Vector2(19.*i-12.,(1-i)*17)
                _silk(q+Vector2(-36,9),q+Vector2(0,10),q+Vector2(41,-19),q+Vector2(79,-7),
                    1.71,ICE,k,.31+.69*f,f*f,12)
                var mid := q+Vector2(-26.+72.*f,-10.+6.*cos(i+f*PI))
                if _code in ["C12","R15","U27"]:
                    for j in 3:
                        var axis := Vector2.from_angle(j*PI/3+f)*8.
                        _silk(mid-axis,mid-axis*.4,mid+axis*.6,mid+axis,1.15,SILVER,k)
                else:
                    _spark(mid,6.*k,HONEY,k)
        "C17":
            # Draw breath in from the closing wing, exhale in two long,
            # quiet curves. No energy number: the price may still fail.
            var lung := hip+Vector2(19,-35)
            for i in 3:
                var u := i-1.
                var a := lung + Vector2(69.-18.*u,52.+21.*u)
                _silk(a,a+Vector2(21.-14.*u,-51),lung+Vector2(59.,-30.+11.*u),lung,1.35,ICE if i==0 else PEARL,
                    _beat(t,12,77,186),smoothstep(14,112,t),smoothstep(53,184,t))
            var lift := _beat(t,102,183,354)
            _spark(lung,10.*lift,HONEY,lift,.23)
            for i in 2:
                var a := lung+Vector2(-2.,3.+7.*i)
                _silk(a,a+Vector2(43.,5.+18.*i),a+Vector2(98.,-18.+15*i),a+Vector2(89.+22.*i,-85.+4.*i),
                    2.4-.7*i,ICE if i else PEARL,lift,smoothstep(119,263,t),smoothstep(175,352,t))
        "U26":
            # A single larger scale slips between the wrists. This motion
            # starts before the card selection; it never signals a payout.
            var arc := smoothstep(59,326,t)
            var a := hip+Vector2(-24,16)
            var b := hip+Vector2(68,17)
            var c := hip+Vector2(81,-67)
            var d := hip+Vector2(49,-84)
            var scale_at := a.bezier_interpolate(b,c,d,arc)
            _silk(a,b,c,d,2.35,SILVER,k,arc,smoothstep(102,373,t))
            _scale(scale_at,-1.31+arc*2.4,16.*k,k,HONEY)
            _spark(scale_at+Vector2(6,-4),6.*k,HONEY,k,arc)
            for i in 3:
                var j := float(i)-1.
                var q := scale_at+Vector2(15.*j,9.+j*5.)*smoothstep(170,355,t)
                _scale(q,.84+j*.61,6.*k,k*.73,ICE)
        "C18","U14","R09","U23":
            for i in 6:
                var a := i*2.39+f*.94
                var q := p+Vector2.from_angle(a)*(26.+18.*f)*k
                q.y += 25.*(f-.43)
                _scale(q,a+1.15,(9.-.58*i)*k,k,HONEY if i%2 else ICE)
            _spark(p,13*k,HONEY,k)
        "U15","U17","R11":
            _curve(p,Vector2(21,30)*(.75+.52*f),.36,-PI,PI,2.3,ICE,k,.28+.72*f,smoothstep(225,338,t))
            _spark(p,16.*k,HONEY,k,.47)
        _:
            return false
    return true

# A luminous strip between two independent cubic silhouettes. The nearer
# edge catches the light and the far edge disappears back into the water.
func _veil(a: Vector2, b: Vector2, c: Vector2, d: Vector2,
        e: Vector2, f: Vector2, g: Vector2, h: Vector2,
        opacity: float, edge: float, steps := 14, horn := false) -> void:
    var k := _xy.size()
    for i in steps+1:
        var u := float(i)/steps
        var r := a.bezier_interpolate(b,c,d,u)
        var s := e.bezier_interpolate(f,g,h,u)
        var strength := opacity * (smoothstep(0.,.41,u) if horn else 1.)
        _vertex(r,Color(PEARL,strength*.76))
        _vertex(s,Color(HONEY if horn else SILVER,strength*.21))
        if i>0:
            _tri(k,k+1,k+2)
            _tri(k+2,k+1,k+3)
            k += 2
    _silk(a,b,c,d,edge,SILVER,opacity,1.,0.,steps)

# The prow picks up light first. This smaller golden hull stays on the
# water while the white muzzle dips towards it.
func _gold_boat(p: Vector2, size: float, glow: float, tilt: float) -> void:
    var x := Transform2D(tilt,p).scaled_local(Vector2.ONE*size)
    var bow := x*Vector2(19,-3)
    var aft := x*Vector2(-19,-2)
    var keel := x*Vector2(0,9)
    var l := x*Vector2(-10,8)
    var r := x*Vector2(10,8)
    var lip := x*Vector2(0,3)
    var top := x*Vector2(1,-12)
    var amber := Color(GOLD,glow)
    var lit := Color(PEARL,glow)
    var edge := Color(HONEY,glow)
    var rich := Color(.82,.41,.09,glow)
    _facet(top,x*Vector2(-9,1),lip,lit,edge,amber)
    _facet(top,lip,x*Vector2(9,1),edge,rich,amber)
    _facet(l,r,keel,amber,rich,amber)
    _facet(l,lip,r,edge,rich,amber)
    _facet(aft,lip,l,lit,amber,rich)
    _facet(bow,r,lip,lit,amber,edge)
    for corner: Vector2 in [aft,bow]:
        _silk(corner,corner.lerp(lip,.3),lip.lerp(corner,.3),lip,1.1,HONEY,glow,1.,0.,5)
    _spark(top,4.1*size,HONEY,glow,.16)

# R26, White Dragon Form. The same knot closes at the waist, then its
# loose end draws a guardian leaning down to the tiny boat on the water.
func _white_dragon(t: float, hip: Vector2) -> void:
    if t < 47. or t >= 414.:
        return
    var emerge := smoothstep(47,159,t)
    var touch := smoothstep(104,192,t)
    var lift := smoothstep(222,378,t)
    var ebb := smoothstep(273,404,t)
    var tide := sin(PI*smoothstep(74,399,t))
    var light := emerge*(1.-ebb)
    var drop := smoothstep(48,147,t)
    var boat := hip+Vector2(51.+17.*drop+15.*lift,11.+21.*drop-3.*tide)
    var nose := boat+Vector2(23.+18.*(1.-touch)+9.*lift,-4.-25.*(1.-touch)-19.*lift)
    var frame := Transform2D(.14*(1.-touch)-.06*tide+.17*lift,nose)
    frame = frame.scaled_local(Vector2.ONE*(.51+.49*emerge+.04*lift))
    # Reflection opens from the original ribbon; the lower neck curls back
    # to meet it, leaving a window of negative space below the jaw.
    var water := boat+Vector2(0,10)
    var wake := drop*(1.-smoothstep(314,414,t))
    _silk(hip+Vector2(8,6),water+Vector2(-25,0),water+Vector2(-27,9),water+Vector2(36,1),
        1.1,HONEY,wake,.28+.72*drop,smoothstep(205,389,t),13)
    _silk(water+Vector2(-31,1),water+Vector2(-17,9),water+Vector2(9,8),water+Vector2(20,5),
        1.26,SILVER,wake,drop,.49*lift,10)
    if light > .012:
        var stream := .86*light
        var crown := frame*Vector2(52,-50)
        var throat := frame*Vector2(41,-17)
        var end := water+Vector2(-26.-14.*tide,9.+5.*tide)
        var brow := frame*Vector2(0,-7)
        var chin := frame*Vector2(2,3)
        _veil(crown,frame*Vector2(126,-56),frame*Vector2(105,65),end,
            throat,frame*Vector2(105,-29),frame*Vector2(80,40),end,light,2.4,25)
        _silk(throat,frame*Vector2(105,-29),frame*Vector2(80,40),end,
            1.62,HONEY,stream,.95,.03,21)
        _silk(frame*Vector2(60,-45),frame*Vector2(123,-29),frame*Vector2(97,40),end,
            1.48,SILVER,stream*.86,.93,.25,19,true)
        # Twin swept horns, one set behind the bright edge of the forehead.
        for i in 2:
            var s := float(i)
            var a := frame*Vector2(25.+18.*s,-37.)
            var rise := smoothstep(73.+11.*s,158.+10.*s,t)
            var b := a.lerp(frame*Vector2(19.+21.*s,-63.),rise)
            var c := a.lerp(frame*Vector2(50.+36.*s,-60.),rise)
            var d := a.lerp(frame*Vector2(44.+42.*s,-88.+5.*s+12.*lift),rise)
            var back := Vector2(9.+2.*s,3.+2.*s)*rise
            var ridge := c+back*.46
            _veil(a,b,c,d,a+back,b+back,ridge,d,light*rise*(.72+.28*s),1.6,11,true)
            _silk(a+back,b+back,ridge,d,1.2,HONEY,stream*rise,1.,.12,11,true)
        _veil(brow,frame*Vector2(27,-21),frame*Vector2(6,-46),crown,
            chin,frame*Vector2(21,0),frame*Vector2(21,-13),throat,light,2.55,16)
        _silk(frame*Vector2(38,-47.7),frame*Vector2(47,-50.5),frame*Vector2(57,-51),frame*Vector2(67,-49.8),
            1.37,SILVER,stream,1.,0.,8)
        var tip := frame*Vector2(-2,-2)
        _facet(brow,tip,chin,Color(SILVER,.76*light),Color(HONEY,light),Color(HONEY,light*.21))
        _silk(brow,frame*Vector2(-3,-5),frame*Vector2(-2,3),chin,1.45,HONEY,light,1.,0.,6)
        _silk(chin,frame*Vector2(21,0),frame*Vector2(21,-13),throat,1.8,HONEY,light,1.,0.,11)
        _silk(frame*Vector2(-1,0),frame*Vector2(6,1),frame*Vector2(14,-6),frame*Vector2(15,-9),
            .74,HONEY,light,1.,0.,7)
        _silk(frame*Vector2(15,-23),frame*Vector2(4,-28),frame*Vector2(19,-40),frame*Vector2(9,-46),
            2.65,SILVER,stream,1.,0.,10,true)
        var plume := frame*Vector2(44,-30)
        _silk(plume,frame*Vector2(65,-55),frame*Vector2(82,-24),frame*Vector2(103,-55.-8.*lift),
            5.,SILVER,light,1.,0.,15,true)
        _silk(frame*Vector2(35,-19),frame*Vector2(56,-35),frame*Vector2(83,-10),frame*Vector2(106,-38.-12.*lift),
            3.7,SILVER,stream,1.,0.,15,true)
        _silk(frame*Vector2(48,-27),frame*Vector2(64,-27),frame*Vector2(72,-25),frame*Vector2(89,-34),
            1.07,HONEY,stream,1.,0.,11)
        var eye := frame*Vector2(22,-23)
        var corner := frame*Vector2(16,-18)
        var lid := frame*Vector2(32,-31)
        _facet(corner,frame*Vector2(19,-24),lid,Color(SHADE,light),Color(.21,.16,.32,light),Color(SHADE,.23*light))
        _facet(corner,frame*Vector2(25,-21),lid,Color(.49,.38,.77,light),Color(.41,.27,.64,light),Color(ICE,.5*light))
        _silk(corner,frame*Vector2(17,-27),frame*Vector2(26,-24),lid,1.33,PEARL,light,1.,0.,8,true)
        _spark(eye,4.,ICE,light,-.58)
        var knot := frame*Vector2(44,-33)
        for i in 6:
            var angle := PI*i/3.+.33*lift
            _scale(knot+Vector2.from_angle(angle)*3.,angle,3.*emerge,stream,HONEY)
        _spark(knot,2.4,HONEY,light)
        _spark(nose,4.7,HONEY,_beat(t,147,195,257),.31)
    _gold_boat(boat,.35+.65*drop,wake,.13-.18*drop+.12*lift)

func _accent(clip: String, t: float, palm: Vector2, hip: Vector2) -> void:
    if _code.is_empty() or clip.is_empty() or clip in ["Revive","Win"]:
        return
    _unthread(t,hip)
    var k := _beat(t,28,162,360)
    var f := smoothstep(40,340,t)
    match clip:
        "Attack":
            if _code in ["R02","U04","U09","R05"]:
                var q := palm+Vector2(48,-21)
                _spark(q,18.*k,HONEY,k,.37)
                _curve(q,Vector2(21,21)*(.48+f),f,-PI,PI,1.16,HONEY,k,.27+.73*f,smoothstep(171,324,t))
            elif _code in ["U01","C08","C10","R07"]:
                for i in 3:
                    var q := palm+Vector2(15.+i*15.,-26.*f+8.*i)
                    _scale(q,-.71,12.*k,k,ICE)
            elif _code in ["C04","C05","U05","R06"]:
                var q := palm+Vector2(37,-16)
                var v := Vector2(27,17)
                _silk(q-v,q-v*.6,q+v*.46,q+v,2.4,ICE,k,smoothstep(100,170,t),smoothstep(184,291,t))
        "Guard":
            if _code in ["B04","U21","U25"]:
                for i in 3:
                    var q := hip+Vector2(39.,3.+8.*i)
                    _silk(q,q+Vector2(5.,1.),q+Vector2(19,0.),q+Vector2(41,-9.),
                        1.65,HONEY,k,smoothstep(45,108,t),smoothstep(141,292,t),7,true)
            if _code in ["A01","R17","C19","U16","U17"]:
                var q := hip+Vector2(24,-3)
                for i in 5:
                    var v := Vector2.from_angle(-.9+i*.45)
                    var at := q+v*(75.+f*16.)
                    _scale(at,v.angle(),k*8.,k,ICE)
        "PowerUp":
            if _code == "R26":
                _white_dragon(t,hip)
            elif _code in ["U30","U32","U33","U34","R19","R23","A02"]:
                _reading(t,hip+Vector2(64,-21),true)
            elif _code in ["U28","U29","R18","R21","R25"]:
                for i in 6:
                    var a := TAU*i/6.+f*.73
                    _scale(hip+Vector2(0,-18)+Vector2.from_angle(a)*Vector2(54,42),a,9.*k,k,ICE)
    if _upgraded:
        for i in 3:
            _spark(hip+Vector2(-48-i*10,-28*f+i*16),k*4.,HONEY,k)
