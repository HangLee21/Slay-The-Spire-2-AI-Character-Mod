extends "res://rig.gd"
const SCHEDULE := {34:"B01",98:"B02",170:"B02",194:"B02",218:"B01",242:"B01",266:"B02",295:"B01",370:"B01",386:"B02",398:"B01",417:"B01",432:"B02"}
func run() -> void:
    var argv := OS.get_cmdline_user_args()
    if argv[2]=="new" and not ProjectSettings.load_resource_pack("res://delta.pck",true):
        quit(2)
        return
    if not mount(PackedStringArray([argv[0],argv[1]])):
        printerr(errors)
        quit(3)
        return
    var capture := argv[3]!="data"
    var vp := SubViewport.new()
    if capture:
        vp.size=Vector2i(640,600)
        vp.render_target_update_mode=SubViewport.UPDATE_ALWAYS
        root.add_child(vp)
        var bg:=Sprite2D.new()
        bg.texture=load("res://Liubai/art/world/courtyard.png")
        bg.centered=false
        bg.scale=Vector2.ONE*600./bg.texture.get_height()
        bg.position.x=-15.
        vp.add_child(bg)
        var dim:=ColorRect.new()
        dim.size=Vector2(640,600)
        dim.color=Color(.04,.055,.12,.24)
        vp.add_child(dim)
        body.reparent(vp)
        body.position=Vector2(229,437)
        body.scale=Vector2.ONE*1.27
    else:
        vp.free()
    player.callback_mode_process = AnimationMixer.ANIMATION_CALLBACK_MODE_PROCESS_MANUAL
    rig.set_process(false)
    var rate:=int(argv[4])
    var events:={}
    for key in SCHEDULE:events[roundi(float(key)*rate/60.)]=SCHEDULE[key]
    var rows:=[]
    var gain:=-1
    var step:=1./rate
    for i in range(roundi(510.*rate/60.)):
        if i in events:
            var card:String=events[i]
            rig.call("cue_card",card,0,0,false)
            trigger("Attack" if card=="B01" else "Guard")
            if card=="B02":gain=i+ceili(.087*rate)
        if i==gain:rig.call("cue_ward",true)
        if i==roundi(145.*rate/60.) or i==roundi(342.*rate/60.):rig.call("cue_ward",false)
        tick(step)
        var h:=at("Crown",HEAD)+rig.position
        var wrist:=hand_center(1)+rig.position
        var sole:=at("Step1",SOLE)+rig.position
        var pose:Array=rig.get("_pose")
        rows.append([h.x,h.y,wrist.x,wrist.y,sole.x,sole.y,rig.get("_fold"),pose[0].z,rig.get("_name")])
        if capture and (argv[3]=="film" or i in [25,39,43,46,50,56,60,66,100,104,109,113,120,132,170,177,198,224,231,246,271,395]):
            await RenderingServer.frame_post_draw
            var img:=vp.get_texture().get_image()
            if img.save_png("res://"+argv[2]+"/%04d.png"%i)!=OK:
                quit(4)
                return
    var out:=FileAccess.open("res://"+argv[2]+str(rate)+".json",FileAccess.WRITE)
    out.store_string(JSON.stringify(rows))
    out.close()
    print("STUDY_OK ",argv[2]," ",rows.size())
    quit(0)
