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
var projection_bodies:Array[Sprite2D]=[]
const CROWD:=[Vector2(640.,381.),Vector2(873.,350.),Vector2(1091.,381.)]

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
            if f.ends_with(".gd") or f.ends_with(".gdshader"):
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
    candidate = rig.has_node("RiverStage") and rig.get_node("RiverStage").has_method("_daybreak")
    if current in ["check","stress"]:
        player.callback_mode_process = AnimationMixer.ANIMATION_CALLBACK_MODE_PROCESS_MANUAL
        rig.set_process(false)
        exercise()
    else:
        await rehearse()
    if not errors.is_empty():
        printerr("PREVIEW_FAILURE ",errors.slice(0,8))
        quit(1)
        return
    print("TIDE_OK ",current," new=",candidate," frames=",stats.frames," samples=",moments.size())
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
    dressing.z_index=0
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

func prepare() -> void:
    lens=Vector2i(1280,720)
    origin=Vector2(250,526)
    if current=="wide":
        lens=Vector2i(1720,720)
        origin=Vector2(470,526)
    if current=="classic":
        lens=Vector2i(1280,960)
        origin=Vector2(250,690)
    ratio=1.23
    build_stage()
    var cloth := Sprite2D.new()
    cloth.texture=shadow.texture
    cloth.scale=Vector2(1.5,1.86)
    cloth.position=Vector2(984,522)
    display.add_child(cloth)
    props=Sprite2D.new()
    props.texture=load("res://Liubai/art/world/dummy.png")
    props.scale=Vector2.ONE*308./props.texture.get_width()
    props.centered=false
    props.offset=Vector2(-.5,-.985)*props.texture.get_size()
    props.position=Vector2(984,526)
    props.modulate=Color(.87,.90,.94)
    display.add_child(props)
    if current=="crowd":
        props.hide()
        cloth.hide()
        for i in CROWD.size():
            var dummy:=props.duplicate() as Sprite2D
            var shadow_copy:=cloth.duplicate() as Sprite2D
            var scale_f:=.69 if i!=1 else .851
            dummy.position=Vector2(CROWD[i].x+23.,526.)
            dummy.scale*=scale_f
            shadow_copy.position=dummy.position-Vector2(0.,5.)
            shadow_copy.scale*=scale_f
            display.add_child(shadow_copy)
            shadow_copy.show()
            display.add_child(dummy)
            dummy.show()
            projection_bodies.append(dummy)
    projection=Node2D.new()
    projection.scale=Vector2.ONE*ratio
    display.add_child(projection)
    slate=load("res://demo_stage.gd").new()
    slate.revision="月落   0.3.8" if candidate else "潮生   0.3.7"
    display.add_child(slate)
    if current in ["wide","classic"]:
        slate.hide()
        props.position+=origin-Vector2(250,526)
        cloth.position+=origin-Vector2(250,526)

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
    var keys := [6,29,37,44,52,61,65,67,73,79,92,103,118,191,197,205,218,220,226,231,249,260,342,347,358,362,369,378,397,418,489,492,499,505,513,521,536,558,631,640,646,653,665,666,676,681,693,707,735,775]
    if current=="sample":keys=[37,51,65,78,93,197,211,226,347,362,384,492,503,515,534,646,658,674,687]
    if current in ["draft","crowd","wide","classic"]:
        keys.clear()
        for moment in OS.get_environment("LIUBAI_PROOF_FRAMES").split(",",false):
            keys.append(int(moment))
    var last:=-999
    var casting:=""
    if current=="protected":
        check(candidate,"Requires a trial scene")
        rig.get_node("RiverStage").hide()
        keys=[65,220,378,513,666]
    for f in 780:
        match f:
            18:
                casting="R26"
                play_card(casting,"PowerUp")
            186:
                casting="R02"
                play_card(casting,"Attack")
            336:
                casting="R03"
                play_card(casting,"Attack")
            480:
                casting="R04"
                play_card(casting,"Tail")
            635:
                casting="R20"
                play_card(casting,"PowerUp")
        tick(1./60.)
        for mark in projection.get_children():
            if mark.age+1./60.>=mark.life:mark.free()
            else:mark.sample(mark.age+1./60.)
        if f in [197,208,219,347,359,371,492,505,518]:
            last=f
            if current=="crowd" and casting in ["R03","R04"]:
                for i in [1,2,0]:
                    rig.cue_impact(casting,projection,CROWD[i],false,false)
                    projection.get_child(-1).set_process(false)
            else:
                rig.cue_impact(casting,projection,origin+Vector2(698,-200),false,false)
                projection.get_child(-1).set_process(false)
        var t:=(f-last)/60.
        props.rotation=.128*_pulse_trial(t,.0,.077,.22)-.046*_pulse_trial(t,.15,.243,.367)
        if current=="crowd":
            for which in projection_bodies.size():
                projection_bodies[which].rotation=.74*props.rotation
        slate.animate(f)
        if current=="film" or f in keys:
            await RenderingServer.frame_post_draw
            var shot := display.get_texture().get_image()
            if f in keys and current!="film":
                check(shot.save_png(out.path_join("stage-%03d.png"%f))==OK,"Could not save frame")
                moments[f]=rig._name
            if current=="film":
                shot.convert(Image.FORMAT_RGB8)
                if movie.put_data(shot.get_data())!=OK:
                    errors.append("Dropped frame "+str(f))
                    return
    if current=="film":
        movie.disconnect_from_host()
        print("MOVIE_OK frames=780 time=13.00")

func _pulse_trial(t: float,a: float,b: float,c: float) -> float:
    return smoothstep(a,b,t)*(1.-smoothstep(b,c,t))


const ACTIONS := {"R26":"PowerUp","R20":"PowerUp","R02":"Attack","R03":"Attack","R04":"Tail"}
const PROBES := [Vector2(733,341),Vector2(983,226),Vector2(1069,387)]
var groups:=0
var cuts:=0
var vertex_peak:=0
var tri_peak:=0
var largest_jump:=0.
var sections:=0
var times:=PackedInt32Array()
var maxima:={}
var layer:Node

func _snap_geometry(key:String) -> void:
    var at_us:=Time.get_ticks_usec()
    layer.compose()
    var cost:=Time.get_ticks_usec()-at_us
    check(layer._uv_ok, "Invalid material coordinates "+key)
    _observed_panels=maxi(layer._panels,_observed_panels)
    check(layer._panels<90,"Unbounded count of painted surfaces")
    var xy:PackedVector2Array=layer._xy
    var ix:PackedInt32Array=layer._tris
    var pigment:PackedColorArray=layer._ink
    if ix.size()>0:
        sections+=1
        times.append(cost)
        maxima[key]=maxi(maxima.get(key,0),xy.size())
        vertex_peak=maxi(vertex_peak,xy.size())
        tri_peak=maxi(tri_peak,ix.size()/3)
        check(xy.size()==pigment.size() and ix.size()%3==0,"Topology "+key)
        check(xy.size()<24000 and ix.size()<118000,"Unbounded "+key)
        if sections%11==1:
            for v in xy:
                if not v.is_finite():
                    errors.append("Nonfinite paint "+key)
                    break
            for i in ix:
                if i<0 or i>=xy.size():
                    errors.append("Bad face index "+key)
                    break
            for c in pigment:
                if not is_finite(c.r+c.g+c.b+c.a):
                    errors.append("Nonfinite pigment "+key)
                    break

func _clear_marks() -> void:
    for child in projection.get_children():child.free()

func _restart() -> void:
    _clear_marks()
    layer.reset_stage()
    trigger("Idle")
    run_for(.159,1./60.)

func _strike(key:String,pos:Vector2,stop:=false) -> void:
    rig.cue_impact(key,projection,pos,stop,false)
    projection.get_child(-1).set_process(false)

func _test_cues() -> void:
    for card:String in ["R02","R03","R04"]:
        _restart()
        play_card(card,ACTIONS[card])
        tick(.191)
        _snap_geometry(card)
        check(layer._xy.is_empty(),"Hit before confirmation "+card)
        _strike(card,PROBES[0],true)
        _strike("B01",PROBES[1])
        _snap_geometry(card)
        check(layer._xy.is_empty() and layer.first<0. and layer.strokes==0,"Shield or foreign hit "+card)
        check(projection.get_child_count()==2,"Ordinary impact lost")
        rig.cue_impact(card,projection,Vector2(NAN,1),false,false)
        projection.scale=Vector2.ZERO
        rig.cue_impact(card,projection,Vector2(20,11),false,false)
        projection.scale=Vector2.ONE
        check(projection.get_child_count()==2 and layer.first<0.,"Malformed projection")
        for p:Vector2 in PROBES:_strike(card,p)
        _snap_geometry(card)
        check(layer.strokes==1 and layer.landings.size()==3,"Area hit duplicated")
        for i in 39:
            tick(.042)
            for p:Vector2 in PROBES:_strike(card,p)
            if i%5==0:_snap_geometry(card)
            check(layer.landings.size()<=6 and layer.strokes<=7,"Storage cap")
            _clear_marks()
        tick(.47)
        _snap_geometry(card)
        check(not layer.running and layer._xy.is_empty(),"Exceeded maximum duration")
        _strike(card,PROBES[2])
        check(not layer.running,"Late impact re-opened scene")
        groups+=1
    _restart()
    play_card("R03","Attack")
    run_for(2.,1./60.)
    _snap_geometry("R03")
    check(layer._tris.is_empty() and not layer.running and projection.get_child_count()==0,"Zero X")
    for card:String in ["B01","B02","U26","C17","R01","R08","R24","A02"]:
        _restart()
        play_card(card,"Cast")
        _strike(card,PROBES[2])
        tick(.19)
        check(not layer.running and layer.landings.is_empty(),"Unrelated card "+card)
    _restart()
    play_card("R26","PowerUp")
    player.speed_scale=.0
    run_for(.67,1./60.)
    check(absf(layer.elapsed)<.0001,"Advanced during pause")
    player.speed_scale=1.
    tick(.125)
    check(absf(layer.elapsed-.125)<.001,"Resume clock")
    player.speed_scale=2.
    tick(.085)
    check(absf(layer.elapsed-.295)<.001,"Double-speed clock")
    player.speed_scale=1.
    for clip:String in ["Dead","Revive","Win"]:
        _restart()
        play_card("R26","PowerUp")
        run_for(.45,1./60.)
        trigger(clip)
        tick(.012)
        _snap_geometry("R26")
        check(layer._xy.is_empty() and not layer.running,"Stopped clip "+clip)
    _restart()
    play_card("R04","Tail")
    tick(.215)
    _strike("R04",PROBES[0])
    tick(.12)
    rig.cue_card("B01",0,0,false)
    var old:int=layer.landings.size()
    _strike("R04",PROBES[1])
    check(old==layer.landings.size(),"Late contact followed the next play")
    run_for(.153,1./60.)
    check(not layer.running,"Interrupted attack outlived exit")
    _clear_marks()

func _test_views() -> void:
    var views:=0
    var worst:=0.
    for screen:Vector2i in [Vector2i(1024,768),Vector2i(1280,720),Vector2i(1920,1080),Vector2i(2560,1440),Vector2i(3440,1440),Vector2i(3840,2160)]:
        display.size=screen
        for side:float in [-1.,1.]:
            for lens_scale:float in [.76,1.,1.28]:
                _restart()
                display.canvas_transform=Transform2D(.0,Vector2(lens_scale,lens_scale),0.,Vector2(46,23))
                body.scale=Vector2(1.15*side,1.15)
                body.position=display.canvas_transform.affine_inverse()*(Vector2(screen)*Vector2(.5-side*.294,.717))
                play_card("R03","Attack")
                tick(.19)
                var point:=display.canvas_transform.affine_inverse()*(Vector2(screen)*Vector2(.5+side*.31,.51))
                _strike("R03",point)
                tick(.093)
                var dst:Vector3=layer._targets[0]
                var sh:Transform2D=layer.get_global_transform_with_canvas()
                var error:float=(sh*Vector2(dst.x,dst.y)).distance_to(display.canvas_transform*point)
                worst=maxf(error,worst)
                check(error<.02 and dst.x>layer._caster.x,"Mirror/viewport mismatch "+str(screen))
                var pivot:Vector2=sh*Vector2(layer._axis,459)
                tick(.094)
                var shifted:Vector2=layer.get_global_transform_with_canvas()*Vector2(layer._axis,459)
                check(pivot.distance_to(shifted)<.01,"Puppet dragged stage")
                check(shifted.y<.75*screen.y and shifted.y>.4*screen.y,"Stage outside safe area")
                views+=1
    print("VIEW_OK views=",views," projection_error_px=",worst)
    display.size=Vector2i(1280,720)
    display.canvas_transform=Transform2D.IDENTITY
    body.position=Vector2(250,526)
    body.scale=Vector2.ONE
    _restart()

var _observed_panels:=0
var _checkpoints:Dictionary={}
var _motion_gap:=0.
var _socket_error:=0.
var _keel_rate:=0.
var _head_rate:=0.
var _pose_checks:=0
var _last_pair:=PackedVector2Array()
var _alignment_checks:=0
var _worst_tip:=0.

func _inspect_dragon(rate:float,frame_num:int) -> void:
    var now:float=layer.elapsed
    if now<.324 or now>1.835:return
    var snout:Vector2=layer._nose
    var keel:Vector2=layer._skiff_spot
    var gap:float=layer._joint.distance_to(layer._joint_end)
    _socket_error=maxf(_socket_error,gap)
    check(gap<.003,"Neck separated "+str(now))
    _pose_checks+=1
    if _last_pair.size()==2:
        var velocity:float=keel.distance_to(_last_pair[0])*rate
        _keel_rate=maxf(_keel_rate,velocity)
        _head_rate=maxf(_head_rate,snout.distance_to(_last_pair[1])*rate)
        check(velocity<1441.,"Boat jumped "+str(now)+" at "+str(rate)+" hz "+str(velocity))
    _last_pair=PackedVector2Array([keel,snout])
    var tick_id:=frame_num*3
    if tick_id%int(rate)==0 and now>.52:
        var part:=int(tick_id/rate)
        if not _checkpoints.has(part):_checkpoints[part]=_last_pair
        for i in 2:
            var datum:Vector2=_checkpoints[part][i]
            _motion_gap=maxf(_motion_gap,datum.distance_to(_last_pair[i]))
        check(_motion_gap<.022,"Motion varies by frame rate")
        if part==3:
            check(absf(snout.x-keel.x-65.)<3. and absf(snout.y-keel.y+47.)<12.,"Missed the bow")

func _test_water() -> void:
    var far:=CROWD[2]
    var target:=far+Vector2(-12.,clampf(479.-far.y,34.,161.))
    for order:Array in [[2,1,0],[0,1,2],[1,2,0]]:
        for code in ["R03","R04"]:
            _restart()
            play_card(code,ACTIONS[code])
            tick(.183)
            for step in 3:
                for ix in order:_strike(code,CROWD[ix])
                _strike(code,Vector2(1250.,419.),true)
                tick(.061)
                _snap_geometry(code)
                check(layer.strokes==step+1 and layer.landings.size()<=6,"A recipient created an extra wave")
                if code=="R04":
                    check(layer._coast_end.distance_to(far)<.01,"Shortened wave on target reorder")
                    _alignment_checks+=1
                tick(.129)
            _clear_marks()
    _restart()
    play_card("R03","Attack")
    tick(.201)
    _strike("R03",far)
    tick(.227)
    _snap_geometry("R03")
    _worst_tip=layer._water_tip.distance_to(target)
    check(_worst_tip<.01,"Pour drifted off target")
    var snapshot:PackedVector2Array=layer._xy.duplicate()
    var before_hand:Vector2=layer._hand
    var before_t:float=layer.elapsed
    var before_clip:String=rig._name
    var before_play:bool=player.is_playing()
    var before_tip:Vector2=layer._water_tip
    player.speed_scale=0.
    tick(.163)
    _snap_geometry("R03")
    var hits:=0
    var large:=0.
    var drift:float=before_hand.distance_to(layer._hand)
    for i in mini(snapshot.size(),layer._xy.size()):
        if snapshot[i]!=layer._xy[i]:
            hits+=1
            large=maxf(large,snapshot[i].distance_to(layer._xy[i]))
    print("PAUSE ",before_clip," ",before_play," ",rig._name," ",player.is_playing()," clock=",before_t,"/",layer.elapsed,
        " hand=",drift," points=",hits,"/",snapshot.size()," vs ",layer._xy.size()," max=",large," tip=",before_tip.distance_to(layer._water_tip))
    check(layer._xy==snapshot and drift==0. and before_t==layer.elapsed,"Paused spray changed")
    player.speed_scale=1.
    for effect_code in ["R26","R20","R04","R02"]:
        _restart()
        play_card(effect_code,ACTIONS[effect_code])
        tick(.186)
        if effect_code in ["R04","R02"]:_strike(effect_code,far)
        tick(.145)
        _snap_geometry(effect_code)
        var before_pause:PackedVector2Array=layer._xy.duplicate()
        var color_before:PackedColorArray=layer._ink.duplicate()
        var before_s:float=layer.elapsed
        player.speed_scale=0.
        tick(.411)
        _snap_geometry(effect_code)
        check(before_pause.size()>80 and before_pause==layer._xy and color_before==layer._ink and before_s==layer.elapsed,"Pause drift "+effect_code)
        player.speed_scale=1.
    player.speed_scale=1.
    _restart()
    # The hinge is fixed while the handle and the inner corner move in perspective.
    for side:float in [-1.,1.]:
        var foot:Vector2=layer._joinery(side,0.,0.,1.,0.)
        var finish:=.0
        for i in 31:
            var angle:=i*1.65/30.
            var dist_to_pivot:float=layer._joinery(side,angle,0.,1.,0.).distance_to(foot)
            var radius:=absf(layer._joinery(side,angle,1.,.63,0.).x-640.)
            check(dist_to_pivot<.001 and radius+.001>=finish,"Door hinge lost perspective")
            finish=radius
    _restart()

func exercise() -> void:
    if not check(candidate,"Missing RiverStage"):return
    find_sole()
    layer=rig.get_node("RiverStage")
    display=SubViewport.new()
    display.size=Vector2i(1280,720)
    root.add_child(display)
    body.reparent(display,false)
    body.position=Vector2(250,526)
    projection=Node2D.new()
    display.add_child(projection)
    _test_cues()
    _test_views()
    _test_water()
    for rate:float in [30.,60.,120.,144.]:
        var dt:=1./rate
        for key:String in ACTIONS:
            _restart()
            play_card(key,ACTIONS[key])
            _last_pair.clear()
            var hits:=0
            var top:=0
            for f in ceili(2.18*rate):
                tick(dt)
                observe(rig._name,false)
                if key in ["R02","R03","R04"] and hits<3 and (f+1)*dt>=.21+.18*hits:
                    hits+=1
                    _strike(key,PROBES[1])
                if layer.running and (current=="stress" or f%4==0):
                    _snap_geometry(key)
                    if current=="stress" and key=="R26":_inspect_dragon(rate,f+1)
                    top=maxi(top,layer._xy.size())
            layer.compose()
            check(top>550 and layer._xy.is_empty() and not layer.running,"Missing stage or stuck "+key+" at "+str(rate))
            check(hands_at_rest(),"Fingers still raised "+key)
            groups+=1
            for stop:String in ["Hit","Guard","Attack","Tail","PowerUp","Dead"]:
                _restart()
                play_card(key,ACTIONS[key])
                run_for(.20,dt)
                if key in ["R02","R03","R04"]:_strike(key,PROBES[0])
                run_for(.414,dt)
                var before:=landmarks()
                if stop in ["Hit","Dead"]:trigger(stop)
                else:play_card("B02" if stop=="Guard" else ("R20" if stop=="PowerUp" else "B01"),stop)
                tick(.0)
                var jump:=distance(before,landmarks())
                largest_jump=maxf(largest_jump,jump)
                check(jump<.01,"Pose discontinuity "+key+" "+stop+" "+str(jump))
                cuts+=1
                run_for(2.15,dt)
                check(not layer.running,"Cut tail "+stop)
    if current=="stress":
        check(_pose_checks>490 and _alignment_checks==9 and _checkpoints.size()==4,"Incomplete pose sampling")
        print("SURF_CHECK ",JSON.stringify({"head_checks":_pose_checks,"neck_gap_px":_socket_error,
            "cadence_drift_px":_motion_gap,"tip_error_px":_worst_tip,"freeze_cases":5,
            "boat_speed_max":_keel_rate,"snout_speed_max":_head_rate,"area_order":_alignment_checks,
            "panels_max":_observed_panels,"door_samples":62}))
    times.sort()
    if times.size()>0:
        print("TIDE_STRESS ",JSON.stringify({"groups":groups,"cuts":cuts,"jump":largest_jump,
           "samples":sections,"peak_vertices":vertex_peak,"peak_triangles":tri_peak,
           "build_p50_us":times[times.size()/2],"build_p95_us":times[int(times.size()*.95)],
           "per_card":maxima,"elbow_gap_px":stats.elbow_gap_px,"knee_gap_px":stats.knee_gap_px}))
    _clear_marks()
