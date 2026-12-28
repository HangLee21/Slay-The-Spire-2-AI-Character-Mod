extends "res://rig.gd"
## The previous MotionChecks recorder drives the genuine AnimationPlayer
## and the shipped battle scene. All inputs below are scripted stage cues.
var display: SubViewport
var out := ""
var current := ""
var candidate := false
var lens := Vector2i(800,520)
var dressing: Sprite2D
var props: Sprite2D
var ratio := 1.39
var origin := Vector2(302,458)
var moments := {}
var slate: Node2D
var hit: Node2D
var projection: Node2D

func run() -> void:
    var args := OS.get_cmdline_user_args()
    if args.size() != 5 or not ProjectSettings.load_resource_pack(args[0],true):
        printerr("Supply base pack, tracks, mode, save folder, and loose scene folder or -.")
        quit(1)
        return
    if args[4] != "-":
        var insert := PCKPacker.new()
        var path := ProjectSettings.globalize_path("res://overlay.pck")
        check(insert.pck_start(path) == OK,"Cannot start overlay")
        for f in DirAccess.get_files_at(args[4]):
            if f.ends_with(".gd"):
                check(insert.add_file("res://Liubai/scenes/"+f,args[4].path_join(f))==OK,"Cannot stage "+f)
        check(insert.flush()==OK and ProjectSettings.load_resource_pack(path,true),"Overlay not loaded")
    out = args[3]
    DirAccess.make_dir_recursive_absolute(out)
    current = args[2]
    packed = ResourceLoader.load(BATTLE) as PackedScene
    recording = JSON.parse_string(FileAccess.get_file_as_string(args[1])).player
    if packed == null or not setup():
        printerr("Setup failed ",errors)
        quit(1)
        return
    candidate = rig.has_method("cue_ward")
    if current in ["check","stress"]:
        player.callback_mode_process = AnimationMixer.ANIMATION_CALLBACK_MODE_PROCESS_MANUAL
        rig.set_process(false)
        exercise()
    elif current in ["film","proof"]:
        await rehearse()
    else:
        await theatre()
    if not errors.is_empty():
        printerr("PREVIEW_FAILURE ",errors.slice(0,8))
        quit(1)
        return
    print("WING_OK ",current," new=",candidate," frames=",stats.frames," samples=",moments.size())
    quit()

func build_stage() -> void:
    display=SubViewport.new()
    display.size=lens
    display.render_target_update_mode=SubViewport.UPDATE_ALWAYS
    if RenderingServer.get_current_rendering_method() != "gl_compatibility":
        display.msaa_2d=Viewport.MSAA_4X
    display.disable_3d=true
    root.add_child(display)
    dressing=Sprite2D.new()
    dressing.texture=load("res://Liubai/art/world/courtyard.png")
    dressing.centered=false
    var scale_bg := maxf(lens.x/dressing.texture.get_size().x,lens.y/dressing.texture.get_size().y)
    dressing.scale=Vector2.ONE*scale_bg
    dressing.position=(Vector2(lens)-scale_bg*dressing.texture.get_size())*.5
    dressing.modulate=Color(.66,.72,.81)
    display.add_child(dressing)
    body.reparent(display,false)
    body.position=origin
    body.scale=Vector2.ONE*ratio
    player.callback_mode_process=AnimationMixer.ANIMATION_CALLBACK_MODE_PROCESS_MANUAL
    rig.set_process(false)
    trigger("Idle")
    for i in 24:
        tick(1./60.)

func play_card(code: String, anim: String, opened := 0, answer := 0) -> void:
    rig.cue_card(code,opened,answer,false)
    trigger(anim)

func ward(on: bool) -> void:
    if candidate:
        rig.cue_ward(on)

func contact(kind: int) -> void:
    if kind==3: trigger("Hit")
    if candidate:
        rig.cue_parry(kind)

func cues(f: int) -> void:
    match f:
        33: play_card("B02","Guard")
        39: ward(true)
        94: contact(1)
        126: contact(1)
        156: play_card("B01","Attack",2,2)
        212:
            ward(false)
            contact(2)
        268: play_card("B02","Guard")
        274: ward(true)
        321:
            ward(false)
            contact(3)
        396: play_card("B02","Guard")
        402: ward(true)
        423: contact(1)
        447: play_card("C17","Cast")
        458: ward(false)
        519: play_card("U26","Cast")

func theatre() -> void:
    build_stage()
    var snap := {0:"idle",39:"cover",80:"hold",98:"deflect",135:"rebound",159:"from_ward",163:"unlock",166:"spring",167:"contact",189:"reform",215:"final",225:"petal",243:"open",325:"breach",331:"fall",451:"inhale",461:"breathe",527:"peel",530:"shed",535:"pearl",54:"lift",60:"steady"}
    for f in 600:
        cues(f)
        tick(1./60.)
        if snap.has(f):
            await RenderingServer.frame_post_draw
            var file: String = out.path_join(snap[f]+".png")
            check(display.get_texture().get_image().save_png(file)==OK,"Save "+file)
            moments[f]=[rig._name,rig._fold,rig.position.x]
    print(JSON.stringify(moments))

func prepare() -> void:
    lens=Vector2i(1280,720)
    origin=Vector2(381,604)
    ratio=1.83
    build_stage()
    var cloth := Sprite2D.new()
    cloth.texture=shadow.texture
    cloth.scale=Vector2(1.5,1.86)
    cloth.position=Vector2(943,600)
    display.add_child(cloth)
    props=Sprite2D.new()
    props.texture=load("res://Liubai/art/world/dummy.png")
    props.scale=Vector2.ONE*409./props.texture.get_width()
    props.centered=false
    props.offset=Vector2(-.5,-.985)*props.texture.get_size()
    props.position=Vector2(943,604)
    props.modulate=Color(.87,.90,.94)
    display.add_child(props)
    projection=Node2D.new()
    projection.scale=Vector2.ONE*ratio
    display.add_child(projection)
    slate=load("res://demo_stage.gd").new()
    slate.revision="回翼   0.3.6" if candidate else "原版   0.3.5"
    display.add_child(slate)

func rehearse() -> void:
    prepare()
    var movie := StreamPeerTCP.new()
    if current=="film":
        var port := int(OS.get_environment("LIUBAI_RECORD_PORT"))
        if port < 1024 or movie.connect_to_host("127.0.0.1",port)!=OK:
            errors.append("Missing local encoder")
            return
        var deadline := Time.get_ticks_msec()+5000
        while movie.get_status()==StreamPeerTCP.STATUS_CONNECTING and Time.get_ticks_msec()<deadline:
            OS.delay_msec(2)
            movie.poll()
        if movie.get_status()!=StreamPeerTCP.STATUS_CONNECTED:
            errors.append("No encoder")
            return
    var keys := [17,40,55,71,91,97,115,129,159,164,167,171,194,215,225,244,317,324,331,379,428,451,461,530,535,581]
    for f in 600:
        cues(f)
        tick(1./60.)
        var t := float(f-167)/60.
        if f==167:
            rig.cue_impact("B01",projection,Vector2(854,317),false,false)
            hit=projection.get_child(0)
            hit.set_process(false)
        if is_instance_valid(hit):
            if t>=hit.life:
                hit.free()
            else:
                hit.sample(t)
        props.rotation=.148*_pulse_trial(t,.0,.077,.22)-.052*_pulse_trial(t,.15,.243,.367)
        slate.animate(f,origin+ratio*Vector2(56,-171))
        if current=="film" or f in keys:
            await RenderingServer.frame_post_draw
            var shot := display.get_texture().get_image()
            if f in keys and current=="proof":
                check(shot.save_png(out.path_join("stage-%03d.png"%f))==OK,"Could not save frame")
                moments[f]=rig._name
            if current=="film":
                shot.convert(Image.FORMAT_RGB8)
                if movie.put_data(shot.get_data())!=OK:
                    errors.append("Dropped frame "+str(f))
                    return
    if current=="film":
        movie.disconnect_from_host()
        print("MOVIE_OK frames=600 time=10.00")

func _pulse_trial(t: float,a: float,b: float,c: float) -> float:
    return smoothstep(a,b,t)*(1.-smoothstep(b,c,t))

func exercise() -> void:
    check(candidate,"Missing ward")
    if not candidate:
        return
    find_sole()
    var w: Node = rig._ward
    var min_shield := 1.
    var strikes := 0
    var prior_strike := -1
    var high := 0
    for f in 600:
        cues(f)
        tick(1./60.)
        observe(rig._name,false)
        if f in [94,126,212,321,423]:
            strikes+=1
            check(w.impact==(3 if f==321 else (2 if f==212 else 1)),"Wrong parry")
        if f in [60,180,383,511,583]:
            check(w._wakes.is_empty(),"hit trail still present "+str(f))
        if f>=39 and f<=91:
            min_shield=minf(min_shield,rig._fold)
        if f==159:
            check(w.counter,"Guard failed to lead into attack")
        if f==167:
            check(absf(rig.position.x-136.)<.01 and rig._fold<.00001,"Wrong palm position")
        if f in [80,192,310,430]:
            check(rig._guard.visible and rig._fold>.83,"Wing missing while waiting")
            check(absf(expression().y)<.02,"Resting mouth")
        if f in [244,380,500,585]:
            check(not rig._guard.visible and not w.held,"Wing stuck "+str(f))
        if f==451 or f==530:
            check(w._card==("C17" if f==451 else "U26"),"Missing card cue")
        if f==446:
            prior_strike = w._frame
        if f==447:
            check(w._wakes.size()==1 and w._wakes[0].t>.39,"Previous block should finish independently")
        if f>=447 and f<=589:
            check(w._frame==prior_strike and w.impact==0,"Energy card caused hit animation")
            if f>=450:
                check(w._wakes.is_empty(),"Overlong residual spark")
        high=maxi(high,w._wakes.size())
    check(min_shield>.83,"Shield retracted while leaving guard")
    print("PATH_OK minimum_guard=",min_shield," hits=",strikes," concurrent=",high)
    if current != "stress": return
    var cuts := 0
    var max_jump := .0
    var clip_list := ["Attack","Tail","Combo","Cast","PowerUp","Guard","Hit","Idle"]
    for fps in [30,60,120,144]:
        var dt := 1./float(fps)
        for clip: String in clip_list:
            trigger("Idle")
            ward(true)
            run_for(.55,dt)
            var lens_before: Transform2D = rig._guard.transform
            var before := hold()
            var start := rig._fold as float
            if clip=="Hit": contact(3)
            elif clip=="Idle": ward(false)
            else: play_card("C17" if clip=="Cast" else ("B02" if clip=="Guard" else "B01"),clip)
            tick(.0)
            var jump := distance(before,hold())
            max_jump=maxf(max_jump,jump)
            check(jump<.01 and absf(rig._fold-start)<.0001 and
                (lens_before*Vector2(584,264)).distance_to(rig._guard.transform*Vector2(584,264))<.01 and
                (lens_before*Vector2(24,596)).distance_to(rig._guard.transform*Vector2(24,596))<.01,
                "Zero-time cut "+clip+" "+str(fps)+" delta "+str(jump))
            cuts+=1
            for j in fps:
                tick(dt)
                observe(rig._name,false)
            check(w._wakes.is_empty() and not w.counter,"Expired cues "+clip)
        trigger("Idle")
        ward(true)
        run_for(.48,dt)
        for i in 27:
            contact(1)
            tick(dt)
            observe(rig._name,true)
            high=maxi(high,w._wakes.size())
            check(w._wakes.size()<=4,"Unbounded deflect pool")
        var pinned: Vector2 = w._wakes[-1].p
        play_card("B01","Attack")
        run_for(.19,dt)
        check(not w._wakes.is_empty() and w._wakes[-1].p==pinned,"Wake followed attacker")
        check(rig.position.x>130.,"Follow-up lost reach")
        trigger("Dead")
        run_for(.67,dt)
        check(not w.held and w._wakes.is_empty() and w.impact==0 and not rig._guard.visible,"Death residue")
        trigger("Revive")
        run_for(.7,dt)
        check(not w.held and not rig._guard.visible,"Revive residue")
    print("CUTS_OK changes=",cuts," largest_delta=",max_jump," peak_wakes=",high," rates=30,60,120,144")
