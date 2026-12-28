extends "res://Liubai/scenes/place_shore.gd"
## Wind silhouette: the curved neck remains articulated while three groups
## of dry brush filaments dissolve downwind. All geometry is behind the owner.
const DRAGON_MUZZLE:=Vector2(137.,961.)
const DRAGON_NAPE:=Vector2(810.,592.)
var muzzle:=Vector2.ZERO
var nape:=Vector2.ZERO
var first_bone:=Vector2.ZERO
var tip_drift:=Vector2.ZERO
var _thread_tip:=Vector2.ZERO
var stride:=0.
var parting:=Vector2.ZERO
var joining:=Vector2.ZERO
var _wing_flash:=0.
const AIR_PAINT:Texture2D=preload("res://Liubai/art/glow/corona.png")

# The head and the ragged tail of the wake share one material coordinate.
# Integrate the arc only once. In particular the flying scales and the
# translucent ribbons derive their positions from exactly the same spine.
const NAPE_N:=20
const HAUNCH:=NAPE_N+26
const RETURN:=HAUNCH+33
const LAST:=RETURN+22
var _wind_path:=PackedVector2Array()
var _wind_side:=PackedVector2Array()

func _course(a:Vector2,b:Vector2,c:Vector2,d:Vector2,start:int,count:int) -> void:
    for i in count+1:
        var f:=float(i)/count
        var p:=a.bezier_interpolate(b,c,d,f)
        var n:=a.bezier_derivative(b,c,d,f).normalized().orthogonal()
        _wind_path[start+i]=p
        _wind_side[start+i]=n
        if start==0 and i==count:parting=p
        elif start==NAPE_N and i==0:joining=p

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
        var v:=k*(1.-.08*s)*smoothstep(0.,.08,s)*(1.-smoothstep(.80,1.,s))
        for j in 2:
            var side:=1.-2.*j
            _wisps.append(center+_wind_side[i]*width*side)
            _mist_uv.append(Vector2(16.+x/1254.,(y-side*half)/1254.))
            _mist_color.append(Color(tint,v))
    for vertex in _quad_grid(1,steps):
        _mist_tris.append(base+vertex)

func _plates(k:float) -> void:
    var pts:=PackedVector2Array()
    var tex:=PackedVector2Array()
    var col:=PackedColorArray()
    const CROSS:=8
    for i in LAST+1:
        var u:=float(i)/LAST
        var w:=lerpf(18.,26.,smoothstep(0.,.25,u))*(1.-.92*smoothstep(.42,1.,u))
        var wave:=sin(_time*2.08-21.*u)
        var wake:=_wing_flash*exp(-pow((u-.31)*3.,2.))
        var focus:=.61+.16*sin(25.*u-_time*.82)+.085*cos(55.*u-_time*1.39)+.16*smoothstep(.55,.82,u)
        var opacity:=lerpf(focus,.94,wake)*smoothstep(.0,.087,u)*(1.-smoothstep(.88,1.,u))
        for j in CROSS+1:
            var v:=float(j)*2./CROSS-1.
            var sweep:=v+.155*wave+.18*cos(u*23.)-.08
            var edge:=1.-smoothstep(.56+.12*wake,.985,absf(sweep))
            var c:=1.-.065*v*v-.035*v
            pts.append(_wind_path[i]+_wind_side[i]*(w*v))
            tex.append(Vector2(14.+u,.5-.5*v))
            col.append(Color(1.013*c,.974*c,.983*c,edge*opacity*k))
    first_bone=pts[CROSS/2]
    # _quad_grid returns a shared cache entry. Keep fin indices private.
    var tris:=_quad_grid(CROSS,LAST).duplicate()
    # Attach swept fins by their roots. Two broken runs, with space across
    # the bend. Each tip follows the travelling breath a little later.
    for i:int in [6,8,11,15,16,21,22,24,28,31,32,38,40,44,45,47]:
        var axis:=(_wind_path[i+1]-_wind_path[i-1]).normalized()
        var out:=-_wind_side[i]
        var phase:=_time*1.86-i*.195
        var brush:=(.53+.47*absf(sin(1.31*i)))*(1.-.54*smoothstep(35.,86.,i))
        var taper:=1.-.79*smoothstep(42.,100.,i)
        var base:=pts.size()
        var root:=_wind_path[i]+out*taper*7.
        for j in 9:
            var f:=float(j)/8.
            var loft:=f*(14.+5.*sin(phase-f))+6.*sin(f*PI)-4.*sin(f*TAU)
            var p:=root+brush*(axis*(f*46.+5.*sin(PI*f))+out*loft)
            var radius:=(1.-f*f)*brush*11.
            for side in 2:
                pts.append(p+out*radius*(1.-2.*side))
                tex.append(Vector2(18.+f,float(side)))
                col.append(Color(1.,1.,1.,k*(.63+.15*cos(phase))*(1.-.58*f)))
        for n in _quad_grid(1,8):tris.append(base+n)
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
        var b:=a+Vector2(19.,7.-3.*j)
        var c:=a+Vector2(36.,-3.+7.*sin(t*2.9-j*.3))
        var d:=a+Vector2(41.+9.*j,-14.-11.*j+8.*sin(t*2.9-.72-j*.33))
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
    var b:=a+Vector2(55.,-32.)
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

func _watcher() -> void:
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
    var rush:=smoothstep(2.,135.,stride)
    _wing_flash=maxf(rush,.87*_pulse_warm+.49*_pulse_cool)
    var h:=(.064-.002*_dense)*(.93+.07*born+.062*rush)
    var angle:=-.016+.056*exhale+.067*nod-.16*nudge
    muzzle=Vector2(.82*stride+110.+9.*sway+18.*nudge,-271.+6.*inhale-10.*nudge+7.*nod+16.*rush)
    muzzle+=Vector2(-62.,12.)*(1.-born)
    var face_bone:=Transform2D(angle,Vector2(-h,h),0.,muzzle)
    face_bone.origin-=face_bone.basis_xform(DRAGON_MUZZLE)
    nape=face_bone*DRAGON_NAPE
    var shoulder:=Vector2(.54*stride-76.+9.*exhale,-293.+9.*sway-12.*rush)
    var tangent:=Vector2(-54.+5.*sway,32.+7.*exhale)
    # The spine rolls through the far plane, leaves a gap at the wing,
    # then turns upwards in one tapered sweep behind the near shoulder.
    var flank:=Vector2(.15*stride-152.+12.*sin(1.51*t-1.31)-19.*_amt(Sign.DOOR),-191.+16.*sin(1.31*t-1.93))
    var down:=Vector2(4.+9.*exhale,59.)
    var sweep:=Vector2(.34*stride+50.+11.*sway,-109.+13.*sin(t*1.48-2.18))
    var exit:=Vector2(69.,-46.+12.*sin(t*1.6-2.29))
    var book:=_amt(Sign.TOME)
    var tip:=Vector2(.24*stride+207.+9.*sin(1.47*t-2.4),-98.+18.*sin(1.42*t-3.18)+10.*book)
    sweep.y+=10.*book
    exit.y+=31.*book
    tip_drift=tip
    _wind_path.resize(LAST+1)
    _wind_side.resize(LAST+1)
    _course(nape,nape+Vector2(-50.,-21.+12.*sway),shoulder-tangent,shoulder,0,NAPE_N)
    _course(shoulder,shoulder+tangent,flank-down,flank,NAPE_N,HAUNCH-NAPE_N)
    _course(flank,flank+down,sweep-exit,sweep,HAUNCH,RETURN-HAUNCH)
    _course(sweep,sweep+exit,tip+Vector2(-62.+15.*exhale,-53.+24.*sway+32.*book),tip,RETURN,LAST-RETURN)
    var mist:=k*(1.-.13*_dense)
    _clear_mist()
    _cloud_stroke(0,1.,4.,37.,mist*.384,Color(.853,.805,.987))
    _cloud_stroke(1,.96,-17.,23.,mist*.396,Color(1.,.867,.88))
    _cloud_stroke(2,.84,18.,22.,mist*.37,Color(.769,.826,1.))
    _paint_mist()
    _plates(mist*.87)
    _clear_mist()
    _cloud_stroke(3,1.,-3.,11.,mist*.421,Color(1.,.972,.955))
    _cloud_stroke(4,.78,15.,3.15,mist*.26,Color(1.,.893,.799))
    _cloud_stroke(5,.64,-24.,4.5,mist*.332,Color(1.,.927,.862))
    _cloud_stroke(6,.97,-9.,3.4,mist*.232,Color(1.,.919,.84))
    _paint_mist()
    _tendril(shoulder+Vector2(11.,-3.),2.55+.149*exhale,83.,t-.87,mist*(.29+.32*_wing_flash),1.)
    _tendril(nape+Vector2(-21.,-14.),3.26+.16*sway,102.,t-.6,mist*.50,.989)
    _tendril(face_bone*Vector2(887.,503.),3.38+.125*exhale,90.,t-.12,mist*.46,.987)
    _tendril(face_bone*Vector2(832.,608.),2.932+.136*sway,72.,t+.41,mist*.43,.964)
    for i in 3:
        var b:=LAST-10+i
        var heading:=(_wind_path[b+1]-_wind_path[b-1]).angle()
        _tendril(_wind_path[b],heading+.27*(i-1),72.-9.*i,t*.76-1.1*i,mist*(.51-.07*i),.985)
    _fixed(FACE,Rect2(Vector2.ZERO,FACE.get_size()),muzzle,DRAGON_MUZZLE,Vector2(-h,h),
        angle,Color(.998,.975,.982,k*.922),4.)
    _whisper(face_bone*Vector2(187.,958.),t,k*.305)
    _star_drift(shoulder+Vector2(0.,71.),107.,47.,k*.407,false,7)
    _answer_thread(awake)

