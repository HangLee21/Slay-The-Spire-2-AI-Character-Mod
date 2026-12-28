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
    candidate = rig.has_method("cue_scenery")
    if current in ["check","stress"]:
        player.callback_mode_process = AnimationMixer.ANIMATION_CALLBACK_MODE_PROCESS_MANUAL
        rig.set_process(false)
        exercise()
    elif current in ["archive","album"]:
        await archive()
    elif current=="ledger":
        await ledger()
    else:
        await rehearse()
    if not errors.is_empty():
        printerr("PREVIEW_FAILURE ",errors.slice(0,8))
        quit(1)
        return
    print("TIDE_OK ",current," new=",candidate," frames=",stats.frames," samples=",moments.size())
    quit()

const MASKS := [1,2,4,8,16,32,64,128,256,512,1024,2048,4096,8192,16384,32768,65536,131072,262144,143872,198400,524287,116,65536,65536,34048,0,297091,66560,131584,65792,79886,474944]

const BOOK_ORDER := [10,8,20]
const VISIT:=240
func archive() -> void:
    check(candidate,"Album requires the trial")
    lens=Vector2i(784,684)
    ratio=1.645
    origin=Vector2(387,628)
    build_stage()
    var movie:=StreamPeerTCP.new()
    var film:=current=="archive"
    if film and not _connect_encoder(movie):return
    var count:=0
    var keys:=OS.get_environment("LIUBAI_PROOF_FRAMES")
    for index in BOOK_ORDER:
        if not film and not keys.is_empty() and not str(index) in keys.split(",",false):continue
        var drawer:=rig.get_node("InkLandscape")
        drawer.clear_landscape()
        body.scale=Vector2.ONE*(1.315 if index==20 else 1.55)
        body.position=Vector2(316.,555.) if index==20 else Vector2(384.,604.)
        trigger("Idle")
        rig._clock=.011
        for f in VISIT:
            if f==6:rig.cue_scenery(MASKS[index])
            if f in [89,157]:
                # A knot cue sampled without a body strike makes the two
                # directions easy to compare in the close-up view.
                if f==89:rig.cue_card("B01",1,1,false)
                else:rig.cue_card("B02",1,2,false)
            if f==218:rig.cue_scenery(0)
            tick(1./60.)
            var save:bool=f==79 or (f in [106,174])
            if not film and not save:continue

            await RenderingServer.frame_post_draw
            var shot:=display.get_texture().get_image()
            if save:
                var tag:int=index+(100 if f==106 else (200 if f==174 else 0))
                check(shot.save_png(out.path_join("stage-%03d.png"%tag))==OK,"Missing album still")
                moments[tag]=count
            if film:
                shot.convert(Image.FORMAT_RGB8)
                if movie.put_data(shot.get_data())!=OK:
                    errors.append("Dropped album image "+str(count))
                    return
            count+=1
        check(not drawer.moving and drawer.mask==0,"Page leaked to next scene")
    if film:
        movie.disconnect_from_host()
        print("ARCHIVE_OK frames=",count," clips=",BOOK_ORDER.size())

func ledger() -> void:
    check(candidate, "Scenery contact sheet requires the trial pack")
    lens=Vector2i(1280,720)
    ratio=1.688
    origin=Vector2(628,649)
    build_stage()
    var keys:=OS.get_environment("LIUBAI_PROOF_FRAMES")
    for n in MASKS.size():
        if not keys.is_empty() and not str(n) in keys.split(",",false):continue
        var env:=rig.get_node("InkLandscape")
        env.clear_landscape()
        rig._clock=.15
        trigger("Idle")
        rig.cue_scenery(MASKS[n])
        for j in 40:tick(1./30.)
        if n in [23,24]:
            rig.cue_card("B01" if n==23 else "B02",1,1 if n==23 else 2,false)
            for j in 17:tick(1./60.)
        await RenderingServer.frame_post_draw
        var sample:=display.get_texture().get_image()
        check(sample.save_png(out.path_join("stage-%03d.png"%n))==OK,"Album frame")
        moments[n]=MASKS[n]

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
    slate.revision="照影   0.3.9" if candidate else "月落   0.3.8"
    display.add_child(slate)
    if current in ["wide","classic"]:
        slate.hide()
        props.position+=origin-Vector2(250,526)
        cloth.position+=origin-Vector2(250,526)

const PROOF := [5,19,27,31,36,40,46,49,53,56,59,66,74,83,96,114,131,153,155,163,176,185,191,197,205,214,221,230,239,249,264,283,310,330,351,373,386,407,425,443,461,480,497,516,529,541,552,566,585,602,617,632,648,666,681,699,714,726,738,755,780,804,824,847,879,904,933,946,963,989,1037,1071,1096,1112,1130,1153,1167,1188,1206,1223,1241,1259,1280,1303,1319,1335,1345,1361,1384,1405,1430,1450,1478,1499]
const GUIDE := [56,185,230,373,480,541,617,726,847,989,1130,1241,1345,1430,1499]
const FILM_FRAMES:=1500
const HITS := [27,38,49,155,166,177,188,199,210,221,537,1315,1326,1337]

func _film_cues(f:int) -> String:
    var code:=""
    match f:
        16,144,1304:
            code="R02"
            play_card(code,"Attack")
        310:play_card("R26","PowerUp")
        526:
            code="B01"
            play_card(code,"Attack",1,1)
        601:play_card("B02","Guard",1,2)
        694:play_card("R20","PowerUp")
        900:play_card("R18","PowerUp")
        1068:play_card("A02","PowerUp")
        1164:play_card("R19","PowerUp")
    # These switches stand in for the actual C# snapshot in a live combat.
    # We deliberately use the same delayed visual commands for both packs.
    if candidate:
        match f:
            331:rig.cue_scenery(65536)
            715:rig.cue_scenery(66560)
            921:rig.cue_scenery(66816)
            1089:rig.cue_scenery(197888)
            1185:rig.cue_scenery(198400)
            1460:rig.cue_scenery(0)
    return code

func _connect_encoder(movie:StreamPeerTCP) -> bool:
    var port:=int(OS.get_environment("LIUBAI_RECORD_PORT"))
    if port<1024 or movie.connect_to_host("127.0.0.1",port)!=OK:
        errors.append("Missing local encoder")
        return false
    var deadline:=Time.get_ticks_msec()+5000
    while movie.get_status()==StreamPeerTCP.STATUS_CONNECTING and Time.get_ticks_msec()<deadline:
        OS.delay_msec(2)
        movie.poll()
    if movie.get_status()!=StreamPeerTCP.STATUS_CONNECTED:
        errors.append("No encoder")
        return false
    return true

func rehearse() -> void:
    prepare()
    var movie:=StreamPeerTCP.new()
    if current=="film" and not _connect_encoder(movie):return
    var keys:=PROOF.duplicate()
    if current=="sample":keys=GUIDE.duplicate()
    if current in ["draft","crowd","wide","classic","full","rapid","naked"]:
        keys.clear()
        for moment in OS.get_environment("LIUBAI_PROOF_FRAMES").split(",",false):
            keys.append(int(moment))
    var last:=-999
    var casting:=""
    if current=="protected":
        check(candidate,"Requires a trial scene")
        rig.get_node("RiverStage").hide()
        rig.get_node("InkLandscape").hide()
        keys=GUIDE.duplicate()
    if current in ["naked","crowd"]:slate.hide()
    var limit:=FILM_FRAMES
    if current!="film" and not keys.is_empty():limit=mini(FILM_FRAMES,keys.max()+1)
    for f in limit:
        var impacted:=f in HITS
        if current=="crowd":
            if f==336:
                casting="R03"
                play_card(casting,"Attack")
            if f==480:
                casting="R04"
                play_card(casting,"Tail")
            impacted=f in [347,359,371,492,505,518]
        else:
            var key:=_film_cues(f)
            if not key.is_empty():casting=key
        tick(1./60.)
        for mark in projection.get_children():
            if mark.age+1./60.>=mark.life:mark.free()
            else:mark.sample(mark.age+1./60.)
        if impacted:
            last=f
            if current=="crowd" and casting in ["R03","R04"]:
                for i in [1,2,0]:
                    rig.cue_impact(casting,projection,CROWD[i],false,false)
                    projection.get_child(-1).set_process(false)
            else:
                var here:=origin+Vector2(698.,-200.)
                rig.cue_impact(casting,projection,here,false,false)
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
        print("MOVIE_OK frames=1500 time=25.00")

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
        check(layer.strokes==(3 if card=="R02" else 1) and layer.landings.size()==3,"Area hit duplicated")
        for i in 39:
            tick(.042)
            for p:Vector2 in PROBES:_strike(card,p)
            if i%5==0:_snap_geometry(card)
            check(layer.landings.size()<=(7 if card=="R02" else 6) and layer.strokes<=7,"Storage cap")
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

var trials:=0
var worst_ribbon:=0.
var worst_bind:=0.
var room_error:=0.
var expected_nose:=Vector2.ZERO
var repeat_error:=0.

func _inspect_mask(signs:Node2D,expect_active:bool) -> void:
    signs.compose()
    check(signs._uv_ok,"Invalid scenery UVs")
    var a:PackedVector2Array=signs._xy
    var ib:PackedInt32Array=signs._tris
    var colors:PackedColorArray=signs._ink
    check((a.size()>0)==expect_active,"Missing or lingering scenery "+str(signs.mask))
    check(a.size()==colors.size() and ib.size()%3==0,"Wrong scene topology")
    check(a.size()<18000 and ib.size()<82000 and signs._panels<53,"Oversize field")
    if not a.is_empty() and trials%7==0:
        for p in a:
            if not p.is_finite() or absf(p.x)>450. or absf(p.y)>490.:
                errors.append("Nonfinite or unbounded scenery "+str(p));break
        for i in ib:
            if i<0 or i>=a.size():
                errors.append("Scenery index out of bounds");break
        for color in colors:
            if not is_finite(color.r+color.g+color.b+color.a):
                errors.append("Invalid colour in scenery");break
    if (signs.mask&65536)!=0:
        worst_ribbon=maxf(worst_ribbon,signs.nape.distance_to(signs.first_bone))
    worst_bind=maxf(worst_bind,signs._page_gap)
    trials+=1

func _test_sun() -> void:
    var total:=0
    for count in range(1,8):
        for gap in [0.,.033,.148,.21]:
            _restart()
            play_card("R02","Attack")
            tick(.183)
            for j in count:
                _strike("R02",PROBES[0],true)
                _strike("R02",PROBES[1]+Vector2(j*4.,-j*3.))
                total+=1
                check(layer.strokes==j+1 and layer.arrivals.size()==j+1 and layer.origins.size()==j+1,"Lost solar cut")
                if j>0:check(layer.arrivals[j]-layer.arrivals[j-1]>=.06497,"Compressed reflection")
                if gap>0.:tick(gap)
            if count==7:
                _strike("R02",PROBES[2])
                check(layer.strokes==7 and layer.arrivals.size()==7,"Overflow in cut")
            for f in 24:
                tick(.022)
                if not layer.running:break
                _snap_geometry("R02")
                check(layer._streaks<=7,"Too many simultaneous ribbons")
                check(count>=3 or layer.split_age<0.,"Sun split without a third hit")
            run_for(.90,1./60.)
            check(not layer.running and layer.arrivals.is_empty() and layer.origins.is_empty(),"Solar residue")
    _restart()
    play_card("R02","Attack")
    tick(.187)
    for j in 7:_strike("R02",PROBES[1])
    tick(.264)
    _snap_geometry("R02")
    var frozen:PackedVector2Array=layer._xy.duplicate()
    player.speed_scale=.0
    run_for(.52,1./60.)
    layer.compose()
    check(layer._xy==frozen,"Paused cut moved")
    player.speed_scale=1.
    play_card("B02","Guard")
    run_for(.17,1./60.)
    check(not layer.running,"Guard did not end rainbow")
    _restart()
    print("SOLAR_OK receipts=",total," groups=28 limits=7 freeze=true")

func _test_landscape() -> void:
    var scene:=rig.get_node("InkLandscape") as Node2D
    check(scene!=null,"Missing landscape")
    _restart()
    var nodes:=rig.get_child_count()
    for i in 19:
        scene.clear_landscape()
        _inspect_mask(scene,false)
        rig.cue_scenery(1<<i)
        run_for(.96,1./60.)
        _inspect_mask(scene,true)
        var born:float=scene._age[i]
        rig.cue_scenery(1<<i)
        rig.cue_scenery(-1)
        check(scene._age[i]==born and scene.mask==(1<<i),"Refreshed identical setting")
        rig.cue_scenery(0)
        run_for(.306,1./60.)
        _inspect_mask(scene,false)
        check(not scene.moving,"Processing invisible mask")
    for key:String in ["R26","R20"]:
        _restart()
        play_card(key,"PowerUp")
        run_for(.2,1./60.)
        var flag:=65536 if key=="R26" else 1024
        rig.cue_scenery(flag)
        run_for(.61,1./60.)
        _inspect_mask(scene,false)
        play_card("B01","Attack")
        run_for(.731,1./60.)
        _inspect_mask(scene,true)
        check(scene.mask==flag and not layer.running,"Interrupted gain lost")
        scene.clear_landscape()
    var budget:={}
    for rate:float in [30.,60.,120.,144.]:
        var dt:=1./rate
        _restart()
        scene.clear_landscape()
        rig.cue_scenery(198400)
        for j in int(rate):
            tick(dt)
            if j%7==1 and j*dt>=.043:_inspect_mask(scene,true)
        _inspect_mask(scene,true)
        if expected_nose==Vector2.ZERO:expected_nose=scene.muzzle
        repeat_error=maxf(repeat_error,scene.muzzle.distance_to(expected_nose))
        var root_point:Vector2=scene.get_global_transform().origin
        play_card("B01","Attack",1,1)
        for j in int(rate*.59):
            tick(dt)
            if j%6==0:_inspect_mask(scene,true)
            room_error=maxf(room_error,root_point.distance_to(scene.get_global_transform().origin))
        check(scene._reply==1 and scene._thread_tip.x>40.,"Missing outward answer")
        play_card("B02","Guard",1,2)
        run_for(.58,dt)
        _inspect_mask(scene,true)
        check(scene._reply==2 and scene._thread_tip.distance_to(scene.muzzle)<1.,"Missing return answer")
        rig.cue_scenery(0)
        run_for(.43,dt)
        _inspect_mask(scene,false)
    # A new owner may face the other way or be placed in a zoomed viewport.
    # Moving the camera must not move the door relative to that owner's feet.
    rig.cue_scenery(198400)
    run_for(.93,1./60.)
    for screen in [Vector2i(1024,768),Vector2i(1280,720),Vector2i(1920,1080),Vector2i(2560,1440),Vector2i(3440,1440),Vector2i(3840,2160)]:
        display.size=screen
        for side in [-1.,1.]:
            for factor in [.68,1.,1.36]:
                display.canvas_transform=Transform2D(0.,Vector2(factor,factor),.0,Vector2(5.,8.))
                body.scale=Vector2(side*1.14,1.14)
                body.position=display.canvas_transform.affine_inverse()*(Vector2(screen)*Vector2(.5-side*.266,.712))
                play_card("B01","Attack",1,1)
                tick(.183)
                _inspect_mask(scene,true)
                var root_point:Vector2=body.get_global_transform_with_canvas().origin
                room_error=maxf(room_error,root_point.distance_to(scene.get_global_transform_with_canvas().origin))
                tick(.141)
                _inspect_mask(scene,true)
                check(scene.get_global_transform_with_canvas().x.x*side>0.,"Mirror inverted")
                room_error=maxf(room_error,root_point.distance_to(scene.get_global_transform_with_canvas().origin))
    display.size=Vector2i(1280,720)
    display.canvas_transform=Transform2D.IDENTITY
    body.position=Vector2(250,526)
    body.scale=Vector2.ONE
    check(room_error<.002 and worst_bind<.001 and worst_ribbon<.001 and repeat_error<.02,"Motion detached")
    for value in [65536,198400,524287]:
        _restart()
        scene.clear_landscape()
        rig.cue_scenery(value)
        run_for(.75,1./60.)
        var cpu:=PackedInt32Array()
        var largest:=0
        var panels:=0
        for n in 130:
            if n==21:rig.cue_card("B01",1,1,false)
            if n==73:rig.cue_card("B02",1,2,false)
            tick(1./60.)
            var a:=Time.get_ticks_usec()
            scene.compose()
            cpu.append(Time.get_ticks_usec()-a)
            largest=maxi(largest,scene._xy.size())
            panels=maxi(panels,scene._panels)
            if n%6==0:_inspect_mask(scene,true)
        cpu.sort()
        budget[str(value)]={"samples":cpu.size(),"vertices":largest,"draws":panels,"p50_us":cpu[65],"p95_us":cpu[123]}
    var before:PackedVector2Array=scene._xy.duplicate()
    var saved:float=scene._time
    player.speed_scale=0.
    run_for(.47,1./60.)
    _inspect_mask(scene,true)
    check(scene._time==saved and scene._xy==before,"Pause moved a persistent object")
    player.speed_scale=1.
    for clip in ["Win","Dead","Revive"]:
        trigger(clip)
        tick(.019)
        _inspect_mask(scene,false)
        trigger("Idle")
        tick(.067)
        _inspect_mask(scene,true)
    rig.cue_scenery(0)
    run_for(.276,1./60.)
    check(rig.get_child_count()==nodes and scene.get_child_count()==0 and not scene.moving,"Scene nodes left attached")
    check(trials>260,"Missing scenery trials")
    print("SCENERY_CHECK ",JSON.stringify({"samples":trials,"powers":19,"neck_gap_px":worst_ribbon,
        "binding_px":worst_bind,"cadence_px":repeat_error,"ground_error_px":room_error,"budget":budget}))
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
    _test_sun()
    _test_landscape()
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



