extends "res://Liubai/scenes/place_shore.gd"
## The spine crosses from behind the shoulder to the front of the gown.
## Both draw planes derive their contours from one arc-length spine.
const DRAGON_MUZZLE:=Vector2(137.,961.)
const DRAGON_NAPE:=Vector2(675.,739.)
var muzzle:=Vector2.ZERO
var offering:=Vector2.ZERO
var nape:=Vector2.ZERO
var first_bone:=Vector2.ZERO
var tip_drift:=Vector2.ZERO
var _thread_tip:=Vector2.ZERO
var stride:=0.
var parting:=Vector2.ZERO
var joining:=Vector2.ZERO
var _wing_flash:=0.
const AIR_PAINT:Texture2D=preload("res://Liubai/art/glow/corona.png")

# Six connected arcs guide the spine. Resample in world units so each
# scale stays on the same vertebra when the character lunges.
const LAST:=152
const DEPTH_CUT:=84
const DIV:=18
var _wind_path:=PackedVector2Array()
var _wind_side:=PackedVector2Array()
var _guide:=PackedVector2Array()
var _travel:=PackedFloat32Array()
var _span:=0.

func _guide_length(keys:PackedVector2Array) -> float:
    var total:=0.
    var p:=keys[0]
    _guide.resize(6*DIV+1)
    _travel.resize(_guide.size())
    _guide[0]=p
    for arc in 6:
        var j:=arc*3
        for i in range(1,DIV+1):
            var v:=keys[j].bezier_interpolate(keys[j+1],keys[j+2],keys[j+3],float(i)/DIV)
            total+=p.distance_to(v)
            _guide[arc*DIV+i]=v
            _travel[arc*DIV+i]=total
            p=v
    return total

func _skeleton(keys:PackedVector2Array) -> void:
    # Keep projected length by letting the far loop open or close.
    _span=_guide_length(keys)
    for pass_index in 2:
        var gather:=clampf((_span-826.)*.53,-54.,54.)
        for i in range(4,12):
            keys[i].x+=gather*(.53 if i==4 or i==11 else 1.)
        _span=_guide_length(keys)
    parting=keys[3]
    joining=_guide[DIV]
    _wind_path.resize(LAST+1)
    _wind_side.resize(LAST+1)
    var j:=1
    for i in LAST+1:
        var distance:=i*_span/LAST
        while j<6*DIV and _travel[j]<distance:j+=1
        var weight:=inverse_lerp(_travel[j-1],_travel[j],distance)
        _wind_path[i]=_guide[j-1].lerp(_guide[j],weight)
    # A travelling bend, integrated from the nape outwards. Rotating each
    # link preserves its length. The last links take a wider, later turn.
    var previous:=_wind_path[0]
    for i in range(1,LAST+1):
        var u:=float(i)/LAST
        var delta:=_wind_path[i]-previous
        previous=_wind_path[i]
        var phase:=1.81*_time-u*12.7
        var flex:=smoothstep(.073,.265,u)*(.111+.19*smoothstep(.70,1.,u))
        var yaw:=flex*(sin(phase)+.24*sin(2.*phase+.74))
        _wind_path[i]=_wind_path[i-1]+delta.rotated(yaw)
    for i in LAST+1:
        var tangent:=_wind_path[mini(i+1,LAST)]-_wind_path[maxi(0,i-1)]
        _wind_side[i]=tangent.normalized().orthogonal()
    front_join=_wind_path[DEPTH_CUT]
    tip_drift=_wind_path[LAST]

# Submit broad and fine strokes separately, with scales between them.
var _wisps:=PackedVector2Array()
var _mist_uv:=PackedVector2Array()
var _mist_color:=PackedColorArray()
var _mist_tris:=PackedInt32Array()

func _clear_mist() -> void:
    _wisps.clear()
    _mist_uv.clear()
    _mist_color.clear()
    _mist_tris.clear()

func _paint_mist() -> void:
    if not _mist_tris.is_empty():
        _mesh(AIR_PAINT,_wisps,_mist_uv,_mist_color,_mist_tris)

func _cloud_stroke(index:int,span:float,lift:float,radius:float,k:float,tint:Color) -> void:
    if k<.002:return
    var steps:=roundi(span*LAST)
    var base:=_wisps.size()
    var seed:=2.46*index
    var phase:=_time*(1.89+.13*index)-seed
    var fine:=radius<6.
    for i in steps+1:
        var s:=float(i)/steps
        var fall:=smoothstep(0.,.19,s)*(1.-.8*smoothstep(.60,1.,s))
        var fray:=sin(phase-10.*s)+.41*cos(phase*1.62-18.*s+seed)
        var ripple:=lift*fall+fall*(4.+3.*s)*fray
        var center:=_wind_path[i]+_wind_side[i]*ripple
        var width:=radius*smoothstep(0.,.14,s)*(1.-.94*smoothstep(.38,1.,s))*(.79+.189*sin(23.*s-phase))
        var u:=.014+.951*s
        var x:=24.+1174.*u
        var y:=1067.+185.*pow(maxf(0.,.543-u),2.12)+98.*pow(maxf(0.,u-.527),2.1)
        var half:=57. if fine else 51.
        var v:=k*(1.-.81*smoothstep(.27,.38,float(i)/LAST))*(1.-.08*s)*smoothstep(0.,.08,s)*(1.-smoothstep(.80,1.,s))
        for j in 2:
            var side:=1.-2.*j
            _wisps.append(center+_wind_side[i]*width*side)
            _mist_uv.append(Vector2(16.+x/1254.,(y-side*half)/1254.))
            _mist_color.append(Color(tint,v))
    for vertex in _quad_grid(1,steps):
        _mist_tris.append(base+vertex)

# Painted banks cross the silhouette obliquely. A bank drifts along the
# horizon while its anchor loosely follows the moving loop.
func _bank(bone:int,offset:Vector2,span:Vector2,angle:float,seed:float,k:float) -> void:
    if k<.002:return
    var t:=_time*.76+seed
    var root:=_wind_path[bone]+offset+Vector2(10.*sin(t),5.*sin(t*1.35+seed))
    var flow:=Vector2.from_angle(angle+.051*sin(t-.4))
    var rise:=-flow.orthogonal()
    var base:=_wisps.size()
    const CUTS:=14
    for i in CUTS+1:
        var u:=float(i)/CUTS
        var r:=1.-u if seed>3. else u
        var center:=root+flow*((u-.5)*span.x)+rise*(sin(6.*u-t)*.12+sin(9.*u-t*.73)*.059)*span.y
        var extent:=span.y*(.98+.14*sin(t*1.17-5.*u))
        for j in 2:
            _wisps.append(center+rise*((j-.5)*extent))
            _mist_uv.append(Vector2(20.+r,float(j)))
            _mist_color.append(Color(.11*seed,.5+.5*sin(t+u*PI),.0,k))
    for vertex in _quad_grid(1,CUTS):
        _mist_tris.append(base+vertex)

func _radius(u:float) -> float:
    # A single taper from the shoulder, with only a little foreshortening.
    var girth:=12.6+7.8*smoothstep(.012,.19,u)-3.5*smoothstep(.25,.48,u)
    girth+=.9*smoothstep(.5,.675,u)
    return girth*(1.-.965*smoothstep(.646,1.,u))

func _plates(k:float,near:bool) -> void:
    var pts:=PackedVector2Array()
    var tex:=PackedVector2Array()
    var col:=PackedColorArray()
    const CROSS:=10
    var start:=DEPTH_CUT-11 if near else 0
    var stop:=LAST if near else DEPTH_CUT+11
    for i in range(start,stop+1):
        var u:=float(i)/LAST
        var w:=_radius(u)
        var phase:=u*17.-_time*1.46
        var depth:=smoothstep(.252,.387,u+.023*sin(phase))*(1.-smoothstep(.508,.63,u+.016*cos(phase)))
        var opacity:=(.759+.171*smoothstep(.48,.64,u)-.62*depth+.063*sin(phase)+.047*_wing_flash)*smoothstep(0.,.044,u)*(1.-smoothstep(.95,1.,u))
        # Cross the gate gradually. A hard layer cut shows up against the door.
        var transition:=smoothstep(DEPTH_CUT-11.,DEPTH_CUT+11.,float(i))
        opacity*=clampf(1.-.19*exp(-pow((u-.865-.024*sin(phase))*16.,2.)),.0,1.)
        # Feather the crest into the mane instead of drawing a bright
        # stripe across the antlers. The clearing travels towards the back.
        var collar:=.073+.017*sin(phase)
        opacity*=1.-.21*exp(-pow((u-collar)*16.,2.))
        opacity=maxf(0.,opacity)
        opacity*=transition if near else (1.-transition)
        for j in CROSS+1:
            var v:=float(j)*2./CROSS-1.
            pts.append(_wind_path[i]+_wind_side[i]*(w*v))
            tex.append(Vector2(14.+u*_span/826.,.5-.5*v))
            col.append(Color(.5-.5*_wind_side[i].y,w/26.,depth,opacity*k))
    if not near:first_bone=pts[CROSS/2]
    var tris:=_quad_grid(CROSS,stop-start).duplicate()
    # Back mane and tail train grow from overlapping vertebrae. The tips
    # inherit the curve and trail the motion of the roots.
    var locks:PackedInt32Array
    if near:
        locks=PackedInt32Array([96,99,104,110,112,126,134,138,140,142,143,144,145,147,149])
    else:
        locks=PackedInt32Array([9,11,15,17,19,21,25,30,31,33,39,43,45,50,56,57,61,66])
    for i in locks:
        var tail:=i>=134
        var fan:=sin(i*2.71)
        var phase:=_time*1.86-i*.135
        var brush:=.72+.26*sin(i*1.48)
        var reach:=brush*(16. if tail else 13.)
        var loft:=brush*(24. if tail else 19.)*(fan if tail else 1.)
        var size:=brush*(13. if tail else 8.)
        var base:=pts.size()
        const STEPS:=18
        for j in STEPS+1:
            var f:=float(j)/STEPS
            var bone:=i+f*reach
            var a:=mini(floori(bone),LAST-1)
            var out:=-_wind_side[a].lerp(_wind_side[a+1],minf(1.,bone-a))
            var p:=_wind_path[a].lerp(_wind_path[a+1],bone-a)
            if bone>LAST:
                # Continue the turn through the free end, with a softer
                # bend than the tail bone and a lag that grows to the tip.
                var length:=(bone-LAST)*_span/LAST
                var yaw:=(bone-LAST)*(.063+.042*sin(phase-2.*f))
                p=_wind_path[LAST]+out.orthogonal().rotated(-yaw*.5)*length
                out=out.rotated(-yaw)
            var width:=size*pow(1.-f, .68)*(.86+.17*cos(TAU*f+phase))
            var crest:=_radius(minf(1.,bone/LAST))*(.78+.10*fan)
            var curl:=loft*f+brush*(6.*sin(phase-f*3.)*f-6.*sin(f*TAU))
            if tail:
                crest*=fan
                curl+=10.*f*f*sin(phase-3.*f+fan)
            p+=out*(crest+curl)
            for side in 2:
                pts.append(p+out*width*(1.-2.*side))
                tex.append(Vector2(18.+f,float(side)))
                col.append(Color(1.,.98,.98,k*(.84 if tail else .33*(1.-.96*smoothstep(40.,63.,float(i))))*(1.-.41*f)))
        for index in _quad_grid(1,STEPS):tris.append(base+index)
    _mesh(PLUMES,pts,tex,col,tris)

func _tendril(pin:Vector2,heading:float,length:float,t:float,k:float,light:float) -> void:
    const N:=17
    var p:=pin
    var pts:=PackedVector2Array()
    var uv:=PackedVector2Array()
    var cols:=PackedColorArray()
    for i in N+1:
        var u:=float(i)/N
        var yaw:=heading+(.23*sin(2.68*t-3.3*u)+.1*sin(4.2*t-3.*u))*u
        var axis:=Vector2.from_angle(yaw)
        if i>0:p+=axis*length/N
        for j in 2:
            var offset:=axis.orthogonal()*length*(.68-j)*.665
            var coord:=(F_TRESSES.position+F_TRESSES.size*Vector2(u,j))/PLUMES.get_size()+Vector2(6.,0.)
            pts.append(p+offset)
            uv.append(coord)
            var a:=k*(1.-.58*u)*smoothstep(0.,.154,u)
            cols.append(Color(light*.946,light,light*1.113,a))
    _mesh(PLUMES,pts,uv,cols,_quad_grid(1,N))

func _whisper(p:Vector2,t:float,k:float) -> void:
    for j in 2:
        var a:=p+Vector2(-2.-5.*j,-j*2.)
        var b:=a+Vector2(16.,6.-3.*j)
        var c:=a+Vector2(33.,-6.+6.*sin(t*2.9-j*.3))
        var d:=a+Vector2(26.+12.*j,-24.-12.*j+6.*sin(t*2.9-.72-j*.33))
        _silk(a,b,c,d,.87-.19*j,FILM,k*(.941-.29*j))

func _answer_thread(k:float) -> void:
    if _reply==0 or _echo>=.882:return
    var forward:=_reply==1
    var hue:=HONEY if forward else AURORA
    var t:=_echo
    var lit:=_air(t,.015,.13,.47,.863)*k
    var head:=_swing(t/.49)
    var vanish:=_swing((t-.211)/.636)
    var a:=muzzle
    var b:=a+Vector2(55.,-17.)
    var c:=Vector2(191.,-234.)
    var d:=Vector2(163.+.82*stride,-156.) if forward else Vector2(85.,-159.)
    c.x+=.82*stride
    if not forward:
        a=Vector2(95.+.82*stride,-115.)
        b=Vector2(161.+.82*stride,-265.)
        c=Vector2(195.+.82*stride,-321.)
        d=muzzle
    _thread_tip=a.bezier_interpolate(b,c,d,head)
    _silk(a,b,c,d,2.63,hue,lit,head,vanish,28)
    _silk(a,b+Vector2(11.,-10.),c+Vector2(-7.,11.),d,1.11,hue,lit*.81,head,vanish,27)
    _light(_thread_tip,Vector2(19.,17.),hue,lit*.68)
    _spark(_thread_tip,8.+_pulse_warm*2.,hue,lit,.47+t*.96)
    for i in 13:
        var u:=head-(i+1)*.032
        if u<vanish:continue
        var loc:=a.bezier_interpolate(b,c,d,u)
        var offset:=Vector2(4.*sin(i*1.82),i*1.41*_seed(i+94)*sin(t*31.+i))
        _scale(loc+offset,u*4.,2.52,lit*(1.-i/14.),hue)
    if forward:
        var out:=_swing((t-.414)/.284)
        var far:=_swing((t-.542)/.293)
        _silk(d,d+Vector2(10.,43.),d+Vector2(39.,33.),d+Vector2(64.,0.),1.43,hue,lit,out,far,17)
    else:
        _light(muzzle,Vector2(45.,28.),hue,_beat(t,.34,.5,.81)*k*.59,-.38)

var fingers:=Vector2.ZERO
var touch:=0.
var attend:=0.
var bow:=0.
var finger_memory:=Vector2(71.,-234.)
var front_join:=Vector2.ZERO
func clear_landscape() -> void:
    super()
    touch=0.
    bow=0.
    attend=0.
    finger_memory=Vector2(70.,-233.)

func greet(idling:bool,dt:float) -> void:
    var waiting:=idling and (mask&(1<<Sign.WARDEN))!=0
    var age:=_age[Sign.WARDEN]
    var moment:=fmod(age+dt,6.45)
    if not moving or _amt(Sign.WARDEN)<.001:
        touch=0.
        attend=0.
        bow=0.
        return
    if not waiting:
        attend=move_toward(attend,0.,dt*5.8)
        touch=0.
        bow=move_toward(bow,0.,dt*7.)
    else:
        attend=move_toward(attend,1.,dt*1.85)
        touch=_air(moment,.34,1.19,1.58,2.47)*_swing(attend)*_amt(Sign.WARDEN)
        # The neck starts descending before the hand reaches its mark.
        # Only follow the fingertips over the last few pixels of the bow.
        var lean:=_air(moment,.73,1.22,1.55,2.07)*_swing(attend)
        bow=maxf(move_toward(bow,0.,dt*5.),lean)

func _watcher(near:=false) -> void:
    var show:=_amt(Sign.WARDEN)
    if show<.001:return
    var t:=_time
    var age:=_age[Sign.WARDEN]
    var born:=_swing(age/.796)
    var nod:=_beat(age,.416,.74,1.29)
    var inhale:=sin(t*1.77)
    var exhale:=sin(t*1.77-.82)
    var nudge:=_pulse_warm-_pulse_cool*.64
    var sway:=sin(t*1.174-.42)
    var awake:=_fade*show
    var k:=awake*(1.-.091*_dense)
    # The ground plane already cancels the actor transform. Only the reply
    # thread connects to the moving hand; the dragon swims over home ground.
    var rush:=1.-_swing(attend)
    _wing_flash=maxf(rush,.87*_pulse_warm+.49*_pulse_cool)
    var h:=(.085-.003*_dense)*(.96+.04*born)
    var tome:=_amt(Sign.TOME)
    var wall:=_amt(Sign.RAMPART)
    var door:=_amt(Sign.DOOR)
    var wave:=1.52*t
    # Stay on the same side of the crest. Incline towards the light without
    # ever reversing the head when the hand rises or an attack interrupts.
    var angle:=-.13+.072*exhale+.29*bow-.125*rush+.045*nudge
    muzzle=Vector2(139.+10.*sway+5.*nudge+8.*bow+6.*rush,
        -253.+7.*inhale+5.*nod-9.*tome+19.*bow-12.*rush-9.*(1.-born))
    var face_bone:=Transform2D(angle,Vector2(-h,h),0.,muzzle)
    face_bone.origin-=face_bone.basis_xform(DRAGON_MUZZLE)
    nape=face_bone*DRAGON_NAPE
    var shoulder:=Vector2(-11.+8.*exhale,-313.+6.*sway-5.*tome)
    var tangent:=Vector2.LEFT*41.
    var flank:=Vector2(-160.+6.*sin(wave-1.4),-219.+10.*sin(wave-1.8)-14.*door)
    var down:=Vector2(-16.+5.*sin(wave-1.9),56.)
    var bend:=Vector2(-117.+7.*sin(wave-2.9),-95.+7.*sin(wave-2.65)-19.*door)
    var turn:=Vector2(57.,8.+9.*sin(wave-2.59))
    var sweep:=Vector2(16.+19.*sin(wave-3.14),-112.+12.*sin(wave-3.56)-6.*wall)
    var across:=Vector2(55.,-4.+13.*sin(wave-3.66))
    var curl:=Vector2(143.+10.*sin(wave-4.31)+17.*tome,-84.+9.*sin(wave-4.59)+12.*tome-23.*wall)
    var flick:=Vector2(31.,-6.+9.*sin(wave-4.96))
    var tip:=curl+Vector2(10.+9.*sin(wave-5.4),-65.+10.*sin(wave-5.74)+7.*tome)
    var wind:=Vector2(-45.,-19.).rotated(angle)
    _skeleton(PackedVector2Array([nape,nape+wind,shoulder-tangent,shoulder,
        shoulder+Vector2.LEFT*74.,flank-down,flank,flank+down*1.48,bend-turn,bend,
        bend+turn,sweep-across,sweep,sweep+across*1.21,curl-flick*1.61,curl,
        curl+flick*1.43,tip+Vector2(36.,9.+8.*sin(wave-5.3)),tip]))
    var mist:=k*(1.-.07*_dense)
    if near:
        _plates(mist*(1.-.76*rush),true)
        _clear_mist()
        _bank(86,Vector2(-10.,0.),Vector2(138.,47.),-.26,5.8,mist*.78*(1.-.74*rush)*(1.-.51*door))
        _bank(112,Vector2(4.,3.),Vector2(111.,32.),.13,4.6,mist*.56*(1.-.82*rush))
        _bank(131,Vector2(-2.,-8.),Vector2(120.,33.),-.22,1.1,mist*.59*(1.-rush)*(1.-.66*tome))
        _paint_mist()
        return
    _clear_mist()
    _bank(53,Vector2(14.,-2.),Vector2(166.,67.),-.27,4.8,mist*.65)
    _bank(71,Vector2(12.,-6.),Vector2(168.,61.),-.29,1.9,mist*.69)
    _bank(14,Vector2(-2.,-4.),Vector2(132.,40.),.14,3.9,mist*.41)
    _cloud_stroke(0,1.,4.,37.,mist*.24,Color(.853,.805,.987))
    _cloud_stroke(1,.96,-17.,23.,mist*.28,Color(1.,.867,.88))
    _cloud_stroke(2,.84,18.,22.,mist*.24,Color(.769,.826,1.))
    _paint_mist()
    _plates(mist*1.04,false)
    _clear_mist()
    _bank(63,Vector2(4.,-4.),Vector2(158.,66.),-.32,2.46,mist*.91)
    _bank(79,Vector2(-2.,-5.),Vector2(116.,48.),-.28,1.2,mist*.72)
    _bank(71,Vector2(12.,0.),Vector2(152.,42.),-.30,4.51,mist*.77)
    _bank(43,Vector2(-8.,2.),Vector2(128.,30.),-.38,5.9,mist*.61)
    _bank(9,Vector2(-6.,7.),Vector2(127.,50.),.16,.34,mist*.23)
    _bank(5,Vector2(-14.,-1.),Vector2(119.,45.),-.31,4.21,mist*.22)
    _bank(30,Vector2(1.,4.),Vector2(126.,29.),-.30,5.8,mist*.33)
    _cloud_stroke(3,1.,-3.,11.,mist*.23,Color(1.,.972,.955))
    _cloud_stroke(4,.78,15.,3.15,mist*.26,Color(1.,.893,.799))
    _cloud_stroke(5,.64,-24.,4.5,mist*.332,Color(1.,.927,.862))
    _cloud_stroke(6,.97,-9.,3.4,mist*.232,Color(1.,.919,.84))
    _paint_mist()
    _tendril(_wind_path[19],3.01+.149*exhale,78.,t-.87,mist*(.22+.13*_wing_flash),1.)
    _tendril(_wind_path[10],3.19+.12*sway,71.,t-.6,mist*.20,.989)
    _tendril(face_bone*Vector2(887.,503.),3.54+.15*exhale,86.,t-.12,mist*.57,.987)
    _tendril(face_bone*Vector2(832.,608.),3.23+.136*sway,73.,t+.41,mist*.49,.964)
    _fixed(FACE,Rect2(Vector2.ZERO,FACE.get_size()),muzzle,DRAGON_MUZZLE,Vector2(-h,h),
        angle,Color(.998,.975,.982,k*1.04),4.)
    _whisper(face_bone*Vector2(187.,958.),t,k*.72)
    _star_drift(shoulder+Vector2(0.,71.),107.,47.,k*.407,false,7)
    offering=finger_memory+Vector2(1.,-3.)
    if touch>.03:
        var beat:=fmod(age,6.45)
        var send:=smoothstep(1.57,2.09,beat)
        var pin:=offering.bezier_interpolate(offering+Vector2(16.,-16.),muzzle+Vector2(-26.,17.),muzzle,send)
        var lit:=sqrt(touch)*awake
        _light(pin,Vector2(19.,17.),HONEY,.64*lit)
        _spark(pin,7.+1.5*sin(t*7.),HONEY,lit,t*.83)
        for i in 4:
            var lag:=maxf(0.,send-.055*(i+1))
            var p:=offering.bezier_interpolate(offering+Vector2(16.,-16.),muzzle+Vector2(-26.,17.),muzzle,lag)
            _round(p,1.5-.2*i,Color(HONEY,lit*send),Color(HONEY,0.),9)
    _answer_thread(awake)

