extends SceneTree
## Input goes through the packaged controller in an overscanned control.
## No store, Steam client or save file is opened.
var pack: String
var out: String
var trials:=0
var errors:=0
var sizes:=[]
var hits:=0
var view: SubViewport
var host: Control
var scene: Control
var stage
var greatest_foot_drift:=0.
var min_dist:=1.e6
var min_reach:=1.e6
var grip_to_cuff:=0.
var wrist_error:=0.
var wrist_min_area:=1.e6
var wrist_max_area:=0.
var arm_checks:=0
var anchors:={}
var expected:={"socket":[500.573,315.601],"elbow":[479.986,477.928],"wrist":[357.314,404.279],
              "grip":[332.231,372.272],"eyes":[427.671,182.123],"daisy":[501.783,90.742]}
var max_reach:=0.
var elapsed_frames:=0
var floor_drift:=0.
var span_min:=1.e6
var span_max:=-1.e6
var throat_min:=1.e6
var throat_max:=-1.e6
var wind_max:=0.
var floor_checks:=0
var mesh_checks:=0
var min_area:=1.e9
var max_area:=0.
var metrics: Array=[]

func _initialize() -> void:
    var args:=OS.get_cmdline_user_args()
    pack=args[0]
    out=args[1]
    call_deferred("run")

func require(ok: bool,w: String) -> void:
    trials+=1
    if not ok:
        if errors<12: printerr("ERROR: ",w)
        errors+=1

func press(key: String,pt: Vector2,expected: String,touch:=false) -> void:
    var pixel: Vector2=stage._screen(pt)
    require(pt.distance_to(stage._art(pixel))<=.002,"bad inverse projection")
    require(stage.pick(pt)==key,"no "+key+" at "+str(pt))
    require(not stage.blocked(pixel),"blocked "+key+" at "+str(pixel)+" in "+str(view.size))
    var e:InputEvent
    if touch:
        e=InputEventScreenTouch.new()
    else:
        e=InputEventMouseButton.new()
        e.button_index=MOUSE_BUTTON_LEFT
    e.position=pixel
    e.pressed=true
    stage._input(e)
    require(stage.reaction==expected,"response "+stage.reaction+" expected "+expected)
    var old:int=stage.ticks
    var fake:=InputEventMouseButton.new()
    fake.button_index=MOUSE_BUTTON_LEFT
    fake.position=pixel
    fake.pressed=true
    fake.device=InputEvent.DEVICE_ID_EMULATION
    stage._input(fake)
    require(stage.ticks==old,"synthetic duplicate")
    hits+=1

func steps(n: int,rate: float=60.) -> void:
    for j in n: stage.tick(1./rate)

func exercise(dims: Vector2i) -> void:
    view.size=dims
    host.size=Vector2(dims)*1.14
    host.position=Vector2(dims)*(-.07)
    host.scale=Vector2(1.04,1.02)
    await process_frame
    stage._reset()
    stage._fit()
    steps(59)
    var w=stage.lady
    var p0:={"socket":w.shoulder*w.SHOULDER,"elbow":w.elbow*w.ELBOW,"wrist":w.hand*w.WRIST,
            "grip":w.hand*w.PIN,"eyes":w.head*w.EYES,"daisy":w.head*w.DAISY}
    for k in expected:
        var pos:Vector2=p0[k]+Vector2(24.,72.)
        anchors[k]=[pos.x,pos.y]
        require(pos.distance_to(Vector2(expected[k][0],expected[k][1]))<.02,"moved H landmark "+k)
    steps(1)
    var face:Vector2=w.transform*(w.head*Vector2(565,762))
    var clock:Vector2=w.transform*w.tick_position
    var pin:Vector2=w.transform*(w.head*w.DAISY)
    var chin:Vector2=w.transform*(w.head*w.JOIN)
    var crown:Vector2=w.transform*(w.head*w.CROWN)
    var shoe:Vector2=w.transform*w.FREE_PAD
    var support:Vector2=w.transform*w.SUPPORT_PAD
    var nape:Vector2=w.transform*(w.waist*w.NAPE)
    var height:=shoe.y-crown.y
    var ratio:=height/(chin.y-crown.y)
    var waist:Vector2=w.transform*w.SEAM
    var lower:=(shoe.y-waist.y)/height
    require(absf(ratio-5.678)<.025,"waiting pose, height in heads "+str(ratio))
    require(absf(lower-.626)<.005,"waist and hem "+str(lower))
    var max_err:=0.
    for p: Vector2 in [pin,clock,chin,shoe,support,face,stage.CUP,stage.DIAL,
                     w.transform*w.FREE_HEEL,w.transform*w.SUPPORT_HEEL]:
        var pixel:Vector2=stage._screen(p)
        max_err=maxf(max_err,pixel.distance_to(stage.get_global_transform_with_canvas()*p))
        require(Rect2(Vector2.ZERO,view.size).has_point(pixel),"cropped "+str(p))
    require(max_err<.008,"canvas drift "+str(max_err))
    require(stage.blocked(Vector2(.78,.10)*Vector2(dims)),"skin selector")
    require(stage.blocked(Vector2(.29,.42)*Vector2(dims)),"panel")
    require(stage.blocked(Vector2(.63,.72)*Vector2(dims)),"portrait row")
    require(stage.blocked(Vector2(.97,.43)*Vector2(dims)),"navigation")
    require(not stage.blocked(stage._screen(face)),"face obstructed")
    press("face",face,"face")
    steps(30)
    require(w.opening>.91,"fold did not open")
    press("face",w.transform*(w.hand*w.PIN),"again")
    steps(52)
    require(stage.mood=="stamp","missing second answer")
    press("flower",w.transform*(w.waist*w.BOW),"flower",true)
    steps(28)
    press("chair",w.transform*Vector2(753.,294.),"chair")
    steps(50)
    press("tea",stage.CUP-stage._depth,"tea",true)
    steps(30)
    require(stage._warm>.7,"tea did not warm")
    press("watch",clock,"watch")
    steps(22)
    require(stage.ticks==1,"expected first beat")
    press("watch",stage.DIAL-stage._depth,"watch",true)
    steps(25)
    require(stage.ticks==2,"expected second beat")
    press("watch",w.transform*w.tick_position,"chime",true)
    steps(72)
    require(stage.ticks==0 and stage.silk._progress>.2 and stage._bell>.65,"flight did not reach clock")
    scene.hide()
    require(not stage.is_processing_input() and stage.reaction=="" and stage.ticks==0 and stage.silk._progress==1.,"hidden state")
    scene.show()
    stage.set_process(false)
    require(stage.is_processing_input(),"did not wake")
    steps(80)
    press("flower",w.transform*(w.head*w.DAISY),"flower")
    sizes.append({"w":dims.x,"h":dims.y,"head_units":ratio,"floor_to_waist":lower,
        "watch_to_floor":(shoe.y-clock.y)/height,"neck_over_boot":(nape.x-support.x)/support.distance_to(shoe),
        "projection_px":max_err,"pin_y":pin.y/stage.SPACE.y,"foot_y":shoe.y/stage.SPACE.y})

# Only a 2D composition check. A measured neck position is not a center
# of mass. It should project over the load-bearing shoe in the finished view.
func planted(rate: int) -> void:
    stage._reset()
    var w=stage.lady
    var boot_indices:=PackedInt32Array()
    var outer:=0
    var left:=0
    var right:=0
    for k in w.hem.rest.size():
        var p:Vector2=w.hem.rest[k]
        if p.x<=521. and p.y>=1000.:
            boot_indices.append(k)
            if p.x<330.: left+=1
            if p.x>385.: right+=1
            require(w.hem.near_weights[k]==0. and w.hem.far_weights[k]==0.,"cloth tugs boot")
        if p.x>990. and p.y>975.: outer=k
    require(left>10 and right>10 and outer>0,"incomplete skirt bindings")
    var start:Transform2D=w.get_global_transform_with_canvas()
    var clock_start:Vector2=stage._depth
    var panorama:=0.
    var steady:=0.
    for frame in 12*rate:
        var u:=float(frame)/rate
        var mouse:=InputEventMouseMotion.new()
        mouse.position=Vector2(view.size)*Vector2(.5+.485*cos(u*2.35),.51+.46*sin(u*3.21))
        stage._input(mouse)
        if frame%rate==0:
            stage.react(["face","face","chair","tea","flower","watch","watch","watch","chair","face","flower","tea"][floori(u)],Vector2.ZERO)
        stage.tick(1./rate)
        # Back and front of the taffeta must not fold through the
        # support boot as the breeze changes. Test signed face areas.
        if frame%3==0:
            var triangles:PackedInt32Array=w.hem.all
            var coords:PackedVector2Array=w.hem.vertices
            var rest:PackedVector2Array=w.hem.rest
            for it in range(0,triangles.size(),3):
                var a:=triangles[it]
                var b:=triangles[it+1]
                var c:=triangles[it+2]
                var start_area:=(rest[b]-rest[a]).cross(rest[c]-rest[a])
                var ratio:=(coords[b]-coords[a]).cross(coords[c]-coords[a])/start_area
                min_area=minf(min_area,ratio)
                max_area=maxf(max_area,ratio)
                mesh_checks+=1
        var now:Transform2D=w.get_global_transform_with_canvas()
        for idx in boot_indices:
            steady=maxf(steady,(start*w.hem.rest[idx]).distance_to(now*w.hem.vertices[idx]))
        var toe:Vector2=now*w.SUPPORT_PAD
        var heel:Vector2=now*w.SUPPORT_HEEL
        var nape:Vector2=now*(w.waist*w.NAPE)
        var neck:=(nape.x-toe.x)/(heel.x-toe.x)
        var chin:Vector2=now*(w.head*w.JOIN)
        var span:float=(chin.x-(now*w.FREE_PAD).x)/(heel.x-(now*w.FREE_PAD).x)
        throat_min=minf(throat_min,neck)
        throat_max=maxf(throat_max,neck)
        span_min=minf(span_min,span)
        span_max=maxf(span_max,span)
        require(neck>0. and neck<1.,"neck off supporting shoe")
        require(span>0. and span<1.,"chin beyond contacts")
        wind_max=maxf(wind_max,w.hem.rest[outer].distance_to(w.hem.vertices[outer]))
        panorama=maxf(panorama,clock_start.distance_to(stage._depth))
        floor_checks+=1
    floor_drift=maxf(floor_drift,steady)
    require(panorama>2.6 and wind_max>10.,"insufficient motion in test")
    require(steady<.001,"screen space sole motion "+str(steady))
    require(min_area>.48 and max_area<1.65,"fold overturned or stretched: "+str([min_area,max_area]))

func stress(rate: int) -> void:
    stage._reset()
    var w=stage.lady
    var last_base:=w.hem.vertices.duplicate() as PackedVector2Array
    var previous:Vector2=w.hand*w.PIN
    var max_hand_delta:=0.
    var peak:=0.
    var shut:=0.
    var gap:=1.e6
    var which:=0
    var score:=[[.1,"face"],[.23,"face"],[1.75,"tea"],[2.06,"flower"],[2.82,"chair"],
        [3.42,"watch"],[3.59,"watch"],[3.8,"watch"],[6.72,"face"],[8.14,"chair"]]
    for frame in 11*rate:
        elapsed_frames+=1
        var t:=float(frame)/rate
        if which<score.size() and t>=float(score[which][0]):
            stage.react(score[which][1],Vector2.ZERO)
            which+=1
        stage.tick(1./rate)
        var hand:Vector2=w.hand*w.PIN
        var elbow:Vector2=w.shoulder*w.ELBOW
        var wrist:Vector2=w.hand*w.WRIST
        wrist_error=maxf(wrist_error,absf(elbow.distance_to(wrist)-w.ELBOW.distance_to(w.WRIST)))
        grip_to_cuff=maxf(grip_to_cuff,absf(hand.distance_to(wrist)-w.PIN.distance_to(w.WRIST)))
        if frame%3==0:
            var tri:PackedInt32Array=w.arm.all
            var cur:PackedVector2Array=w.arm.vertices
            var rest:PackedVector2Array=w.arm.rest
            for it in range(0,tri.size(),3):
                var a:=tri[it]
                var b:=tri[it+1]
                var c:=tri[it+2]
                var mid:=(rest[a]+rest[b]+rest[c])/3.
                if mid.x<288. or mid.x>549. or mid.y<197. or mid.y>466.: continue
                var area:=(cur[b]-cur[a]).cross(cur[c]-cur[a])/(rest[b]-rest[a]).cross(rest[c]-rest[a])
                wrist_min_area=minf(wrist_min_area,area)
                wrist_max_area=maxf(wrist_max_area,area)
                arm_checks+=1
        var distance:=hand.distance_to(elbow)
        min_reach=minf(min_reach,distance)
        max_reach=maxf(max_reach,distance)
        max_hand_delta=maxf(max_hand_delta,hand.distance_to(previous))
        previous=hand
        peak=maxf(peak,w.opening)
        shut=maxf(shut,stage._squint.y)
        require(w.hem.ready and w.curls.ready,"unbound cloth")
        require(w.head.determinant()>.05 and w.hand.determinant()>.95,"flipped limb")
        if frame%4==0:
            for k in w.hem.vertices.size():
                var p:Vector2=w.hem.rest[k]
                if p.y>=1000. and p.x<=521.:
                    greatest_foot_drift=maxf(greatest_foot_drift,last_base[k].distance_to(w.hem.vertices[k]))
        if w.opening>.30:
            for eye:Vector2 in [Vector2(403.,736.),Vector2(629.,655.)]:
                var ep:Vector2=w.head*eye
                for k in range(1,w._coords.size(),2):
                    gap=minf(gap,ep.distance_to(w.hand*w._coords[k]))
        if frame%7==0:
            await process_frame
            RenderingServer.force_draw(false)
    min_dist=minf(min_dist,gap)
    require(wrist_error<.001 and grip_to_cuff<.001,"fan and hand separated")
    require(wrist_min_area>.28 and wrist_max_area<1.9,"sleeve distortion "+str([wrist_min_area,wrist_max_area]))
    require(max_reach-min_reach<.005,"forearm length changed")
    require(max_hand_delta<16.*30./rate,"jump of "+str(max_hand_delta)+" at "+str(rate))
    require(peak>.96 and shut>.95 and w.opening<.01,"incomplete reaction")
    require(gap>10.,"fan covering iris at "+str(gap))
    require(greatest_foot_drift<.001,"planted feet moved")
    metrics.append({"fps":rate,"samples":11*rate,"max_grip_step":max_hand_delta,"eye_clearance":gap})

func run() -> void:
    require(ProjectSettings.load_resource_pack(pack,false),"mount")
    view=SubViewport.new()
    root.add_child(view)
    host=Control.new()
    host.mouse_filter=Control.MOUSE_FILTER_IGNORE
    view.add_child(host)
    scene=load("res://ClaudeLady/scenes/select.tscn").instantiate()
    host.add_child(scene)
    stage=scene.get_node("Atelier/Blossoms")
    stage.set_process(false)
    for dims in [Vector2i(1024,768),Vector2i(1366,768),Vector2i(1280,800),Vector2i(1920,1080),Vector2i(2560,1080),Vector2i(3840,1080)]:
        await exercise(dims)
    var second:=load("res://ClaudeLady/scenes/select.tscn").instantiate() as Control
    host.add_child(second)
    var other=second.get_node("Atelier/Blossoms")
    other.react("watch",Vector2.ZERO)
    require(other.sky!=stage.sky and other.lady.gaze!=stage.lady.gaze,"two screens share materials")
    require(other.ticks==1 and stage.ticks==0,"two screens share input")
    second.free()
    for rate in [30,60,120]:
        await stress(rate)
        planted(rate)
    view.free()
    var record:={"pck":FileAccess.get_sha256(pack),"trials":trials,"frames":elapsed_frames,
      "H":anchors,"forearm_length_error":wrist_error,"grip_to_cuff_error":grip_to_cuff,
      "sleeve":{"triangles":arm_checks,"area_ratios":[wrist_min_area,wrist_max_area]},
      "standing":{"frames":floor_checks,"triangle_checks":mesh_checks,"area_ratios":[min_area,max_area],"screen_foot_drift_px":floor_drift,
                  "nape_between_pad_and_heel":[throat_min,throat_max],
                  "chin_inside_stance":[span_min,span_max],"train_excursion_art":wind_max},
      "presses":hits,"sizes":sizes,"samples":metrics,"foot_drift":greatest_foot_drift,
      "forearm_variation":max_reach-min_reach,"clearance":min_dist,"errors":errors}
    if not errors:
        var file:=FileAccess.open(out,FileAccess.WRITE)
        file.store_string(JSON.stringify(record,"  ")+"\n")
        file.close()
        print("INTERACTION_OK ",record)
    quit(0 if not errors else 1)
