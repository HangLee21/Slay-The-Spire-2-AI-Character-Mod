extends SceneTree
## Load the packaged scene into an isolated viewport. All time steps and
## clicks in the review are deterministic; draw the full live canvas.
var view: SubViewport
var scene: Control
var stage
var player: AnimationPlayer
var name:=OS.get_environment("VIEW_TAG")
var dir:=OS.get_environment("LADY_PROOF_DIR")
var release_dir:=OS.get_environment("SCENE_ROOT")
var pack:=OS.get_environment("LADY_PROOF_PCK")
var marks: Array=[]
var errors:=0
var when:=0
var rate:=60

func _initialize() -> void:
    call_deferred("run")

func spawn() -> void:
    scene=load("res://ClaudeLady/scenes/select.tscn").instantiate()
    view.add_child(scene)
    stage=scene.get_node("Atelier/Blossoms")
    stage.set_process(false)
    stage.set_process_input(false)
    player=scene.get_node("AnimationPlayer")
    player.pause()
    player.seek(0.,true)
    stage._fit()
    when=0

func tap(p: Vector2,expect: String) -> void:
    var e:=InputEventMouseButton.new()
    e.pressed=true
    e.button_index=MOUSE_BUTTON_LEFT
    e.position=stage._screen(p)
    stage._input(e)
    if stage.reaction!=expect:
        printerr("ERROR: click at ",p," returned ",stage.reaction," expected ",expect)
        errors+=1

func cursor(p: Vector2) -> void:
    var e:=InputEventMouseMotion.new()
    e.position=stage._screen(p)
    stage._input(e)

func advance() -> void:
    when+=1
    stage.tick(1./rate)
    player.seek(minf(.64,float(when)/rate),true)

func draw_now() -> void:
    await process_frame
    RenderingServer.force_draw(false)

func save(p: String) -> void:
    await draw_now()
    var frame:=view.get_texture().get_image()
    if not frame or frame.is_empty() or frame.save_png(dir.path_join(p+".png"))!=OK:
        errors+=1
        return
    var dress=stage.lady
    marks.append([p,when,stage.reaction,stage.pose,dress.opening,
        str(dress.transform*(dress.head*dress.CROWN)),str(dress.transform*(dress.head*dress.EYES)),
        str(dress.transform*(dress.head*dress.DAISY)),str(dress.transform*dress.TICK),
        str(dress.transform*(dress.hand*dress.PIN))])

func photos() -> void:
    for frame in 845:
        if frame==132: tap(Vector2(1132,210),"face")
        if frame==270: cursor(Vector2(110,470))
        if frame==309: tap(Vector2(1132,210),"face")
        if frame==337: tap(Vector2(1132,210),"again")
        if frame==503: tap(Vector2(1095,461),"watch")
        if frame==535: tap(Vector2(886,251),"watch")
        if frame==563: tap(Vector2(1095,461),"chime")
        if frame==800: tap(Vector2(1358,302),"chair")
        advance()
        var files={58:"hall",75:"blink",137:"touch",145:"opening",164:"fan",181:"peek",292:"settled",
                   372:"seal",524:"winding",637:"bird",676:"over",704:"return",828:"wind"}
        if files.has(frame): await save(files[frame])

func sizes() -> void:
    for dims in [Vector2i(1024,768),Vector2i(1280,800),Vector2i(1280,720),Vector2i(1720,720),Vector2i(2560,720)]:
        view.size=dims
        await draw_now()
        stage._fit()
        for k in 54: advance()
        await save("ratio-"+str(dims.x)+"-"+str(dims.y))

func details() -> void:
    view.size=Vector2i(816,844)
    await draw_now()
    stage._fit()
    scene.clip_contents=false
    for frame in 385:
        if frame==132: tap(Vector2(1132,210),"face")
        if frame==308: tap(Vector2(1132,210),"face")
        if frame==337: tap(Vector2(1132,210),"again")
        advance()
        var files={58:"rest",75:"mid",79:"close",137:"touch",145:"opening",164:"fan",181:"peek",372:"seal"}
        if files.has(frame):
            var neutral=stage.lady.transform
            var focus:=Transform2D(0.,Vector2.ONE*2.92,0.,Vector2(408.,381.)-Vector2(1132.,257.)*2.92)
            stage.lady.transform=stage._last_frame.affine_inverse()*focus*neutral
            stage.silk.hide()
            await save("detail-"+files[frame])
            stage.lady.transform=neutral

func full_length() -> void:
    # Render a fresh instance from the selected pack at its natural layer
    # resolution. Use the same instant in the breathing cycle on both sides.
    scene.hide()
    stage._reset()
    for f in 59: stage.tick(1./60.)
    view.size=Vector2i(1180,1480)
    view.transparent_bg=true
    var w=stage.lady
    w.reparent(view,false)
    w.transform=Transform2D(0.,Vector2(24.,72.))
    var title:="full"
    await save(title)
    var crown:Vector2=w.transform*(w.head*w.CROWN)
    var chin:Vector2=w.transform*(w.head*w.JOIN)
    var nape:Vector2=w.transform*(w.waist*w.NAPE)
    var floor_y:float=72.+w.FREE_PAD.y
    var pad:Vector2=w.SUPPORT_PAD
    var heel:Vector2=w.SUPPORT_HEEL
    var links:={}
    for key in ["socket","elbow","wrist","grip","eyes","daisy"]:
        var p:Vector2=w.transform*{"socket":w.shoulder*w.SHOULDER,"elbow":w.elbow*w.ELBOW,"wrist":w.hand*w.WRIST,"grip":w.hand*w.PIN,"eyes":w.head*w.EYES,"daisy":w.head*w.DAISY}[key]
        links[key]=[p.x,p.y]
    var metrics:={"pck":FileAccess.get_sha256(pack),"anchors":links,"image":FileAccess.get_sha256(dir.path_join(title+".png")),
        "crown":crown.y,"nape":[nape.x,nape.y],"chin":[chin.x,chin.y],"floor":floor_y,
        "waist":72.+w.SEAM.y,"support":[24.+pad.x,24.+heel.x],"watch":72.+w.tick_position.y}
    var report:=FileAccess.open(dir.path_join(title+".json"),FileAccess.WRITE)
    report.store_string(JSON.stringify(metrics,"  ")+"\n")
    report.close()

func run() -> void:
    if not ProjectSettings.load_resource_pack(pack,false):
        quit(1)
        return
    view=SubViewport.new()
    view.size=Vector2i(1920,1080)
    view.render_target_update_mode=SubViewport.UPDATE_ALWAYS
    root.add_child(view)
    spawn()
    for i in 3: await draw_now()
    if name=="proof":
        await photos()
        scene.free()
        spawn()
        await details()
        scene.free()
        spawn()
        await sizes()
        scene.free()
        spawn()
        await draw_now()
    await full_length()
    var data:=FileAccess.open(dir.path_join(name+"-marks.json"),FileAccess.WRITE)
    data.store_string(JSON.stringify({"pck":FileAccess.get_sha256(pack),"frames":marks},"  ")+"\n")
    data.close()
    view.free()
    if not errors: print("TERRACE_VIEW_OK ",name," ",marks.size())
    quit(1 if errors>0 else 0)
