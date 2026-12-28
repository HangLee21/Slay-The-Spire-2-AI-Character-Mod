extends SceneTree
# Standalone midnight clearing for the rehearsal. Only camp.tscn is mounted in game.
class Clearing extends Node2D:
    var t:=0.
    func oval(p:Vector2,r:Vector2,c:Color) -> void:
        draw_set_transform(p,0.,r)
        draw_circle(Vector2.ZERO,1.,c)
        draw_set_transform(Vector2.ZERO)
    func _draw() -> void:
        for y in 132:
            draw_rect(Rect2(0,y*3,896,3),Color("17182e").lerp(Color("85526b"),float(y)/132.))
        for i in 77:
            draw_circle(Vector2(fposmod(i*139.25,896.),fposmod(i*31.47,229.)),.55+.6*absf(sin(i*341.)),Color(1.,.86,.68,.5+.28*sin(i+t*TAU/3.2)))
        for row in 3:
            var c:Color=[Color("37304f"),Color("26233f"),Color("19172c")][row]
            for j in 49:
                var x:=j*21.+13.*sin(j*54.42+row)
                var y:=179.+row*71.+45.*sin(j*.19+row)-44.*cos(j*.36)
                var ht:=38.+(1.+sin(j*7.46+row*2.))*float(31+17*row)
                for k in 4:
                    var top:=Vector2(x,y-ht*(1.-k*.18))
                    var half:=ht*(.13+.028*k)
                    draw_colored_polygon(PackedVector2Array([top,top+Vector2(-half,ht*.47),top+Vector2(half,ht*.47)]),c)
                draw_rect(Rect2(x-4.,y-ht*.2,9.,410.-y+ht*.2),c)
        draw_rect(Rect2(0,292,896,62),Color("19172c"))
        draw_rect(Rect2(0,345,896,195),Color("191729"))
        for i in 94:
            var pos:=Vector2(fposmod(i*97.1,896.),347.+fposmod(i*14.95,185.))
            oval(pos,Vector2(24.+14.*cos(i),3.),Color("242039"))
        oval(Vector2(526.,426.),Vector2(258.,31.),Color("100f20"))
        var p:=Vector2(157.,390.)
        for i in 24:
            var scale_f:=1.-i/26.
            oval(p+Vector2(0.,-53.),Vector2(226.,175.)*scale_f,Color(1.,.35,.055,.024))
            oval(p,Vector2(238.,52.)*scale_f,Color(1.,.38,.055,.024))
        for i in 11:
            var a:=i*2.4
            var b:=p+Vector2(98.*sin(a),22.*cos(a))
            oval(b,Vector2(22.,13.),Color("403044"))
            oval(b-Vector2(0.,5.),Vector2(19.,8.),Color("905245"))
        for i in [-1,1]:
            var q:=Vector2(68.,24.*i)
            draw_line(p-q,p+q,Color("421f29"),27.,true)
            draw_line(p-q-Vector2(0,7),p+q-Vector2(0,7),Color("b44f2b"),6.,true)
            draw_circle(p+q,12.,Color("8e4230"))
        for i in 8:
            var x:float=48.*sin(i*2.49)
            var h:=115.+26.*sin(t*5.*TAU/6.4+i)-absf(x)
            var base:=Vector2(158.+x,388.)
            for j in 3:
                var poly:=PackedVector2Array()
                for k in 23:
                    var f:=1.-absf(k-11.)/11.
                    var drift:=f*(11.*sin(t*5.*TAU/6.4-4.*f+i)+8.*cos(t*4.*TAU/6.4+i))
                    var breadth:=(28.-6.*j)*(1.-f)*(.83+.28*cos(f*7.-t*5.*TAU/6.4+i))
                    poly.append(base+Vector2(drift+signf(k-11.)*breadth,-f*h*(1.-.25*j)))
                draw_colored_polygon(poly,[Color("f86021"),Color("ffa72b"),Color("ffef95")][j])
        for i in 22:
            var f:=fposmod(t/1.6+i*.635,1.)
            draw_circle(Vector2(149.+51.*sin(i)+f*26.*sin(i+t*TAU/3.2),359.-188.*f),1.88*(1.-f),Color("ffca67"))

func _init() -> void:
    call_deferred("run")

func run() -> void:
    var args:=OS.get_cmdline_user_args()
    assert(ProjectSettings.load_resource_pack(args[0],true))
    if args[1]!="-":
        var pkg:=PCKPacker.new()
        var path:=ProjectSettings.globalize_path("res://night.pck")
        assert(pkg.pck_start(path)==OK)
        for f in ["camp.tscn","nightlight.gd","nightlight.gdshader"]:
            assert(pkg.add_file("res://Liubai/scenes/"+f,args[1].path_join(f))==OK)
        assert(pkg.flush()==OK and ProjectSettings.load_resource_pack(path,true))
    var display:=SubViewport.new()
    display.size=Vector2i(896,540)
    display.render_target_update_mode=SubViewport.UPDATE_ALWAYS
    display.disable_3d=true
    root.add_child(display)
    var forest:=Clearing.new()
    display.add_child(forest)
    var packed:=load("res://Liubai/scenes/camp.tscn") as PackedScene
    var camp:=packed.instantiate() as Node2D
    display.add_child(camp)
    camp.position=Vector2(527.,306.)
    camp.scale=Vector2.ONE*1.34
    var player:=camp.get_node("AnimationPlayer") as AnimationPlayer
    var flight=camp.get_node("ControlRoot/Nightlight")
    var hit:=camp.get_node("%Hitbox") as Control
    player.callback_mode_process=AnimationMixer.ANIMATION_CALLBACK_MODE_PROCESS_MANUAL
    player.play("Camp")
    var marks:=[0,60,84,173,200,210,214,216,218,220,223,224,228,240,249,256,272,280,284,287,305,326,383]
    var full:=args[3]=="movie"
    var first:=Vector2.ZERO
    var prev:=Vector2.ZERO
    var step:=0.
    for i in 385:
        player.seek(i/60.,true)
        if i==0:first=flight.pin
        if i>0:step=maxf(step,prev.distance_to(flight.pin))
        prev=flight.pin
        assert(hit.get_rect().has_point(prev))
        if i==384:break
        if not full and not i in marks:continue
        forest.t=i/60.
        forest.queue_redraw()
        await process_frame
        await RenderingServer.frame_post_draw
        var frame:=display.get_texture().get_image()
        assert(frame.get_pixel(567,264).r>.24,"Empty camp capture")
        assert(frame.save_png(args[2].path_join("camp-%03d.png"%i))==OK)
    assert(prev.distance_to(first)<.01 and step<11.)
    print("CAMP_OK frames=",384 if full else marks.size()," seam=",prev.distance_to(first)," maxstep=",step)
    quit()


