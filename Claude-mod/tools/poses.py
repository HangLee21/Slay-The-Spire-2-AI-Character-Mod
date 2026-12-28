"""Bake the joint choreography for the Godot actor and the offline stage.
Coordinates refer to the original, untouched 1254 px sheets. No pixels are baked here.
"""
from math import sin,cos,radians,pi,ceil
from pathlib import Path
import argparse,json
ROOT=Path(__file__).resolve().parents[1]
OUT=ROOT/'prototype/Visuals/scenes/score.json'
# sprite -> atlas name, rectangle in that atlas, then attachment point in atlas space.
# Two layers can share a texture but use independent pivots.
regions={
 'calm':('visages',0,0,623,615,355,498),
 'closed':('visages',627,0,627,615,983,498),
 'sharp':('visages',0,624,623,630,355,1126),
 'smile':('visages',627,624,627,630,983,1126),
 'torso':('couture',0,0,622,620,384,493),
 'puff':('couture',640,0,614,620,907,120),
 'boot':('couture',0,626,622,628,268,1200),
 'knot':('couture',640,626,614,628,988,699),
 'fan':('gauntlets',2,40,609,532,78,443),
 'shield':('gauntlets',630,40,624,532,690,443),
 'timepiece':('gauntlets',0,666,611,458,76,969),
 'invite':('gauntlets',630,666,624,458,697,967),
 'pleats':('silk',0,0,603,601,354,34),
 'billow':('silk',605,0,649,601,1056,34),
 'locks':('silk',0,611,577,643,391,704),
 'wind':('silk',585,611,669,643,1125,704),
 'point':('cadence',0,155,624,344,78,300),
 'stamp':('cadence',635,155,619,344,761,302),
 'stride':('cadence',0,697,626,540,435,770),
 'pool':('cadence',630,697,624,540,949,836),
 'port':('night',0,0,630,626,541,452),
 'starboard':('night',642,0,612,626,732,559),
 'train':('night',0,641,630,613,577,688),
 'singer':('night',642,641,612,613,926,921),
}
arm_specs={
 'fan':(.144,17,496,-310),'shield':(.171,15,298,-340),
 'timepiece':(.122,18,391,-128),'point':(.164,-1,505,2),
 'stamp':(.142,0,359,143),'invite':(.122,9,475,-35)
}
def clamp(v,a=0,b=1):return max(a,min(v,b))
def ease(v):v=clamp(v);return v*v*(3-2*v)
def rot(p,theta):
    c,s=cos(radians(theta)),sin(radians(theta))
    return (p[0]*c-p[1]*s,p[0]*s+p[1]*c)
def plus(a,b):return (a[0]+b[0],a[1]+b[1])
def end(p,x,y,theta):return plus(p,rot((x,y),theta))

# ms, forward shift, bend of knee, lean, head incl., shoulder swing from vertical,
# forearm heading from horizontal, far arm swing, far forearm heading, stride, skirt swing,
# hair angle, lifted heels (rear then front). 0 degrees is an upright torso.
neutral=[0,0,0,0,8,-40,-16,112,0,0,0,0,0]
still=[0,0,0,4,4,-36,-15,103,0,0,2,0,0]
fallen=[-18,94,27,28,23,64,12,94,0,0,6,0,0]
def k(ms,*p):
    if not p:p=neutral
    assert len(p)==13,(ms,p)
    return (ms,*p)
def c(*seq):return list(seq)
clips={
 'Idle':c(k(0),k(5350)),
 'Relaxed':c(k(0,*still),k(3450,*still)),
 'Attack':c(k(0),k(82,-10,8,-9,5,-43,-68,18,47,-.07,5,11,0,7),
    k(117,13,13,4,-9,9,-56,-16,97,.15,6,10,0,16),
    k(153,69,18,14,-13,65,-20,-39,148,.73,2,21,9,11),
    k(190,100,23,24,-21,89,-3,-48,158,1,0,23,9,0),
    k(248,105,24,25,-18,85,-1,-48,157,1,0,26,7,0),
    k(325,94,19,13,-4,46,-34,-33,138,.83,2,9,6,0),
    k(389,42,9,5,-4,-5,-60,-23,108,.46,-2,-4,1,9),
    k(447,9,4,-4,3,-1,-50,-16,104,.1,-3,-8,0,4), k(511),k(535)),
 'Guard':c(k(0),k(58,1,5,3,3,-8,-30,7,90,.08,-2,4,0,3),
    k(105,5,11,8,5,14,-32,22,45,.28,3,12,0,0),
    k(180,-6,18,4,9,14,-34,22,44,.32,2,9,0,0),
    k(262,-4,15,3,4,11,-32,18,50,.29,0,-3,0,0),
    k(385,3,3,3,-4,4,-37,-8,89,.09,-1,-4,0,3), k(456)),
 'Cast':c(k(0),k(86,-4,7,6,7,0,-38,-15,105,0,0,6,0,0),
    k(180,2,-5,-5,-6,60,-62,-30,114,.1,-2,15,5,4),
    k(268,2,-4,-3,-5,60,-64,-36,124,.1,-1,19,3,3),
    k(392,3,0,0,3,37,-43,-26,110,.06,1,10,0,0),k(540)),
 'PowerUp':c(k(0),k(83,-5,10,5,10,-12,-64,16,70,0,4,6,0,0),
    k(180,0,-11,-6,-12,66,-64,-47,134,.13,4,22,11,11),
    k(278,1,-14,-5,-9,72,-65,-53,145,.17,-1,28,14,14),
    k(430,0,-4,-3,-4,45,-41,-29,124,.07,-3,12,5,4),k(600)),
 'Seal':c(k(0),k(74,-7,1,-7,-10,31,-56,-20,100,.04,1,8,0,2),
    k(126,0,-4,1,-3,66,-45,-22,118,.16,0,9,4,8),
    k(180,17,14,20,8,57,12,-30,157,.32,2,16,3,0),
    k(260,17,14,19,6,57,13,-27,153,.32,2,19,3,0),
    k(405,8,4,6,2,25,-26,-19,115,.12,-2,7,1,3),k(592)),
 'Hit':c(k(0),k(44,-19,5,-12,5,8,-29,25,62,.16,-4,-15,6,0),
    k(99,-26,13,-9,14,21,-12,12,69,.27,-2,-12,0,3),
    k(180,-15,9,8,9,11,-35,1,82,.2,3,15,0,5),k(320)),
 'Dead':c(k(0),k(80,-13,8,-13,3,-11,-25,30,46,.15,-5,-9,0,0),
    k(205,-20,32,6,20,5,9,27,81,.31,2,25,0,0),
    k(380,-18,87,23,23,24,50,17,85,0,0,10,0,0),
    k(480,-18,95,31,30,28,61,10,99,0,0,15,0,0),k(600,*fallen)),
 'Revive':c(k(0,*fallen),k(119,-18,88,18,6,24,45,15,86,0,0,-3,0,0),
    k(288,-10,34,4,-12,45,-4,-26,124,.16,0,11,0,2),
    k(430,2,-6,-8,-5,46,-51,-28,131,.1,-3,29,3,5),k(600)),
 'Win':c(k(0),k(180,3,-4,-4,1,35,-36,-13,115,0,-1,7,0,0),
    k(378,4,7,16,15,22,-28,-29,126,.04,0,19,0,1),
    k(520,4,9,18,12,24,-25,-31,128,.05,0,17,0,0),
    k(744,0,0,0,5,11,-37,-19,105,0,0,-4,0,0),
    k(860,-3,0,-3,4,4,-38,-14,100,0,0,-2,0,0),k(1110)),
}
clips['Nightingale']=clips['PowerUp'][:-1]+[k(491,0,-8,-4,-7,55,-50,-31,134,.1,1,18,6,8),
                                               k(726,0,3,4,-3,25,-27,-21,116,0,-2,-4,0,0),k(934)]
# Retarget between authored contact poses using monotone cubic Hermite curves.
def sample(keys,t):
    i=next((j for j in range(len(keys)-1) if keys[j+1][0]>=t),len(keys)-2)
    a,b=keys[i:i+2];h=b[0]-a[0];u=clamp((t-a[0])/h)
    def slope(index,j):
        if index in (0,len(keys)-1):return 0
        prev,p,nxt=keys[index-1:index+2]
        left=(p[j]-prev[j])/(p[0]-prev[0]);right=(nxt[j]-p[j])/(nxt[0]-p[0])
        return 2*left*right/(left+right) if left*right>0 else 0
    return [a[j]+(b[j]-a[j])*ease(u)+h*u*(1-u)*((1-u)*slope(i,j)-u*slope(i+1,j)) for j in range(1,len(a))]

def posture(label,t,keys):
    shift,dip,spine,head,near,dirn,far,dirf,step,tuck,wind,lift1,lift2=sample(keys,t)
    duration=keys[-1][0]
    wave=2*pi*t/duration
    idle=label in ('Idle','Relaxed')
    calm=label in ('Win','Relaxed')
    night=label=='Nightingale'
    spells=label in ('Cast','PowerUp','Nightingale')
    if idle:
        breath=sin(2*wave)
        shift+=.96*sin(wave)
        dip-=1.25*breath
        spine+=1.07*cos(wave+.58)
        head+=1.75*sin(wave)-.52*breath
        dirn+=4.5*sin(2*wave-.7)
        near+=2.5*cos(wave+.7)
        far+=2.4*sin(wave)
        wind+=3.4*sin(wave-.8)+1.1*sin(2*wave-.45)
        tuck+=1.15*sin(wave-.25)
    fallen=label in ('Dead','Revive')
    kneel=clamp((dip-29)/55) if fallen else 0.
    heel=0 if idle else shift
    hip=(shift,-175+dip)
    base=lambda x,y:end(hip,x,y,spine)
    neck=base(-6,-53)
    near_pivot=base(-15,-43)
    far_pivot=base(10,-42)
    tip=neck
    def put(piece,p,angle,sz,ys=None,alpha=1.):
        return [piece,round(p[0],3),round(p[1],3),round(radians(angle),5),round(sz,5),
                round(ys if ys!=None else sz,5),round(alpha,4)]
    def arm(joint,raise_by,point_at,grip):
        # The puff sleeve's own fitted elbow is at (962,489) in the atlas.
        # The gauntlet always starts exactly there, even during fast transitions.
        turn=8.48-raise_by
        scale=.108
        elbow=end(joint,55*scale,369*scale,turn)
        factor,adjust,x,y=arm_specs[grip]
        return (put('puff',joint,turn,scale),
                put(grip,elbow,point_at+adjust,factor),
                end(elbow,x*factor,y*factor,point_at+adjust))
    fan='fan'
    face='calm'
    if idle:
        if 924<=t<1050 or 2995<=t<3085 or (label=='Idle' and 3168<=t<3230):face='closed'
        elif calm:face='smile'
    elif label=='Attack' and 72<t<364:
        face='sharp'
        if t>115:fan='point'
    elif label=='Guard' and 50<t<382:fan='shield';face='closed' if 157<t<227 else 'sharp'
    elif spells and 67<t<duration-106:
        fan='timepiece';face='closed' if t<147 or (night and t<387) else 'smile'
    elif label=='Seal' and 32<t<485:fan='stamp';face='sharp' if t<316 else 'smile'
    elif label=='Hit' and 13<t<192:face='closed';fan='shield'
    elif fallen:
        if label=='Dead' and t>53 or label=='Revive' and t<343:face='closed'
        if kneel>.3:fan='invite'
        elif label=='Revive' and t<508:fan='timepiece'
    elif label=='Win':
        if t>100:face='closed' if 275<t<592 else 'smile'
        if 146<t<773:fan='shield'
    upper,glove,tip=arm(near_pivot,near,dirn,fan)
    rear,reach,_=arm(far_pivot,far,dirf,'invite')
    # Back leg extends the stride; only the toe remains in contact on a lunge.
    # No lateral motion or vertical oscillation is applied to the idle soles.
    # Alternate the planted foot. The front boot lands first, the trailing
    # heel follows, and the back boot takes her weight for the recovery.
    if label=='Attack':
        travel=ease((t-62)/122)-ease((t-323)/161)
        follow=ease((t-117)/104)-ease((t-255)/114)
        step_back=-31+34*follow
        step_front=21+130*travel
        lift1=8*follow
    elif fallen:
        step_back=-31-24*kneel
        step_front=21+15*kneel
    else:
        step_back=-31+clamp((lift1-1)/5)*(shift-step*31)
        step_front=21+clamp((lift2-1)/5)*(shift+step*21)
    back=(step_back,-lift1)
    front=(step_front,-lift2)
    boot_scale=.098
    foot1=put('boot',back,min(18.,10*step+lift1*.84),boot_scale,alpha=1-ease(kneel*2))
    foot2=put('boot',front,-lift2*.55,boot_scale,alpha=1-ease(kneel*2))
    if kneel>.35:
        skirt=put('pool',hip,0,.384,(-hip[1]+2)/321)
    elif label=='Attack' and .48<step:
        skirt=put('stride',hip,tuck,.43,(-hip[1]-7)/419)
    elif (spells or label=='Revive') and 11<wind:
        skirt=put('billow',hip,tuck,.325,.268)
    else:
        skirt=put('pleats',hip,tuck,.31+step*.024,(-hip[1]-19-max(lift1,lift2)*.82)/546)
    hair=plus(neck,rot((-16,-22),spine+head*.8))
    # Long hair lags the shoulder; a small delayed curve stays visible on recovery.
    if label=='Attack' and t>113 and t<390:
        mane=put('wind',hair,wind*.73+4+spine*.3,.295)
    else:mane=put('locks',hair,wind+spine*.20,.304)
    face_scale=.094
    straps=put('knot',base(-6,4),wind*.75+.6*spine,.106,alpha=1-kneel)
    wing_anchor=base(-16,-39)
    wings=ease((t-48)/195) if night else 1.
    beat=6*sin(2*wave+.15) if idle else 7*sin(wave)
    stretch=-28*sin(pi*clamp((t-48)/620)) if night else 0.
    feathers=(.36+.64*wings)
    wing_a=put('port',wing_anchor,-25+beat+wind*.71-stretch,.30*feathers,alpha=wings*(1-.83*kneel))
    wing_b=put('starboard',plus(wing_anchor,(11,0)),15-beat*.85+stretch,.231*feathers,alpha=wings*(1-.83*kneel))
    tail=put('train',base(-8,-6),11+wind*.41+beat, .245,alpha=wings*(1-kneel))
    r=clamp((t-145)/700) if night else 0.
    bird=put('singer',(25+194*r,-181-99*sin(r*pi)-48*r),-18+50*r,.105,alpha=(sin(r*pi)**.5 if night else 0))
    limbs=[wing_b,tail,wing_a,mane,foot2,foot1,rear,reach,skirt,put('torso',hip,spine,.12),straps,
           put(face,neck,spine+head,face_scale),upper,glove,bird]
    return [limbs,round(tip[0],2),round(tip[1],2),round(heel,2)]
def score():
    data={'regions':regions,'layers':['farWing','ribbons','wing','hair','front','back','farSleeve','farCuff',
        'skirt','body','bow','head','sleeve','cuff','bird'],'clips':{}}
    for label,keys in clips.items():
        duration=keys[-1][0]
        n=ceil(duration*60/1000)
        frames=[posture(label,duration*i/n,keys) for i in range(n+1)]
        if label in ('Idle','Relaxed'):
            assert frames[0]==frames[-1]
            assert all(f[0][4:6]==frames[0][0][4:6] for f in frames)
        for layers,*_ in frames:
            assert len(layers)==len(data['layers'])
            assert all(p[0] in regions and p[4]>0 and p[5]>0 and 0<=p[6]<=1 for p in layers)
        data['clips'][label]={'ms':duration,'frames':frames}
    return data
if __name__=='__main__':
    args=argparse.ArgumentParser()
    args.add_argument('--check',action='store_true')
    data=score()
    encoded=json.dumps(data,separators=(',',':'),ensure_ascii=False)+'\n'
    if args.parse_args().check:
        assert encoded==OUT.read_text(encoding='utf8'),OUT
    else:OUT.write_text(encoded,encoding='utf8')
    print('CHOREOGRAPHY_OK',len(data['regions']),'sprites',len(data['clips']),'clips',
          sum(len(c['frames']) for c in data['clips'].values()),'poses')
