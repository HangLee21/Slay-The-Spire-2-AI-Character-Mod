extends "res://Liubai/scenes/place_shore.gd"
## One face bone, an articulated neck and two trailing sections. The
## near-face socket is computed once for both the head and the spine.
const DRAGON_MUZZLE:=Vector2(137.,961.)
const DRAGON_NAPE:=Vector2(810.,592.)
var muzzle:=Vector2.ZERO
var nape:=Vector2.ZERO
var first_bone:=Vector2.ZERO
var tip_drift:=Vector2.ZERO
var _thread_tip:=Vector2.ZERO

func _spine(a:Vector2,b:Vector2,c:Vector2,d:Vector2,w0:float,w1:float,
        start:float,end:float,k:float,first_piece:=false) -> void:
    var pts:=PackedVector2Array()
    var uv:=PackedVector2Array()
    var cols:=PackedColorArray()
    const N:=24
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
            var coord:=F_NECK.position+F_NECK.size*Vector2(.02+.96*u,.5-(.318+.154*absf(v))*v)
            var bend:=1.012-.35*v*v+.099*v
            var shine:=bend*(1.015-.184*t)
            var fog:=1.-.29*smoothstep(.88,1.,t)
            var taper:=1.-.97*smoothstep(.81,1.,absf(v))
            var clarity:=1.-.37*smoothstep(.34,.95,t)
            if first_piece:clarity*=smoothstep(.0,.176,u)
            pts.append(point)
            uv.append(coord/PLUMES.get_size()+Vector2(6.,0.))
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
            var coord:=F_TRESSES.position+F_TRESSES.size*Vector2(u,j)
            pts.append(p+offset)
            uv.append(coord/PLUMES.get_size()+Vector2(6.,0.))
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
    var b:=a+Vector2(50.,-119.)
    var c:=Vector2(126.,-266.)
    var d:=Vector2(163.,-156.) if forward else Vector2(85.,-159.)
    if not forward:
        a=Vector2(95.,-115.)
        b=Vector2(161.,-265.)
        c=Vector2(12.,-367.)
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
        _silk(d,Vector2(173.,-113.),Vector2(202.,-123.),Vector2(227.,-156.),1.43,hue,lit,out,far,17)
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
    var h:=(.082-.003*_dense)*(.94+.06*born)
    var angle:=-.087+.046*exhale+.037*nod-.104*nudge
    # Nose turns toward Liubai on a change, then lifts outward on a continuation.
    muzzle=Vector2(-54.+3.*sway+6.*nudge,-248.+4.*inhale-11.*nudge+4.*nod)
    muzzle+=Vector2(-12.,48.)*(1.-born)
    var face_bone:=Transform2D(angle,Vector2(-h,h),0.,muzzle)
    face_bone.origin-=face_bone.basis_xform(DRAGON_MUZZLE)
    nape=face_bone*DRAGON_NAPE
    var root:=Vector2(-143.+4.*sin(t*1.33),-167.+5.*exhale)
    var knee:=Vector2(-37.+4.*exhale,-101.+11.*sin(t*1.61-.87))
    var end:=Vector2(82.+6.*sin(t*1.52-.6),-98.+13.*sin(t*1.55-1.7))
    root+=Vector2(-13.,32.)*(1.-born)
    var elbow:=Vector2(14.+4.*inhale,41.+3.*sway)
    var twist:=Vector2(53.,3.+11.*sin(t*1.45))
    var dusk:=k*.965
    _light(nape,Vector2(95.,69.),Color("7acbe9"),k*.224,-.211)
    _light(root,Vector2(47.,99.),BRINE,dusk*.226,-.23)
    _spine(knee,knee+twist,end-Vector2(33.,-29.),end,20.,6.8,.658,1.,dusk)
    _spine(root,root+elbow,knee-twist,knee,32.,20.,.35,.658,dusk)
    _spine(nape,nape+Vector2(-58.,6.+4.*sway),root-elbow,root,28.,32.,0.,.35,dusk,true)
    var curl:=.63+.27*sin(t*1.5-2.05)
    _tendril(end-Vector2(11.,-6.),-curl,47.,t-.39,dusk*.873,.985)
    _silk(end-Vector2(22.,-11.),end+Vector2(13.,-17.),end+Vector2(7.,-34.),end+Vector2(31.,-44.+6.*sway),
        1.09,AURORA,dusk*.78)
    _tendril(nape+Vector2(-39.,12.),1.73+.127*sway,88.,t-.713,dusk*.93,.942)
    _tendril(nape+Vector2(-60.,46.),1.26+.106*inhale,78.,t-.57,dusk*.84,.96)
    _tendril(nape+Vector2(-18.,4.),1.953+.116*exhale,52.,t-.34,dusk*.94,.896)
    tip_drift=end
    _tendril(face_bone*Vector2(873.,510.),2.82+.08*exhale,78.,t-.13,k*.78,.928)
    _tendril(face_bone*Vector2(857.,580.),2.274+.084*sway,65.,t+.5,k*.64,.946)
    _fixed(FACE,Rect2(Vector2.ZERO,FACE.get_size()),muzzle,DRAGON_MUZZLE,Vector2(-h,h),
        angle,Color(.949,1.,1.047,k*.968),4.)
    _whisper(face_bone*Vector2(187.,958.),t,k)
    _star_drift(root+Vector2(15.,68.),147.,71.,k*.794,false,12)
    _answer_thread(awake)

