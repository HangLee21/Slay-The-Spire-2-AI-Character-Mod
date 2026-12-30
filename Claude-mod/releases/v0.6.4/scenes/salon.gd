extends "res://ClaudeLady/scenes/nocturne.gd"

# 2.4s arrival, 4s closed idle cycle, and a separate 1.4s response.
# The actor and the cards never have to wait for scenery to finish.
func play(key:String,t:float,response:bool,top:bool,kind:=0,opacity:=1.) -> void:
    if paper:
        world=Transform2D(v(lane,0.),Vector2.DOWN,Vector2.ZERO)
        paper.draw_set_transform_matrix(world)
    front=top
    mix=opacity
    if response:
        if key=="R26":chorus(t)
        else:answer(key,t,kind)
        return
    match key:
        "R26":dawn(t)
        "R22":waltz(t)
        "R23":windows(t)
        "R24":applause(t)
        "R25":cat(t)
        "A02":ledger(t)
        "R08":belfry(t)
        "R06":encore(t)
        "R07":stairs(t)
        "U11":porcelain(t)
        "U12":tea(t)
        "U10":snowseat(t)
        _:little(key,t)

func curtain(t:float,open:float,strength:float) -> void:
    if strength<.009:return
    var base:=v(-5.,-11.)
    var w:=384.+29.*open
    # One connected proscenium. The folds move more at the crown than at the floor.
    floor_light(base,w*1.14,strength,DUSK)
    prop("theatreArch",base,w,0.,strength*.86,v(.5,.977),1.,404./w,.009*br(t*2.))
    if open<.986:
        for side:float in [-1.,1.]:
            var hem:=v(side*(73.+87.*open),-15.)
            prop("curtain",hem,147.-44.*open,.0,strength*(1.-open)*.77,v(.50,.978),-side,2.44,.034*br(t))

# Paintings share ground and contact points, even when reduced for a second player.
func window_base(p:Vector2,w:float,a:float) -> void:
    var at:=p+v(0.,w*.633)
    var width:=w*1.19
    prop("console",at,width,0.,a*.84,v(.50,.071),1.,maxf(.18,(-at.y-6.)/(width*.60)))
    floor_light(v(p.x,-5.),width,a*.77,DUSK)

func support(p:Vector2,side:float,a:float,width:float) -> void:
    var foot:=v(p.x-104.*width*side,-6.)
    prop("stand",foot,162.,0.,.84*a,v(.24,.969),side*width,(-p.y-6.)/224.)
    floor_light(foot,69.,a*.82,DUSK)

func cone(p:Vector2,base:Vector2,size:float,c:Color,a:float) -> void:
    if a<.015:return
    var w:=v(size,0.)
    path(PackedVector2Array([p,base-w,base+w]),c,a*.049)
    path(PackedVector2Array([p,base-w*.62,base+w*.41]),c,a*.035)
    haze(base,size*1.32,c,.46*a,.23)

# The hinge of the butterfly follows the heel of the palm while she offers her hand.
# Folding each side about the body lets one wing briefly catch up with the other.
func butterfly(p:Vector2,w:float,roll:float,amplitude:float,t:float,a:float) -> void:
    if a<.01:return
    var flap:=sin(t*TAU*3.+.39)
    for s:float in [-1.,1.]:
        var x:=.86+.146*amplitude*sin(t*TAU*3.+.39+.29*s)
        x-=.21*amplitude*(1.-flap)
        var piece:=Rect2(.5 if s>0. else 0.,0.,.5,1.)
        prop("butterfly",p,w,roll-s*(.036+.084*amplitude*(1.-flap)),a,MID,x,1.,0.,piece)

# Three motifs of wind. Projected petal planes alternate between the two
# draw passes, so the near edge sweeps the skirt and leaves her eyes clear.
func blossom(j:int,p:Vector2,angle:float,w:float,a:float) -> void:
    if a<=.009:return
    var plane:=.18+.82*absf(cos(angle*1.42+j))
    prop("petal" if j%3 else "blush",p,w,angle,a,MID,1.,plane,.11*sin(angle+j))

func waltz(t:float) -> void:
    var enter:=gate(t,.0,.189)
    var rest:=gate(t,1.49,2.27)
    var invitation:=gate(t,.05,.263)
    var veil:=fade(t,.15,.42,1.32,2.208)
    var move:=gate(t,.36,1.88)
    if not front:
        var sway:=.055*br(t)+.056*sin(move*PI)
        var shade:=enter*(1.-rest)
        var tree:=v(-2.,-7.)
        var w:=415.+11.*sin(move*PI)
        prop("tree",tree,w,0.,shade*.87,v(.51,.983),1.,.964,.015*br(t))
        var pin:=v(-29.+7.*br(t),-353.)
        prop("spray",pin,132.,sway,shade*.82,v(.5,.052),1.,.553)
        floor_light(v(-165.,-6.),134.,shade,DUSK)
        haze(v(5.,-134.),191.,ROSE,veil*.31,1.18)
        floor_light(v(2.,-6.),242.,veil,PEARL)
    # The first beat is a moment of stillness on her outstretched hand.
    # On beat two the insect lifts upstage. On beat three it skims her hem.
    var hand:=v(93.,-231.)
    var p:=fly(v(197.,-186.),v(158.,-308.),hand,invitation)
    var u:=gate(t,.353,.975)
    var f:=gate(t,1.023,1.507)
    var drop:=gate(t,1.465,2.198)
    p=fly(p,v(172.,-328.),v(81.,-277.),u)
    p=fly(p,v(107.,-268.),v(141.,-205.),f)
    p=fly(p,v(221.,-113.),v(131.,-156.),drop)
    p+=v(8.*br(t),11.*br(t,1.1))*rest
    var effort:=1.-.88*fade(t,.181,.30,.348,.514)-.71*fade(t,.88,.962,1.091,1.223)
    var alpha:=enter*(1.-.18*rest)
    if front:
        haze(p,27.,DARK,.37*alpha)
        butterfly(p,44.-12.*rest,.29-.78*u+.75*f-.31*drop+.21*br(2.*t),effort,t,alpha)
    # The ribbon moves from the waist to the far side of the hem.
    if not front and veil>.02:
        var ribbon:=fly(v(114.,-159.),v(-127.,-122.),v(-156.,-63.),move)
        ribbon.y+=21.*sin(PI*move*2.)
        prop("ribbon",ribbon,135.+79.*sin(PI*move),-.34+.67*move,.66*veil,MID,1.,.46+.12*br(t*3.))
    # Two currents of real paint circulate at unequal radii. No permanent rings.
    for j in 23:
        var delay:=float(j)*.024
        var phase:=span(t,.269+delay,1.718+delay)
        if phase<=0. or phase>=1.:continue
        var theta:=phase*TAU*1.06+.19*j-.86
        var depth:=sin(theta)
        if front!=(depth>0.):continue
        var radius:=119.+float(j%5)*11.+28.*sin(PI*phase)
        var x:=radius*cos(theta)
        var y:=-187.+148.*phase+54.*depth+22.*sin(j*8.71+theta)
        var leaf:=v(x,y)
        var warmth:=.74+.21*depth
        var bloom:=float(j%4)*2.+10.5
        blossom(j,leaf,theta*1.39+j,bloom,enter*warmth*sin(phase*PI))
    if not front:
        for j in 4:
            var drift:=fposmod(t*.25+.241*j,1.)
            var leaf:=v(119.+27.*sin(drift*6.1+j),-263.+147.*drift)
            blossom(j,leaf,drift*4.+j,10.+j,rest*sin(PI*drift)*.83)

func window_frame(t:float,pos:Vector2,w:float,a:float,open:float,lit:float) -> void:
    if a<.01:return
    var sky:=Color("969ac8")
    haze(pos,w*1.16,sky,a*.51,1.19)
    prop("window",pos,w,0.,a)
    var ray:=pos-v(0.,.12*w)
    haze(ray,w*.61,ORANGE,lit*a*.69)
    for j in 16:
        var falling:=fposmod(t*.5+j*.384,1.)
        var flake:=pos+v(w*(.051*br(t,j*2.)+.69*fposmod(j*.727,1.)-.35),w*(falling-.56))
        if j==1:shine(flake,4.5,a*open*sin(PI*falling),PEARL)
        else:point(flake,1.16,PEARL,a*open*sin(PI*falling))
    for s:float in [-1.,1.]:
        var edge:=pos+v(s*w*(.227+.242*open),w*.058)
        prop("curtain",edge,w*(.55-.231*open),s*.021,a,MID,-s,2.16+1.28*open)
    if lit>.014:
        for j in 4:
            var at:=pos+v(w*(j*.156-.32),-.21*w)
            var hit:=v(at.x-signf(pos.x)*(.76*w+10.*j),-2.)
            path(PackedVector2Array([at,at+v(9.,0.),hit+v(33.,0.),hit]),HONEY,.061*lit*a)
        floor_light(v(pos.x*.55,-5.),w*1.4,a*lit,HONEY)

func oil(t:float,base:Vector2,w:float,a:float,tilt:float) -> void:
    if a<.01:return
    var fire:=base+v(-w*.076,-w*.727).rotated(tilt)
    haze(fire,w*(2.41+.12*br(5.*t)),ORANGE,.69*a)
    prop("flame",base,w,tilt,a,v(.5,.94))
    haze(fire,w*.61,PEARL,.58*a)

# Two windows, a light crossing the snow. The lamp never cuts across her face.
func windows(t:float) -> void:
    var a:=fade(t,.014,.238,1.307,1.973)
    var open:=gate(t,.152,.806)
    var light:=gate(t,.216,.749)
    var other:=gate(t,1.37,2.196)
    var snow:=fade(t,.09,.524,1.546,2.258)
    var settle:=gate(t,.315,.988)
    var pos:=v(144.,-183.)
    var near:=v(-151.,-169.)
    if not front:
        window_base(pos,138.,a)
        window_base(near,92.,other)
        window_frame(t,pos,138.,a,open,light)
        window_frame(t,near,92.,other,gate(t,1.43,2.16),.50+.12*br(t))
        if snow>.01:
            for j in 23:
                var f:=fposmod(t*(.56+.012*j)+j*.712,1.)
                var p:=v(214.-f*354.+cos(j*4.)*20.,-302.+f*247.-51.*sin(4.326*j))
                point(p,.87+j%3*.47,PEARL,sin(PI*f)*snow)
        return
    var base:=fly(v(87.,-183.),v(102.,-95.),v(142.,-96.),settle)
    oil(t,base,46.-10.*settle,a*gate(t,.062,.208),-.126*sin(PI*settle))
    oil(t,near+v(-3.,57.),26.,other,.0)
    glints(base-v(0.,35.),span(t,.757,1.327),9,57.,HONEY,a)
    var relay:=span(t,.754,1.951)
    var head:=v(144.,-131.)
    var end:=near+v(0.,-18.)
    var flight:=fly(head,v(87.,-533.),end,relay)
    if relay>0. and relay<1.:
        var line0:=PackedVector2Array()
        for i in 20:
            line0.append(fly(head,v(87.,-533.),end,relay*(.64+.36*i/19.)))
        path(line0,HONEY,sin(PI*relay)*.68,1.63)
        prop("plume",flight,27.,-2.4*relay,sin(PI*relay))
        shine(flight,7.,sin(PI*relay))
    shine(near+v(-9.,-13.),4.8+1.9*br(t),.70*other)
    haze(near+v(-9.,-13.),27.,HONEY,(.34+.13*br(t))*other)

# A bow, a full quiet beat, two distant claps. We never see who threw the flowers.
func applause(t:float) -> void:
    var reveal:=gate(t,.056,.524)
    var rest:=gate(t,1.416,2.226)
    var spot:=fade(t,.037,.24,1.32,2.19)
    var balcony:=v(-126.,-64.)
    if not front:
        curtain(t,reveal,spot*.79)
        floor_light(v(0.,-5.),231.,spot,ROSE)
        haze(v(-19.,-184.),161.,ROSE,.36*spot,1.14)
        prop("balcony",balcony,119.,.0,spot*.67)
        for j in 2:
            var f:=span(t,.532+j*.268,.871+j*.268)
            var beat:=sin(PI*f)
            var hand:=balcony+v(-24.+32.*j,-24.-11.*j)
            haze(hand,54.,PEARL,.38*beat)
            for i in 3:
                var petal:=hand+v((i-1.)*27.*f,-38.*f+19.*f*f)
                blossom(i,petal,i*.96+f*2.,13.,beat*.93)
        return
    # Gravity and two short hops settle the posy beside the skirt.
    var fall:=span(t,.778,1.442)
    var ground:=v(128.,-25.)
    var p:=fly(balcony,v(21.,-233.),ground,fall)
    var bounce:=sin(PI*span(t,1.442,1.624))+.36*sin(PI*span(t,1.624,1.767))
    p.y-=13.*bounce
    p.x+=8.*rest
    var shown:=gate(t,.751,.888)
    var turn:=-1.23+1.78*fall-.19*bounce+.16*rest
    var width:=74.+16.*sin(PI*fall)-7.*rest
    floor_light(v(p.x,-5.),97.,gate(t,1.19,1.468),ROSE)
    prop("posy",p,width,turn,shown,MID,-1.,1.-.17*rest)
    for j in 9:
        var f:=span(t,.881+.046*j,1.794+.061*j)
        var a:=sin(PI*f)
        var petal:=fly(v(-78.,-136.),v(-126.+j*27.,-241.-31.*sin(j)),v(193.-j*34.,-7.),f)
        blossom(j,petal,4.*f+.97*j,13.+j%4,a)
    if rest>.01:
        var wind:=fposmod(.25*t+.684,1.)
        blossom(1,ground+v(53.-86.*wind,-76.*sin(PI*wind)),5.*wind,13.,rest*sin(PI*wind))


# A memory at the window, then the very same cat is asleep at her hem.
# Never carry a sleeping kitten across the dress. The loose plume links both shots.
func cat(t:float) -> void:
    var near:=fade(t,.014,.152,.739,1.392)
    var rest:=gate(t,1.061,1.695)
    var p:=v(111.,-119.)
    var low:=v(-139.,-34.)
    var catnap:=v(0.,-1.21*br(2.*t))
    var w:=124.
    var glow_in:=fade(t,.019,.282,.988,1.658)
    if not front:
        window_base(v(-113.,-164.),132.,glow_in*.64)
        prop("window",v(-113.,-164.),132.,0.,glow_in*.69)
        cone(v(-97.,-197.),v(109.,-13.),120.,HONEY,glow_in)
        floor_light(v(-137.,-3.),136.,rest)
        floor_light(v(114.,-3.),153.,near)
        return
    haze(p,110.,HONEY,.33*near)
    prop("table",v(111.,-2.),126.,0.,near,v(.50,.977),1.,.747)
    prop("kitten",p+catnap,w,0.,near,MID,-1.)
    prop("kitten",low+catnap,106.,0.,rest,MID,-1.)
    var ear:=p+v(-.264*w,-.155*w)+catnap
    var touch:=fade(t,.17,.245,.36,.522)
    haze(ear,23.,HONEY,touch*.4)
    shine(ear,5.6,.86*touch)
    var flight:=gate(t,.49,1.608)
    var to:=v(-139.+br(t)*24.,-59.+6.*br(2.*t))
    var s:=fly(ear,v(-86.,-236.),to,flight)
    prop("plume",s,29.,.23+br(t)*.63,fade(t,.52,.79,1.897,2.32))
    glints(p,span(t,.768,1.371),8,65.,HONEY,.64)
    for j in 2:
        var f:=fposmod(t*.5+.50*j,1.)
        var q0:=low+catnap+v(-24.+4.*sin(5.*f),-17.-23.*f)
        arc(q0,1.+f*4.7,-1.15-f,4.15,HONEY,rest*.56*sin(PI*f),1.2)

func ledger(t:float) -> void:
    var a:=gate(t,.033,.297)
    var land:=gate(t,1.19,2.058)
    var w:=130.-land*29.
    var p:=v(128.,-166.).lerp(v(132.,-48.),land)+v(1.4*br(t),3.1*br(t,1.))
    if not front:
        haze(p,w*1.08,ORANGE,.48*a)
        haze(p,w*.84,PEARL,.24*a)
        cone(p-v(0.,14.),v(p.x-41.,-3.),91.,HONEY,.61*a)
        floor_light(v(125.,-4.),121.,a)
        return
    prop("book",p,w,.0,a)
    # Each leaf turns around the spine, with the upper outside corner leading.
    for j in 3:
        var flip:=span(t,.162+.222*j,.674+.222*j)
        if flip>0. and flip<1.:
            var arc0:=sin(flip*PI)
            var hx:=cos(flip*PI)
            var edge:=v(.50,.56)
            prop("book",p,w,0.,a,edge,hx,.93+.16*arc0,.12*arc0,Rect2(.502,.042,.468,.663))
            var top:=p+v(.45*w*hx,-w*(.191+.264*arc0))
            line(p-v(0.,w*.23),top,1.48,HONEY,arc0*a)
            shine(top,8.,a*arc0)
    var write:=gate(t,.586,1.367)
    var pen:=p+v(5.+31.*write,-10.+12.*write+1.4*br(2.*t)+2.*sin(6.*PI*write))
    var incline:=.198*sin(t*5.)*(1.-land)+.09*br(t)
    prop("quill",pen,w*.591,incline,gate(t,.407,.694),v(.053,.941))
    shine(pen,6.2,gate(t,.432,.673)*(.76+.2*br(t*2.)))
    if write>.01:
        for line_no in 2:
            var start:=p+v(6.,-7.+line_no*7.)
            line(start,start+v(27.*write,-1.),1.2,ORANGE,.76)
    mote(p-v(21.,35.),t,.74*a)

func belfry(t:float) -> void:
    var a:=gate(t,.018,.172)
    var settle:=gate(t,1.157,2.163)
    var root:=v(112.,-308.+16.*gate(t,.0,.42)).lerp(v(146.,-262.),settle)
    var theta:=.58*sin(t*10.7-1.89)*exp(-1.96*maxf(0.,t-.515))*(1.-settle)+.054*br(t)
    var width:=124.-56.*settle
    var mouth:=root+v(0.,width*.82).rotated(theta)
    if not front:
        support(root,-1.,a,.91-.31*settle)
        cone(mouth,v(root.x,-18.),106.,HONEY,(1.-settle)*a)
        haze(mouth,102.-32.*settle,HONEY,a*.52)
        prop("bell",root,width,theta,a,v(.5,.083))
        for i in 3:
            var f:=span(t,.201+i*.31,.877+i*.31)
            var intensity:=sin(PI*f)
            wave(mouth+v(0.,48.*f),width*(.38+.58*f),12.+17.*f,PEARL,intensity*.55,.41*f,5.09,1.6)
            glints(mouth,f,7,84.,HONEY,intensity,1.16)
    else:
        var rest:=v(141.,-124.+br(t)*2.)
        var bird:=fly(v(58.,-202.),v(179.,-213.),rest,gate(t,.187,1.04))
        var railing:=gate(t,.479,.94)
        var hinge:=root+v(.0,width*.853).rotated(theta)
        var perch:=rest-v(0.,29.)
        arc(perch,29.,-2.76,5.52,DUSK,.9*railing,2.35)
        line(hinge,perch-v(0.,29.),1.31,HONEY,.74*railing)
        shine(perch-v(0.,29.),4.3,.78*railing)
        var chirp:=fade(t,.438,.53,.556,.70)+fade(t,.758,.862,.876,.981)
        prop("robin",bird-v(0.,8.*chirp),54.-13.*settle,-.114*chirp-.048*br(t),gate(t,.146,.268),v(.5,.94))
        shine(bird+v(-12.,-31.),6.,a*(.48+.34*br(t*2.)))

func encore(t:float) -> void:
    var a:=gate(t,.018,.213)
    var rise:=gate(t,.18,1.17)
    var rest:=gate(t,1.12,2.18)
    var p:=v(-132.,-162.)
    if not front:
        cone(v(-15.,-321.),v(0.,-10.),109.,HONEY,rise*(1.-rest))
        curtain(t,rise,(1.-rest)*a)
        var off:=p+v(0.,-41.)
        haze(off,68.,ROSE,.54*a)
        prop("ribbon",p,81.,.21+.072*br(t),rest,MID,1.,.72)
    else:
        for i in 3:
            var f:=span(t,.26+.21*i,1.277+.226*i)
            var spot:=fly(v(-154.,-270.),v(212.,-207.+59.*i),v(126.-95.*i,-5.),f)
            prop("rose",spot,46.,-1.2+3.2*f,sin(PI*f))
        prop("rose",p+v(20.,14.),41.,.085*br(t),rest)
        mote(p,t,a*.7)

func stairs(t:float) -> void:
    if front:return
    var a:=gate(t,.01,.231)
    var rest:=gate(t,1.27,2.126)
    var port:=v(-165.,-189.).lerp(v(-153.,-99.),rest)
    var width:=76.-rest*17.
    var mouth:=port+v(0.,.64*width)
    for i in 6:
        var step:=v((i+1)*17.,(i+1)*19.)*(1.-.61*rest)
        var x:=mouth+step
        var s:=v(30.-1.55*i,0.)
        var amt:=a*gate(t,.084*(5-i),.41+.084*(5-i))
        path(PackedVector2Array([x-s,x+s,x+s+v(20.,21.),x-s+v(4.,21.)]),DUSK,.31*amt)
        line(x-s,x+s,2.4,SKY,amt)
        haze(x,36.,AZURE,amt*.4,.31)
    haze(port,width,HONEY,a*.55)
    prop("window",port,width,0.,a)
    prop("chair",mouth+v(4.,31.),57.,-.08,a*gate(t,.45,.88))
    for i in 16:
        var u:=fposmod(t*.5+i*.18,1.)
        point(v(-172.+i*7.+sin(PI*2.*u)*10.,-225.+206.*u),.9+i%3*.41,PEARL,sin(PI*u)*a)

func snowseat(t:float) -> void:
    if front:return
    var a:=gate(t,.017,.221)
    var rest:=gate(t,.818,1.85)
    var p:=v(-116.-18.*rest,-8.-24.*sin(PI*a))
    floor_light(p,119.,a,AZURE)
    haze(p-v(0.,66.),104.,AZURE,.47*a)
    prop("chair",p,112.-rest*27.,-.072*(1.-a),a,v(.5,.973))
    var bow:=p-v(0.,80.-22.*rest)
    shine(bow,6.8,.71*a+.22*br(2.*t))
    for i in 10:
        var u:=fposmod(t*.5+i*.283,1.)
        var at:=p+v(52.*br(t,i*.73),-151.+u*112.)
        if i==1:shine(at,5.,a*sin(PI*u),SKY)
        else:point(at,1.24,PEARL,a*sin(PI*u))

func tea(t:float) -> void:
    var a:=gate(t,.045,.314)
    var rest:=gate(t,1.232,2.173)
    var p:=v(121.,-118.).lerp(v(134.,-35.),rest)
    var pour:=fade(t,.35,.525,1.078,1.429)
    if not front:
        haze(p,93.,ORANGE,a*.55)
        floor_light(v(118.,-5.),142.,a)
        prop("table",v(p.x,-3.),107.,0.,a*(1.-rest),v(.5,.97),1.,.94)
        mote(p-v(0.,26.),t,a*.68)
        return
    var spout:=v(99.,-224.+23.*pour)
    var lip:=p+v(2.,-12.)
    var lift:=fade(t,.041,.309,1.268,1.722)
    prop("pot",spout,74.,-.647*pour,lift,v(.031,.263))
    if pour>.01:
        var stream:=PackedVector2Array()
        for i in 15:
            var u:=i/14.
            var f:=lerpf(gate(t,1.011,1.39),gate(t,.347,.589),u)
            stream.append(spout+v(24.*(1.-pow(1.-f,2.)),f*f*(lip.y-spout.y)))
        if stream[0].distance_to(stream[-1])>.1:
            path(stream,ORANGE,.84*pour,3.2)
            path(stream,PEARL,.93*pour,1.2)
    prop("cup",p,90.-rest*14.,0.,a)
    for i in 2:
        var wavelet:=PackedVector2Array()
        for j in 13:
            var f:=j/12.
            wavelet.append(lip+v(-12.+17.*i+f*8.*sin(f*5.+PI*t+i),-42.*f))
        path(wavelet,PEARL,gate(t,.614,1.374)*.48,1.22)
    shine(lip+v(22.,-5.),6.,a*.77)

# The plate is one texture. Disjoint UV sectors follow different ballistic paths.
# Neighbouring sectors share the same endpoints and assemble back without gaps.
func shard(hub:Vector2,index:int,w:float,r:float,a:float,spread:float,bank:float) -> void:
    if a*mix<.01:return
    var plate:Array=sprite("dish")
    var box:Rect2=plate[1]
    var corners:=[-.17,.32,1.09,1.62,2.38,2.99,3.49,4.24,5.23,5.75,TAU-.17]
    var start:float=corners[index]
    var end:float=corners[index+1]
    var normal:=dir((start+end)*.5)
    var z:=sin(index*7.9)
    var outward:=normal.rotated(r)
    var pivot:=hub+v(outward.x,outward.y*(1.-.58*bank))*spread*(.95+.13*z)
    var spin:=r+z*spread*.012
    var coords:=PackedVector2Array([v(.523,.51)])
    var radius:=.505
    for j in 6:
        var angle:=lerpf(start,end,j/5.)
        coords.append(v(.505,.49)+v(radius*cos(angle),.506*sin(angle)))
    var pts:=PackedVector2Array()
    var uv:=PackedVector2Array()
    var al:=minf(1.,a*mix)
    for coord in coords:
        var ofs:=((coord-MID)*w).rotated(spin)
        pts.append(pivot+v(ofs.x,ofs.y*(1.-.40*bank)))
        uv.append((box.position+coord*box.size)/1254.)
    if paper:
        paper.draw_polygon(pts,PackedColorArray([tint(Color.WHITE,al)]),uv,plate[0])
    else:
        var op:=[6,roundi(al*255.)]
        for point_id in pts.size():op.append_array([q(pts[point_id].x),q(pts[point_id].y),roundi(uv[point_id].x*12540.),roundi(uv[point_id].y*12540.)])
        record.append(op)
    if spread>6.:
        line(pts[0],pts[1],1.13,HONEY,a*.83)
        if index%3==0:shine(pts[3],4.7,a*.94)

func porcelain(t:float) -> void:
    var a:=gate(t,.064,.206)
    var shatter:=gate(t,.235,.869)
    var landing:=gate(t,1.108,2.159)
    var flyby:=shatter*(1.-landing)
    var center:=v(118.,-193.).lerp(v(0.,-110.),shatter).lerp(v(137.,-176.),landing)
    var burst:=span(t,.233,1.023)
    var spin:=.29+shatter*4.97+landing*(1.57+.125*br(t))
    var radius:=135.*flyby+8.*landing
    var diameter:=94.+46.*flyby-23.*landing
    if not front:
        haze(center,77.+flyby*72.,AZURE,.49*a)
        floor_light(v(0.,-10.),219.,flyby,AZURE)
        wave(center,167.*flyby,81.*flyby,SKY,.69*flyby,spin,4.6)
        wave(center,176.*flyby,88.*flyby,HONEY,.81*flyby,PI+spin,4.6)
        glints(v(121.,-192.),burst,13,101.,PEARL,.96)
    for j in 10:
        var z:=sin(spin+.291+j*.64)
        if front!=(z>.013 or flyby<.48):continue
        shard(center,j,diameter,spin,a,radius,flyby)

func little(key:String,t:float) -> void:
    var show:=gate(t,.086,.423)
    var arrival:=gate(t,.181,1.21)
    var drift:=br(t)
    var eta:=v(84.,-201.)
    var pin:=v(130.,-47.)
    match key:
        "U30":
            var end:=v(-147.+4.*drift,-189.+8.*br(t,1.1))
            var p:=fly(eta,v(-32.,-405.),end,arrival)
            if not front:
                haze(p,66.,SKY,show*.53)
                prop("paper",p,72.,-.14*drift,show,MID,-1.)
                mote(p-v(0.,16.),t,show*.86)
            elif arrival>.1:
                var at:=v(-141.,-127.+br(t)*2.)
                prop("fan",at,61.,.19,arrival)
                shine(at,4.,show*.71)
        "U31":
            if not front:
                var at:=v(-127.,-59.)
                haze(at,86.,ROSE,.63*show)
                prop("fan",at,101.,-.36+.05*drift,show,MID,.31+.69*show,1.)
                mote(at,t,.72*show,ROSE)
                floor_light(v(-127.,-8.),101.,show,ROSE)
            else:
                glints(v(-8.,-218.),span(t,.179,.899),12,92.,ROSE,.87)
        "U32","U34":
            if not front:
                floor_light(pin+v(0.,37.),87.,show,HONEY)
                haze(pin,84.,HONEY,show*.46)
                return
            var p:=fly(eta,v(181.,-217.),pin,arrival)
            if key=="U32":
                prop("cutlery",p,87.,-.27+.27*arrival,show)
                shine(p+v(-10.,-19.),6.+2.*drift,show*.78)
            else:
                prop("ticket",p,74.,.54*(1.-arrival),show,MID,1.,.36+.64*arrival)
                shine(p+v(12.,-2.),7.,show*.9)
                for i in 2:
                    var f:=span(t,.522+.15*i,1.44+.24*i)
                    prop("ticket",p+v(-10.+42.*i,-99.*f),48.,-.23+.41*i,sin(PI*f))
        "U33":
            if front:return
            var anchor:=v(-140.,-244.)
            var pivot:=anchor+v(0.,37.).rotated(.21*drift)
            var sway:=.16*drift+.76*sin(8.*t)*(1.-arrival)
            support(anchor,1.,show,.63)
            line(anchor,pivot,1.6,DUSK,show)
            prop("lantern",pivot,61.,sway,show,v(.5,.1))
            var light:=pivot+v(0.,37.).rotated(sway)
            haze(light,89.+5.*br(2.*t),ORANGE,.66*show)
            cone(light,v(-132.,-12.),81.,HONEY,show*.8)
            mote(v(-121.,-109.),t,show*.8)
        "U35":
            if front:return
            var location:=v(132.,-181.)
            prop("tree",v(205.,-7.),145.,0.,show*.83,v(.10,.982),-1.,1.46,.023*br(t))
            haze(location,71.,HONEY,show*.41)
            prop("branch",location,81.,-.11+.061*drift,show)
            var bird:=fly(v(215.,-282.),v(162.,-253.),location+v(-13.,-37.),arrival)
            prop("robin",bird,47.,.052*br(t*2.),show)
            mote(location,t,.69*arrival)

func answer(key:String,t:float,kind:int) -> void:
    var power:=fade(t,.014,.197,.763,1.322)
    if power<.01:return
    var flow:=span(t,.0,1.32)
    if not front:
        if key=="R22":
            # Attack lifts the petals. A skill lets them fall. A power does both.
            for j in 11:
                var u:=span(t,.018*j,.84+.033*j)
                var lift:bool=kind==1 or (kind==3 and j%2==0)
                var leaf:=v(93.+45.*sin(j+4.*u),-24.-249.*u)
                if not lift:leaf=v(-107.+45.*sin(3.*j+4.*u),-287.+271.*u)
                blossom(j,leaf,j+u*3.,14.+j%5,sin(PI*u)*power)
        elif key in ["R23","U33","R07","R06","U10"]:
            haze(v(-123.,-143.),158.,HONEY,power*.57)
            for i in 3:
                var lens:=v(-165.+24.*i,-178.)
                var hit:=lens+v(176.,174.)
                path(PackedVector2Array([lens,lens+v(6.,-8.),hit+v(20.,0.),hit]),HONEY,.108*power)
        return
    match key:
        "R22":
            var u:=gate(t,.084,1.16)
            var petal:=fly(v(132.,-151.),v(6.,49.),v(-151.,-173.),u)
            prop("flower",petal,36.,-.7+2.7*u,power*sin(PI*u))
        "R24":
            var seat:=v(-153.,-97.)
            for j in 2:
                var beat:=span(t,.241+.266*j,.674+.266*j)
                var end:=seat+v(-18.+j*16.,-36.*beat)
                haze(end,42.,ROSE,sin(PI*beat)*.38)
                for i in 3:
                    blossom(i,end+v(13.*(i-1.)*beat,11.*sin(i)),1.+2.*beat+i,13.,sin(PI*beat))
            var u:=span(t,.42,1.216)
            var next:=fly(seat,v(-28.,-223.),v(136.,-32.),u)
            prop("rose",next,45.,-1.+3.4*u,power*sin(PI*u))
        "R25":
            var p:=v(-162.,-45.)
            var awake:=fade(t,.383,.52,.953,1.151)
            prop("awake",v(-139.,-34.),106.,0.,awake,MID,-1.)
            var f:=span(t,.10,.894)
            var quill:=fly(v(-88.,-187.),v(-234.,-117.),p,f)
            prop("plume",quill,26.,sin(t*4.),power)
            glints(p,span(t,.734,1.368),7,31.,HONEY)
            haze(p,29.,HONEY,power*.48)
        "R08":
            for j in 3:
                var f:=span(t,.13*j,.882+.13*j)
                wave(v(143.,-206.+67.*f),24.+f*73.,12.+21.*f,HONEY,power*sin(PI*f),0.,TAU,1.94)
            shine(v(138.,-192.),13.,power)
        "A02","U34","U32":
            var pin:=v(124.,-59.)
            var f:=gate(t,.127,.947)
            var target:=v(15.,-27.)
            var ticket:=fly(pin,v(214.,-221.),target,1.-f if kind==2 else f)
            prop("ticket",ticket,48.,-.54+1.31*flow,power)
            glints(pin,flow,13,61.,HONEY,power)
        "U11":
            for i in 10:
                var angle:=i*.627+flow*1.4
                var center:=v(126.,-174.)+v(24.*sin(PI*flow),31.*flow)
                shard(center,i,42.,angle,power,119.*sin(PI*flow),.4)
        "U30":
            var p:=fly(v(-134.,-181.),v(-148.,-289.),v(127.,-278.),flow)
            prop("paper",p,49.,.15,power,MID,-1.)
            glints(p,flow,6,29.,SKY)
        _:
            var slot:=v(-150.,-171.)
            if key in ["U10","U31","R07"]:slot=v(-129.,-57.)
            if key=="U35":slot=v(129.,-207.)
            if key=="U12":slot=v(131.,-54.)
            var c:=ROSE if key in ["R06","U31"] else SKY if key in ["U10","U35"] else HONEY
            glints(slot,flow,13,76.,c,power)
            arc(slot,21.+39.*flow,flow*2.,TAU*power,c,power*.71,1.4)
            if key in ["R23","U33"]:
                prop("plume",slot+v(47.*flow,-81.*flow),26.,-1.+flow,power)
            elif key in ["U12","U35","R07","R06"]:
                prop("rose" if key in ["R06","R07"] else "branch",slot+v(-31.*flow,-74.*flow),44.,-.36+.7*flow,power)
