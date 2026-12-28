extends "res://Liubai/scenes/place_shore.gd"
## One face bone and a five-section spiral crossing two planes. The
## near-face socket is computed once for both the head and the spine.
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

func _spine(a:Vector2,b:Vector2,c:Vector2,d:Vector2,w0:float,w1:float,
        start:float,end:float,k:float,first_piece:=false) -> void:
    if start==.72:joining=a
    if end==.72:parting=d
    var pts:=PackedVector2Array()
    var uv:=PackedVector2Array()
    var cols:=PackedColorArray()
    const N:=22
    const HALF:=5
    for j in 2*HALF+1:
        var v:=float(j-HALF)/HALF
        for i in N+1:
            var u:=float(i)/N
            var p:=a.bezier_interpolate(b,c,d,u)
            var along:=a.bezier_derivative(b,c,d,u).normalized()
            var t:=lerpf(start,end,u)
            var width:=lerpf(w0,w1,_swing(u))*(1.+.026*sin(2.73*_time-8.*t))
            # Start narrow inside the mane so the first transverse seam is hidden.
            if first_piece:width*=.41+.59*smoothstep(.0,.315,u)
            var point:=p+along.orthogonal()*(v*width)
            var coord:=Vector2(14.+t,.5-.5*v)
            var bend:=.966-.277*v*v+.114*v
            var shine:=bend*(1.0-.132*t+.17*smoothstep(.74,.93,t))
            var fog:=1.-.16*smoothstep(.93,1.,t)
            var taper:=1.-.97*smoothstep(.82,1.,absf(v))
            var clarity:=1.-.32*smoothstep(.34,.67,t)+.249*smoothstep(.72,.88,t)
            if first_piece:clarity*=smoothstep(.0,.176,u)
            pts.append(point)
            uv.append(coord)
            cols.append(Color(.978*shine,.996*shine,1.05*shine,k*clarity*taper*fog))
            if first_piece and i==0 and j==HALF:first_bone=point
    _mesh(PLUMES,pts,uv,cols,_quad_grid(N,HALF*2))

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
            var a:=k*(1.-.26*u)*smoothstep(0.,.154,u)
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

# A single joint at the rightmost point of the orbit. Both passes
# sample the same time, independently of the order of the draw callbacks.
func _flank() -> Vector2:
    return Vector2(.72*stride+122.+7.*sin(_time*1.51-1.8)-13.*_dense,-108.+6.*sin(_time*1.74-2.7))
func _return_tangent() -> Vector2:
    return Vector2(-6.,43.+5.*cos(_time*1.63-.93))

func _near_tail() -> void:
    var k:=_fade*_amt(Sign.WARDEN)*.941*(1.-.091*_dense)
    if k<.001:return
    var flank:=_flank()
    var arc:=sin(_time*1.68-3.89)
    var turn:=Vector2(.57*stride+48.+11.*arc,-68.+7.*sin(_time*1.62-3.3))
    var twist:=Vector2(-35.,-4.+4.*arc)
    var tip:=Vector2(.39*stride-59.+14.*sin(_time*1.29-3.9),-90.+14.*arc)
    _spine(flank,flank+_return_tangent(),turn-twist,turn,15.,10.,.72,.876,k)
    _spine(turn,turn+twist,tip+Vector2(24.,32.+5.*arc),tip,10.,3.,.876,1.,k)
    _tendril(tip+Vector2(10.,11.),4.13+.19*arc,58.,_time-.71,k*.91,.975)
    _silk(tip+Vector2(20.,10.),tip+Vector2(-13.,-8.),tip+Vector2(-29.,-9.),tip+Vector2(-41.,-41.+11.*arc),1.13,AURORA,k*.7)
    tip_drift=tip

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
    var h:=(.071-.003*_dense)*(.93+.07*born)
    var angle:=-.091+.059*exhale+.068*nod-.126*nudge
    # The eye leads the shoulder. Unfurl into the enemy's line of sight.
    muzzle=Vector2(.82*stride+88.+11.*sway+24.*nudge,-275.+6.*inhale-12.*nudge+4.*nod)
    muzzle+=Vector2(-64.,9.)*(1.-born)
    var face_bone:=Transform2D(angle,Vector2(-h,h),0.,muzzle)
    face_bone.origin-=face_bone.basis_xform(DRAGON_MUZZLE)
    nape=face_bone*DRAGON_NAPE
    var shoulder:=Vector2(.63*stride-89.+8.*exhale+9.*nudge,-260.+6.*sway+10.*(1.-born))
    var elbow:=Vector2(-41.+4.*sway,29.+4.*exhale)
    var rib:=Vector2(.49*stride-72.+5.*sway,-125.+8.*sin(t*1.68-1.45))
    var reach:=Vector2(47.,11.+11.*sin(t*1.34-.81))
    var dusk:=k*.941
    _tendril(shoulder+Vector2(2.,-14.),2.29+.146*exhale,79.,t-.93,dusk*.83,.89)
    var flank:=_flank()
    var curve:=_return_tangent()
    _light(nape,Vector2(82.,46.),Color("accaff"),k*.15,-.17)
    _spine(rib,rib+reach,flank-curve,flank,21.,15.,.48,.72,dusk)
    _spine(shoulder,shoulder+elbow*2.05,rib-reach*1.51,rib,25.,21.,.245,.48,dusk)
    _spine(nape,nape+Vector2(-46.,-22.+5.*sway),shoulder-elbow,shoulder,22.,25.,0.,.245,dusk,true)
    _tendril(nape+Vector2(-36.,-15.),2.98+.14*sway,87.,t-.53,dusk*.88,.973)
    _tendril(nape+Vector2(-59.,-13.),2.45+.13*inhale,91.,t-.87,dusk*.78,.957)
    _tendril(face_bone*Vector2(879.,510.),3.34+.08*exhale,77.,t-.13,k*.93,.954)
    _tendril(face_bone*Vector2(858.,590.),3.06+.117*sway,70.,t+.5,k*.87,.946)
    _fixed(FACE,Rect2(Vector2.ZERO,FACE.get_size()),muzzle,DRAGON_MUZZLE,Vector2(-h,h),
        angle,Color(.949,1.,1.047,k*.968),4.)
    _whisper(face_bone*Vector2(187.,958.),t,k)
    _star_drift(shoulder+Vector2(0.,71.),147.,71.,k*.794,false,12)
    _answer_thread(awake)

