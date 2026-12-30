extends RefCounted

# Right-handed local stage coordinates, in the same units as the 15-section puppet.
# Each sprite is drawn straight from its mipmapped atlas. Recording only happens in tests.
const ORANGE:=Color("df927d")
const HONEY:=Color("f6c6b4")
const PEARL:=Color("fff0df")
const DUSK:=Color("8f7fae")
const SKY:=Color("cfdaeb")
const AZURE:=Color("849bb5")
const ROSE:=Color("e89aa3")
const DARK:=Color("272137")
const MID:=Vector2(.5,.5)
const FULL:=Rect2(0.,0.,1.,1.)
static var atlas:Dictionary={}
static var pieces:Dictionary={}
static var glow:Texture2D
var paper:CanvasItem
var record:Array=[]
var mix:=1.
var lane:=1.
var world:=Transform2D.IDENTITY
var front:=false

func _init(canvas:CanvasItem,props:Dictionary) -> void:
    paper=canvas
    if not pieces.is_empty():return
    for key:String in props:
        var row:Array=props[key]
        var name:String=row[0]
        pieces[key]=[null,Rect2(row[1],row[2],row[3],row[4]),name]
    var gradient:=Gradient.new()
    gradient.offsets=PackedFloat32Array([0.,.12,.34,.68,1.])
    gradient.colors=PackedColorArray([Color.WHITE,Color(1.,1.,1.,.83),Color(1.,1.,1.,.46),Color(1.,1.,1.,.09),Color(1.,1.,1.,0.)])
    var radial:=GradientTexture2D.new()
    radial.width=112
    radial.height=112
    radial.fill=GradientTexture2D.FILL_RADIAL
    radial.fill_from=MID
    radial.fill_to=Vector2(1.,.5)
    radial.gradient=gradient
    glow=radial

# The full cast shares textures. A combat that only uses a few powers does
# not decode the rest of the sheets or allocate a RenderTexture per effect.
func sprite(key:String) -> Array:
    var part:Array=pieces[key]
    if paper and part[0]==null:
        var name:String=part[2]
        if not atlas.has(name):
            atlas[name]=load("res://ClaudeLady/art/operetta/"+name+".png")
        part[0]=atlas[name]
    return part

func flush() -> Array:
    if paper:paper.draw_set_transform(Vector2.ZERO)
    var result:=record
    record=[]
    return result

func v(x:float,y:float) -> Vector2:
    return Vector2(x,y)
func q(n:float) -> int:
    return roundi(n*10.)
func dir(a:float) -> Vector2:
    return Vector2.from_angle(a)
func gate(t:float,x:float,y:float) -> float:
    return smoothstep(x,y,t)
func fade(t:float,x:float,y:float,z:float,end:float) -> float:
    return gate(t,x,y)*(1.-gate(t,z,end))
func span(t:float,a:float,b:float) -> float:
    return clampf((t-a)/(b-a),0.,1.)
func fly(start:Vector2,mid:Vector2,end:Vector2,t:float) -> Vector2:
    return start.lerp(mid,t).lerp(mid.lerp(end,t),t)
func br(t:float,offset:=0.) -> float:
    return sin(TAU*t/4.+offset)
func tint(c:Color,amt:float) -> Color:
    return Color(c,clampf(amt,0.,1.))

# Rotated and projected quad. Supplied anchors refer to the full painted region,
# even when the hinge or turning page uses just a vertical strip.
func prop(key:String,p:Vector2,w:float,r:=0.,a:=1.,anchor:=MID,scale_x:=1.,scale_y:=1.,skew:=0.,sub:=FULL) -> void:
    var alpha:=a*mix
    if alpha<.008 or w<.25 or absf(scale_x)<.002 or absf(scale_y)<.002 or sub.size.x<.001 or sub.size.y<.001:return
    var data:Array=sprite(key)
    var rect:Rect2=data[1]
    var h:=w*rect.size.y/rect.size.x
    var x:=dir(r)*w*scale_x
    var y:=v(skew,scale_y).rotated(r)*h
    var origin:=p+x*(sub.position.x-anchor.x)+y*(sub.position.y-anchor.y)
    x*=sub.size.x
    y*=sub.size.y
    if paper:
        paper.draw_set_transform_matrix(world*Transform2D(x,y,origin))
        var src:=Rect2(rect.position+rect.size*sub.position,rect.size*sub.size)
        paper.draw_texture_rect_region(data[0],FULL,src,tint(Color.WHITE,alpha),false,true)
        paper.draw_set_transform_matrix(world)
    else:
        var op:=[key,q(origin.x),q(origin.y),q(x.x),q(x.y),q(y.x),q(y.y),roundi(minf(1.,alpha)*255.)]
        if sub!=FULL:op += [roundi(sub.position.x*10000.),roundi(sub.position.y*10000.),roundi(sub.size.x*10000.),roundi(sub.size.y*10000.)]
        record.append(op)

func haze(p:Vector2,r:float,c:Color,a:float,aspect:=1.) -> void:
    if r<.3 or a*mix<.008:return
    var col:=tint(c,a*mix*.78)
    if paper:
        var rad:=v(r,r*aspect)
        paper.draw_texture_rect(glow,Rect2(p-rad,2.*rad),false,col)
    else:record.append([1,col.to_html(),q(p.x),q(p.y),q(r),q(r*aspect)])

func line(x:Vector2,y:Vector2,width:float,c:Color,a:float) -> void:
    if a*mix<.01 or width<.05 or x.distance_squared_to(y)<.02:return
    var col:=tint(c,a*mix)
    if paper:paper.draw_line(x,y,col,width,true)
    else:record.append([2,col.to_html(),q(x.x),q(x.y),q(y.x),q(y.y),maxi(1,q(width))])

func point(p:Vector2,r:float,c:Color,a:float) -> void:
    if a*mix<.01 or r<.16:return
    var col:=tint(c,a*mix)
    if paper:paper.draw_circle(p,r,col,true,-1.,true)
    else:record.append([3,col.to_html(),q(p.x),q(p.y),q(r)])

func arc(p:Vector2,r:float,start:float,angle:float,c:Color,a:float,width:=1.) -> void:
    if a*mix<.01 or width<.08 or r<.1 or absf(angle)<.01:return
    var col:=tint(c,a*mix)
    if paper:paper.draw_arc(p,r,start,start+angle,clampi(ceili(absf(angle)*r*.25),8,100),col,width,true)
    else:record.append([4,col.to_html(),q(p.x),q(p.y),q(r),roundi(start*1000.),roundi(angle*1000.),maxi(1,q(width))])

func path(points:PackedVector2Array,c:Color,a:float,width:=0.) -> void:
    if a*mix<.01 or points.size()<3:return
    var col:=tint(c,a*mix)
    if paper:
        if width>0.:paper.draw_polyline(points,col,width,true)
        else:paper.draw_colored_polygon(points,col)
    else:
        var op:=[5,col.to_html(),maxi(1,q(width)) if width>0. else 0]
        for p in points:op.append_array([q(p.x),q(p.y)])
        record.append(op)

func shine(p:Vector2,r:float,a:float,c:=PEARL,turn:=0.) -> void:
    if r<.45 or a*mix<.014:return
    # A loaded brush leaves an off-axis touch, with a broken rather than a star-shaped edge.
    var x:=dir(turn-.56)*r
    var y:=v(-x.y,x.x)
    haze(p,r*1.55,c,a*.26)
    path(PackedVector2Array([p-x*.75,p-x*.43-y*.29,p+x*.48-y*.12,p+x*.68+y*.04,p-x*.08+y*.28]),c,a*.92)

func glints(p:Vector2,t:float,n:int,rad:float,c:Color,a:=1.,stretch:=1.) -> void:
    if t<=0. or t>=1. or a*mix<.01:return
    var count:=ceili(float(n)*.58)
    for i in count:
        var angle:=TAU*i/count+.44*sin(i*3.61)
        var d:=dir(angle)
        d.y*=stretch
        var b:=a*sin(PI*t)*(.74+.17*cos(i*5.37))
        var pos:=p+d*rad*(.66+.28*cos(7.18*i))*sqrt(t)+v(19.*t,26.*t*t)
        if i%3==0:shine(pos,(5.+i%5)*b,b,PEARL,.23+t)
        else:line(pos,pos-d*maxf(2.,6.*(1.-t)),1.25+float(i%3)*.39,c,b)

func mote(p:Vector2,drift:float,amount:float,c:=HONEY) -> void:
    if amount*mix<.01:return
    for i in 5:
        var phase:=fposmod(drift/2.+i*.382,1.)
        var pos:=p+v(sin(i*33.+drift*PI*.5)*16.+i*13.-26.,-phase*70.)
        var alpha:=amount*sin(phase*PI)
        if i==1:shine(pos,5.,alpha,c)
        else:point(pos,.65+float(i%2)*.55,c,alpha)

func floor_light(p:Vector2,w:float,a:float,c:=ORANGE) -> void:
    if a*mix<.008:return
    haze(p+v(0.,1.),w*.83,DARK,a*.92,.14)
    haze(p,w*.62,c,a*.36,.086)

func wave(p:Vector2,r:float,h:float,c:Color,a:float,phase:=0.,sweep:=TAU,width:=1.3) -> void:
    if r<1. or a*mix<.01:return
    var pts:=PackedVector2Array()
    for i in 33:
        var d:=dir(phase+sweep*i/32.)
        pts.append(p+v(d.x*r,d.y*h))
    path(pts,c,a,width)
