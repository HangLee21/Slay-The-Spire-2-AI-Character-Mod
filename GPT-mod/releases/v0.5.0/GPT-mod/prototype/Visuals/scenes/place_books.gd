extends "res://Liubai/scenes/place_dragon.gd"
## Books and tools share one small working space to Liubai's right. The
## parchment turns through depth around a fixed binding. The printed cover,
## hanging ribbon, and metal corner clasps never stretch.
var binding:=Vector2.ZERO
var nib:=Vector2.ZERO
var _page_gap:=0.

func _leafing(pin:Transform2D,progress:float,k:float) -> void:
    if progress<.003 or progress>.997 or k<.002:return
    var pts:=PackedVector2Array()
    var tex:=PackedVector2Array()
    var tint:=PackedColorArray()
    const ACROSS:=14
    const WIDE:=6
    var life:=_air(progress,0.,.075,.921,1.)
    var rise:=sin(PI*progress)
    for j in WIDE+1:
        var v:=float(j)/WIDE
        var spine:=Vector2(306.,lerpf(158.,403.,v))
        var length:=lerpf(183.,248.,v)
        var x:=0.
        var z:=0.
        for i in ACROSS+1:
            var u:=float(i)/ACROSS
            var phase:=PI*progress+.48*rise*(.57-u+.27*v)
            if i>0:
                x+=cos(phase)*length/ACROSS
                z+=sin(phase)*length/ACROSS
            var p:=spine+Vector2(x,-z*.844-u*28.+.072*sin(PI*u)*length)
            var pixel:=pin*p
            var uv:=(spine+Vector2(u*length,-28.*u))/LIBRARY.get_size()
            var lum:=.971+.101*sin(phase)-.231*rise*(1.-u)-.12*(1.-v)
            pts.append(pixel)
            tex.append(uv+Vector2(12.,0.))
            tint.append(Color(lum,lum,lum+.056,life*k))
            if i==0:_page_gap=maxf(_page_gap,pixel.distance_to(pin*spine))
    _mesh(LIBRARY,pts,tex,tint,_quad_grid(ACROSS,WIDE))

func _volume(center:Vector2,zoom:float,tilt:float,k:float,turn:float) -> void:
    if k<.003:return
    var hinge:=Vector2(305.,299.)
    var pin:=Transform2D(tilt,Vector2(zoom,zoom),0.,center)
    pin.origin-=pin.basis_xform(hinge)
    _stamp(LIBRARY,F_BOOK,hinge,center,zoom,tilt,k,Color(.963,.99,1.),6.)
    _leafing(pin,turn,k)
    var star:=pin*Vector2(302.,227.)
    _light(star,Vector2(22.,18.),FILM,k*(.29+.35*sin(turn*PI)))
    _spark(star,3.43+2.*sin(PI*turn),HONEY,k*.84,.24)

func _slip(spot:Vector2,turn:float,span:float,t:float,k:float) -> void:
    # A supple page supported at the spine; the free edge bends into the
    # relative wind, lagging the broad rocking of the whole page.
    var pts:=PackedVector2Array()
    var tex:=PackedVector2Array()
    var tint:=PackedColorArray()
    const TILES:=12
    const RIBS:=6
    for j in RIBS+1:
        var v:=float(j)/RIBS
        var x:=-span*.5
        var z:=.0
        for i in TILES+1:
            var u:=float(i)/TILES
            var yaw:=.26*sin(t*3.17-3.62*u+.4*v)+.32*u*u-.16
            if i>0:
                x+=cos(yaw)*span/TILES
                z+=sin(yaw)*span/TILES
            var f:=328./(328.+z)
            var at:=Vector2(x* f,span*(v-.5)*f-.593*z)
            var uv:=(F_SHEET.position+F_SHEET.size*Vector2(u,v))/STATION.get_size()
            var light:=1.-.14*yaw
            pts.append(spot+at.rotated(turn))
            tex.append(uv)
            tint.append(Color(light,light,1.02*light,k))
    _mesh(STATION,pts,tex,tint,_quad_grid(TILES,RIBS))

func _reread(t:float,p:Vector2,k:float,full:float) -> void:
    if k<.004:return
    var orbit:=t*1.831
    var echo:=_pulse_cool+_pulse_warm
    # Front-to-back order changes only with the leaves held apart.
    var move:=sin(orbit)
    var shift:=cos(orbit)
    for i in 2:
        var side:=(1. if move>=0. else -1.)*(1.-2.*i)
        var z:=move*side
        var drift:=Vector2(15.+14.*shift*side,-6.-7.*shift*side)
        var x:=p+Vector2(0.,-47.*full)+drift+Vector2(-15.+13.*side+12.*shift*side,15.*z)
        x+=Vector2(11.,-12.)*echo*side
        var size:=(63.-12.*z)*(1.-.36*full)
        _slip(x,-.15+.17*shift*side-.23*z,size,t+side*.259,k*(.836-.142*z))
    _star_drift(p+Vector2(4.,-32.*full),39.,42.,k*.55,true,4)

func _ink_hook(at:Vector2,k:float) -> void:
    var arc:=.142*sin(_time*2.05)-.149
    var flick:=_beat(fposmod(_time,3.4),.92,1.4,2.94)
    var turn:=arc+.29*flick
    var center:=at+Vector2(3.,5.*flick)
    var g:=.146-.039*_dense
    _stamp(STATION,F_SWASH,Vector2(307.,915.),center,g,turn,k)
    var tip:=center+Vector2(270.,-218.).rotated(turn)*g
    var base:=center+Vector2(-203.,236.).rotated(turn)*g
    _spark(tip,4.3+2.01*flick,HONEY,k*.96,.67)
    _silk(base,base+Vector2(-13.,-31.),tip+Vector2(7.,39.),tip,1.18,GILT,k*.89)
    _light(center,Vector2(19.,16.),HONEY,k*.186)
    _star_drift(tip+Vector2(-19.,19.),24.,27.,k*.77,true,5)

func _reading() -> void:
    var tome:=_amt(Sign.TOME)
    var brush:=_amt(Sign.BRUSH)
    var feather:=_amt(Sign.FEATHER)
    var again:=_amt(Sign.REREAD)
    var hook:=_amt(Sign.STROKE)*(1.-.94*_dense*brush)
    var book:=maxf(tome,again)
    var t:=_time
    var hot:=_pulse_warm+_pulse_cool
    var open:=maxf(_glide(Sign.TOME)*tome,_glide(Sign.REREAD)*again)
    var tilt:=-.079+.066*sin(t*1.817)
    var scale_book:=.136+.018*tome-.016*_dense
    binding=Vector2(117.+5.*sin(1.471*t),-157.+6.*sin(t*1.918)-hot*6.)
    binding.y+=24.*(1.-open)
    _page_gap=0.
    if book>.002:
        var turn:=_swing((_time-_flip_time)/.776)
        var light:=book*_fade
        _light(binding,Vector2(71.,49.),PEACH,light*(.286+.163*hot))
        _reread(_age[Sign.REREAD],binding,again*_fade,tome)
        if tome>.002:_volume(binding,scale_book,tilt,_fade*tome,turn)
        _star_drift(binding-Vector2(0.,11.),61.,70.,light*.78,true,6)
    if hook>.002:
        var q:=Vector2(105.,-146.+5.*sin(t*1.95)+49.*maxf(book,brush))
        _ink_hook(q,hook*_fade)
    if brush>.002:
        var cycle:=fposmod(_age[Sign.BRUSH],3.1)
        var drag:=_swing(cycle/1.154)
        var lift:=_swing((cycle-1.071)/.603)
        var shift:=drag-_swing((cycle-1.63)/1.28)
        var pen_angle:=-.154+.114*sin(t*2.05)-.37*lift*(1.-shift)
        var alone:=Vector2(83.,-132.+4.*sin(t*1.9))
        var start:=alone.lerp(binding-Vector2(13.,1.),book)
        var prev:=start+Vector2(3.,-12.)
        var bend:=start+Vector2(18.,-3.)
        var last:=start+Vector2(26.,-1.)
        nib=start.bezier_interpolate(prev,bend,last,shift)
        nib.y-=13.*lift*(1.-_swing((cycle-2.46)/.6))
        nib.y-=hot*6.
        var light:=brush*_fade
        _silk(start,prev,bend,last,1.93,HONEY,light,drag,_swing((cycle-1.296)/1.07),14)
        _stamp(LIBRARY,F_PEN,Vector2(745.,573.),nib,.139-.027*book,pen_angle,light)
        _light(nib,Vector2(14.,12.),HONEY,light*(.46+.41*hot))
        _spark(nib,4.6,FILM,light,.36)
        if book<.5 and hook<.5:
            _silk(nib,nib+Vector2(-11.,17.),nib+Vector2(39.,8.),nib+Vector2(23.,21.),1.64,HONEY,light*.916)
    if feather>.002:
        var q:=Vector2(92.+17.*cos(t*1.534),-161.+13.*sin(2.117*t))
        q+=Vector2(-21.,-37.)*book+Vector2(-10.,-18.)*brush
        var size:=.11-.042*book-.008*brush
        var phi:=.24*sin(t*1.55)-.293-.25*brush
        var light:=feather*_fade
        _silk(q+Vector2(14.,-27.),q+Vector2(71.,-25.),q+Vector2(17.,13.),q-Vector2(31.,-11.),1.47,AURORA,light*.69)
        _stamp(LIBRARY,F_FEATHER,Vector2(84.,1199.),q,size,phi,light)
        _spark(q,3.8,FILM,light,.42)
        _star_drift(q,81.,38.,light*.83,false,8)

func _wind_reading() -> void:
    var open:=_amt(Sign.LEAF)
    if open<.002:return
    var k:=open*_fade*(1.-.51*_dense)
    for i in 3:
        var u:=fposmod(_time*.173+i*.333333,1.)
        var p:=Vector2(113.+43.*cos(TAU*u+.34),-75.-172.*u+17.*sin(9.*u))
        var aim:=-.9+1.48*sin(u*6.6+i)
        var scale_leaf:=.058+.021*_seed(i+38)-.023*_dense
        var light:=_air(u,0.,.14,.854,1.)*k
        _stamp(DESK,F_MAPLE,Vector2(232.,731.),p,scale_leaf,aim,light)
        _silk(p-Vector2(1.,0.),p+Vector2(-5.,21.),p+Vector2(-27.,4.),p+Vector2(-40.,17.),.79,HONEY,light*.81)

func _study() -> void:
    var stack:=_amt(Sign.PILLOW)
    var roll:=_amt(Sign.ROLL)
    var bag:=_amt(Sign.BAG)
    var bell:=_amt(Sign.BELL)
    var ship:=_amt(Sign.SKIFF)
    var t:=_time
    var place:=Vector2(91.-4.*maxf(ship,bag),-6.)
    if stack>.001:
        var k:=stack*_fade
        _cast(place,48.,k)
        var top:=place+Vector2(-12.,-40.)
        _stamp(DESK,F_STACK,Vector2(756.,927.),place,.126,.0,k)
        # The sleeping hatchling rests on the cover with its feet and tail
        # fixed. A small breath catches on the flower, then drifts upward.
        var pillow:=place+Vector2(-4.,-36.)
        var size:=.092-.008*_dense
        _stamp(STATION,F_SLEEP,Vector2(929.,1146.),pillow,size,-.09,k)
        var muzzle_side:=pillow+Vector2(-225.,-103.).rotated(-.09)*size
        var phase:=fposmod(t*.36,1.)
        var fog:=muzzle_side+Vector2(-7.*phase,-19.*phase*phase)
        _stamp(SHORE,F_SPUME,Vector2(527.,306.),fog,.004+.019*phase,-.25*phase,
            _air(phase,.09,.25,.48,.927)*k*.76,Color(.881,.91,1.))
        _light(pillow+Vector2(-4.,-23.),Vector2(5.,5.),HONEY,k*.56*_breath)
        _star_drift(top,49.,35.,k*.77,true,5)
    if roll>.001:
        var hovering:=Vector2(115.+7.*sin(t*1.95),-131.+7.*sin(t*1.83))
        hovering.y+=42.*maxf(_amt(Sign.TOME),_amt(Sign.REREAD))
        var here:=hovering.lerp(place+Vector2(27.,-19.),stack)
        var angle:=(.13+.15*cos(t*2.66))*(1.-stack)-.802*stack
        _stamp(DESK,F_ROLL,Vector2(1263.,238.),here,.126-.036*stack,angle,roll*_fade)
        _star_drift(here,48.,52.,roll*_fade*.66,true,6)
    if bell>.001:
        var p:=Vector2(-159.,-5.)
        var lift:=_beat(fposmod(_age[Sign.BELL],3.97),.33,.963,1.43)
        var k:=bell*_fade*(1.-.37*_dense)
        _cast(p,37.,k)
        var q:=p-Vector2(0.,24.*lift)
        _stamp(DESK,F_BELL,Vector2(754.,478.),q,.112,.149*lift,k)
        _spark(q+Vector2(-14.,-28.),4.1,HONEY,k*(.42+.44*_breath),.33)
        for i in 2:
            var st:=q+Vector2(-9.+15.*i,-6.)
            _silk(st,st+Vector2(-1.,7.),st+Vector2(2.,9.),st+Vector2(1.,19.),.82,HONEY,lift*k)
    if bag>.001:
        var k:=bag*_fade
        var frame:=Vector2(149.+26.*maxf(roll,stack),-7.)
        var pole:=.211+.008*stack
        var p:=frame+Vector2(-270.,-393.)*pole
        _cast(frame,27.,k)
        _stamp(STATION,F_POST,Vector2(395.,582.),frame,pole,.0,k,Color(.88,.925,.985),1.)
        var pivot:=Vector2(267.,73.)
        var swing:=.136*sin(t*2.37)+.17*(1.-_glide(Sign.BAG))
        var g:=.119-.018*maxf(stack,_dense)
        _stamp(DESK,F_SACK,pivot,p,g,swing,k)
        var spawn:=p+Vector2(93.,365.).rotated(swing)*g
        var u:=fposmod(t*.824,.999)
        var drop:=spawn+Vector2(9.*sin(4.31*u),36.*u*u)
        _stamp(SHORE,F_SCALE,Vector2(930.,941.),drop,.017,-.5+1.58*u,k*_air(u,.02,.19,.62,1.))
        _spark(drop,2.81,HONEY,k*sin(PI*u),u)

func _scale_mail() -> void:
    var crossed:=_amt(Sign.PATCH)
    var barb:=_amt(Sign.BARB)
    var t:=_time
    var k:=_fade*barb*(1.-.33*_dense)
    if barb>.001:
        var base:=Vector2(-123.+6.*sin(t*1.96),-111.+7.*cos(t*2.3))
        for i in 3:
            var spread:=i-1
            var angle:=.2+.72*spread+.08*sin(t*1.82+i)
            var p:=base+Vector2(18.*spread,9.*absf(spread))
            _stamp(SHORE,F_SCALE,Vector2(889.,1060.),p,.058-.021*absf(spread),PI+angle,k)
            var spot:=p+Vector2(-7.,166.).rotated(PI+angle)*(.058-.021*absf(spread))
            _spark(spot,4.5-1.2*absf(spread),FILM,k*(.37+.56*_breath),.57)
    if crossed>.001:
        var pos:=Vector2(-116.+5.*sin(t*1.858),-102.+6.*cos(t*2.57))
        pos+=Vector2(11.,22.)*barb
        var c:=crossed*_fade*(1.-.32*_dense)
        _stamp(SHORE,F_SCALE,Vector2(913.,959.),pos,.093,.151,c*.93)
        _stamp(DESK,F_PATCH,Vector2(1272.,740.),pos-Vector2(3.,1.),.086,.102*sin(2.37*t),c)
        _spark(pos-Vector2(0.,2.),5.1,HONEY,c*(.36+.61*_breath),.086)
