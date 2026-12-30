extends "res://ClaudeLady/scenes/brush.gd"

# One singing bird. P is the joint between the breast and the two wings.
# Their opposing projections share this joint throughout a beat.
func singer(p:Vector2,w:float,t:float,roll:float,a:float,glide:float) -> Vector2:
    var near:=v(.931,.881)
    var far:=v(.075,.878)
    var wing:=sin(PI*4.*t+.15)
    var bank:=cos(PI*4.*t)
    var lift:=.656+.30*wing
    var far_lift:=.62+.31*sin(PI*4.*t-.57)
    var shoulder:=p+v(-.045*w,-.015*w).rotated(roll)
    var aim:=p+v(.442,-.051).rotated(roll)*w
    if a*mix<.008:return aim
    haze(p,w*1.08,ORANGE,.26*a,.70)
    haze(p+v(.13,-.17)*w,.61*w,HONEY,.21*a)
    # Rear wing rotates into depth. Primary feathers trail the upstroke.
    prop("far",p+v(.018,-.077).rotated(roll)*w,w*.58,roll-.38-.40*wing,a*.9,far,.87+.09*bank,far_lift,.10)
    prop("body",p,w,roll,a,v(.548,.38))
    prop("near",shoulder,w*(.71+.23*glide),roll+.11+.34*wing,a,near,1.-.15*bank,lift,.12*bank)
    return aim

func chains(t:float,vis:float) -> void:
    var snap:=span(t,.435,1.235)
    var a:=vis*(1.-gate(snap,.23,.84))
    if a<.012:return
    for side:float in [-1.,1.]:
        var post:=v(113.*side,-181.+145.*snap*snap)
        var lean:float=-.33+.66*snap+.86*snap*snap
        prop("iron",post,124.,-side*lean,.97*a,v(.11,.147),-.92*side,.90)
    var latch:=v(-21.*snap,-112.-83.*snap+316.*snap*snap)
    prop("lock",latch,32.,-snap*2.7,a)
    haze(latch,31.,ORANGE,.54*fade(t,.22,.40,.43,.68))
    shine(latch,8.+9.*sin(PI*span(t,.36,.68)),fade(t,.359,.436,.49,.625))
    glints(latch,span(t,.408,.985),9,118.,HONEY,a)

func dawn(t:float) -> void:
    var open:=gate(t,.406,1.256)
    var loose:=span(t,.465,1.48)
    var flame:=fade(t,.267,.588,.82,1.73)
    var anchor:=v(0.,-167.)
    var cage_alpha:=fade(t,0.,.157,.72,1.175)
    var first:=gate(t,.11,.251)
    var angle:=.118*br(t-2.4)
    var follow:=gate(t,1.55,2.24)
    var p:=v(76.,-217.)
    if t>.435:
        # First pull away from the hand. Only bank back once clear of her wingtip.
        var spring:=gate(t,.435,.833)
        var climb:=gate(t,.783,1.364)
        var drift:=gate(t,1.324,2.288)
        p=fly(p,v(133.,-198.),v(198.,-229.),spring)
        p=fly(p,v(233.,-267.),v(201.,-339.),climb)
        p=fly(p,v(151.,-401.),v(53.,-356.),drift)
    p+=v(19.*br(t-2.4),8.*br(2.*(t-2.4),.67))*follow
    var w:=57.+39.*gate(t,.412,.953)-16.*gate(t,1.261,2.21)
    var turn:float=.094-.51*sin(loose*PI)+.054*gate(t,1.13,1.98)+angle*follow
    var nose:=p+v(.442,-.051).rotated(turn)*w
    if not front:
        if cage_alpha>.008:
            haze(anchor,191.,DARK,cage_alpha*.93,1.18)
            haze(anchor,165.,DUSK,cage_alpha*.5)
            var width:=262.*(.88+.12*gate(t,.018,.148))
            # Separate halves pivot about their outer uprights instead of stretching the bars.
            for side:float in [-1.,1.]:
                var hinge:=anchor+v(side*(width*.467+open*40.),open*34.)
                var pin:=v(.5+side*.467,.50)
                var slice:=Rect2(.5 if side>0. else 0.,0.,.50,1.)
                prop("bars",hinge,width,side*open*.21,cage_alpha,pin,1.-.84*open,.91,-side*.10*open,slice)
        # Wind through the doors follows the lift of her shoulders. The quick break
        # opens into an asymmetrical stream of loose vanes, never a hard radial ring.
        if flame>.012:
            var light:=v(11.,-217.-32.*open)
            haze(light,249.,ROSE,flame*.58,1.11)
            haze(light,145.,PEARL,flame*.64)
            floor_light(v(0.,-6.),267.,flame)
        var bright:=fade(t,.403,.754,1.132,2.182)
        if bright>.01:
            for i in 16:
                var u:=fposmod(float(i)*.539,1.)
                var progress:=span(t,.439+.26*u,1.402+.768*u)
                if progress<=0. or progress>=1.:continue
                var side:float=1. if i%2 else -1.
                var origin:=v(27.*side,-177.+52.*sin(i*2.31))
                var lift:=v(side*(169.+72.*u),-329.-76.*cos(i))
                var end:=v(side*(117.+103.*u),-17.-61.*u)
                var feather:=fly(origin,lift,end,progress)
                feather+=v(21.*sin(TAU*progress+i),-28.*sin(progress*PI))
                var turn0:=side*(.23+2.93*progress)+.63*cos(i)
                var span0:=.38+.62*absf(cos(progress*3.8+i))
                prop("plume",feather,16.+22.*u,turn0,bright*sin(PI*progress),MID,1.,span0)
        if follow>.01:
            haze(p,88.,ROSE,.29*follow)
            mote(v(132.,-228.),t,follow*.56,PEARL)
        return
    chains(t,cage_alpha)
    if flame>.01:glints(v(43.,-217.),span(t,.44,1.44),8,147.,PEARL,flame,.74)
    # This is the moment from the card: they meet beak to paper, then the lock gives way.
    var crease:=fade(t,.011,.178,.531,.734)
    if crease>.008:
        var x:=gate(t,.029,.346)
        var away:=gate(t,.465,.95)
        var beak:=fly(v(181.,-130.),v(158.,-237.),v(101.,-216.),x).lerp(nose,gate(t,.27,.35))
        beak+=v(35.*away,-58.*away)
        var bob:=.12*sin(7.*t)*(1.-x)+.47*away
        prop("paper",beak,42.+6.*x,bob,crease,v(.039,.563))
        shine(nose,11.,fade(t,.306,.386,.452,.606))
    if first>.0:
        if flame>.02 and t>.61:
            for j in 3:
                var wind0:=span(t,.61+.086*j,1.58+.09*j)
                var tip:=p+v(-w*(.36+.34*wind0),w*.32)
                var at:=fly(tip,tip+v(-53.,-8.),tip+v(-118.,124.),wind0)
                prop("plume",at,19.-2.*j,.44+j+.72*wind0,flame*sin(PI*wind0))
        singer(p,w,t,turn,first,.12+.88*flame)
        # After her flight the folded visitor returns for a brief quiet duet.
        # The path has a closed four-second period and never crosses the face.
        if t>1.3:
            var phase:=TAU*(t-2.4)/4.
            var proximity:=.5+.5*cos(phase)
            var glide_p:=nose+v(12.+99.*(1.-proximity),-5.-41.*sin(phase))
            var amount:=gate(t,1.719,2.34)*(.26+.74*proximity)
            prop("paper",glide_p,32.,sin(phase)*.218,amount*.92,v(.039,.563))
        if follow>.15:
            var ft:=v(-144.-19.*br(t),-161.+41.*br(t,1.7))
            prop("plume",ft,33.,.8*br(t),.67*follow)

# The two notes count the two waiting slots in the form. Gameplay determines what resolves.
func chorus(t:float) -> void:
    if not front:return
    var a:=fade(t,0.,.121,.65,1.248)
    if a<.01:return
    var p:=v(98.,-328.)
    haze(p,72.,HONEY,.47*a)
    for i in 2:
        var u:=span(t,.066+i*.169,.922+.165*i)
        var end:=v(113.+63.*i,-64.-i*58.)
        var mid:=v(232.+28.*i,-208.-i*28.)
        var k:=fly(p,mid,end,u)
        var pts:=PackedVector2Array()
        for j in 16:
            pts.append(fly(p,mid,end,u*(.11+.89*j/15.)))
        if u>.008:
            path(pts,HONEY,.21*a,4.6)
            path(pts,PEARL,.39*a,1.2)
        prop("plume",k,23.,u*3.+.33,a*sin(u*PI))
        shine(k,11.,a*sin(u*PI))
        glints(end,span(u,.68,1.),6,33.,HONEY,a)
