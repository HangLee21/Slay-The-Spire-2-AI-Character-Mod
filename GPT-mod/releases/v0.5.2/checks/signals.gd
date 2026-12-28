extends SceneTree
## Companion to CueChecks. Exercise the script endpoints with a rotated
## room, mirrored hero, a scaled Control, and the full source card list.
var errors := PackedStringArray()
var data := {"cards":0,"attacks":0,"powers":0,"families":[],"steps":0,"visible_block":0,
    "dragon_frames":0,"dragon_clearance":1000.0,
    "answer_shapes":0,"peak_vertices":0,"max_target_error_px":0.0,"disposed":0}
var actor: Node2D
var rig: Node2D
var ink: Node2D
var arena: Control
var taken := {}
var families := {}
const TAIL := ["C02","C07","C09","U12","U13","M03","R04"]
const NOMINAL := {"Attack":188.,"Guard":87.,"Cast":172.,"Tail":213.,"PowerUp":172.}

func _init() -> void:
    call_deferred("run")

func check(ok: bool, message: String) -> void:
    if not ok and errors.size()<20:
        errors.append(message)

func inspect(fx: Node2D, label: String, show: bool) -> void:
    RenderingServer.canvas_item_clear(fx.get_canvas_item())
    fx._draw()
    var batch: PackedVector2Array = fx._xy
    var tris: PackedInt32Array = fx._tris
    check(fx._ink.size()==batch.size(),label+" vertex/color mismatch")
    check(tris.size()%3==0,label+" partial triangle")
    if show:
        check(not tris.is_empty(),label+" missing drawing")
    for index in tris:
        if index < 0 or index >= batch.size():
            check(false,label+" bad index")
            break
    for point in batch:
        if not point.is_finite() or absf(point.y)>670 or absf(point.x)>680:
            check(false,label+" invalid effect coordinate")
            break
    data.peak_vertices = maxi(data.peak_vertices,batch.size())
    data.steps += 1

func hit(code: String, blocked: bool, fatal: bool, flipped: bool) -> void:
    var target := Vector2(215 if flipped else 1398,500)
    rig.cue_impact(code,arena,target,blocked,fatal)
    if arena.get_child_count()!=1:
        check(false,"wrong receiver count "+code)
        return
    var mark := arena.get_child(0) as Node2D
    var gap := mark.global_position.distance_to(target)
    data.max_target_error_px = maxf(data.max_target_error_px,gap)
    check(gap < .005,"wrong receiver coordinate "+code)
    check(mark.code == code and mark.fatal == (fatal and not blocked),"wrong outcome "+code)
    check((mark.mark == mark.Mark.SHIELD) == blocked,"wrong shield "+code)
    check(mark.life < .62,"unbounded duration "+code)
    check(mark._mirror == (-1. if flipped else 1.),"direction "+code)
    families[int(mark.mark)] = true
    for f: float in [0.,.23,.56,.84,1.01]:
        mark.sample(f*mark.life)
        inspect(mark,code,f<.57)
        if f>1.: check(mark._tris.is_empty(),code+" late geometry")
        if blocked and f==.23 and not mark._tris.is_empty(): data.visible_block += 1
    mark.free()

func check_dragon() -> void:
    # U31 has only the shared knot. Keep the exact same skeleton, timestamp
    # and upgrade state to isolate the extra strokes on White Dragon Form.
    for plus: bool in [false,true]:
        rig.put_pose("Idle",120.,.12,Vector2.ZERO)
        rig.cue_card("R26",0,0,plus)
        var last := .0
        for t: float in [0.,45.,90.,123.,172.,194.,245.,318.,359.,390.,414.,440.]:
            var label := "R26%s@%d" % ["+" if plus else "",int(t)]
            rig.put_pose("PowerUp",t,(t-last)*.001,Vector2.ZERO)
            last = t
            check(ink._code=="R26" and ink._upgraded==plus,label+" wrong cue")
            var visible := t>=90. and t<414.
            inspect(ink,label,visible)
            var first := hash([ink._xy,ink._ink,ink._tris])
            ink.begin_card("U31",0,0,plus)
            inspect(ink,"standard knot",false)
            var shared: int = ink._xy.size()
            check((first!=hash([ink._xy,ink._ink,ink._tris]))==visible,label+" wrong special window")
            ink.begin_card("R26",0,0,plus)
            inspect(ink,label,visible)
            check(first==hash([ink._xy,ink._ink,ink._tris]),label+" changed while paused")
            if t>=414.:
                check(ink._tris.is_empty(),label+" drawing after release")
            if not visible: continue
            data.dragon_frames += 1
            var horns := [0,0]
            var gold := 0
            var face: Vector2 = rig._head.transform*rig.FACE
            # The base form appends only the dragon after the standard knot.
            # Upgraded cards also append the shared sparks on the other side.
            for i in range(shared,ink._xy.size()):
                var p: Vector2 = ink._xy[i]-ink._hip
                var c: Color = ink._ink[i]
                if c.a<=.01: continue
                if not plus:
                    var gap := face.distance_to(ink._xy[i])
                    data.dragon_clearance = minf(data.dragon_clearance,gap)
                    check(gap>48 and p.x<=242 and p.y>=-95 and p.y<=86,label+" crossed face or frame")
                if c.a>.2 and p.y < -45:
                    if p.x>114 and p.x<142: horns[0]+=1
                    if p.x>155 and p.x<189: horns[1]+=1
                if c.a>.6 and c.r>.78 and c.g<.74 and c.b<.42 and absf(p.x-68)<19 and absf(p.y-31)<13:
                    gold+=1
            if t>=172. and t<=245.:
                check(horns[0]>=8 and horns[1]>=8 and gold>=5,label+" horns or gold prow missing")
        rig.put_pose("Idle",0.,.01,Vector2.ZERO)
        inspect(ink,"R26 idle",false)
        check(ink._tris.is_empty() and arena.get_child_count()==0,"R26 residual marks")
    check(data.dragon_frames==16 and data.dragon_clearance<1000.,"R26 not sampled")

func run() -> void:
    var a := OS.get_cmdline_user_args()
    if a.size()!=2 or not ProjectSettings.load_resource_pack(a[0],false):
        printerr("Mount failure")
        quit(1)
        return
    var list: Array = JSON.parse_string(FileAccess.get_file_as_string(a[1]))
    var box := Node2D.new()
    box.transform = Transform2D(.017,Vector2(42.,-33.)).scaled_local(Vector2(.91,1.04))
    root.add_child(box)
    arena = Control.new()
    box.add_child(arena)
    arena.position = Vector2(-47,30)
    arena.scale = Vector2(1.1,.85)
    actor = load("res://Liubai/scenes/battle.tscn").instantiate()
    actor.position = Vector2(400,755)
    var clock := AnimationPlayer.new()
    clock.name="AnimationPlayer"
    actor.add_child(clock)
    box.add_child(actor)
    rig=actor.get_node("Visuals/Puppet")
    ink=rig.get_node("Afterglow")
    rig.set_process(false)
    check(rig.has_method("cue_card") and rig.get_method_argument_count("cue_card")==4,"cue_card signature")
    check(rig.has_method("cue_impact") and rig.get_method_argument_count("cue_impact")==5,"cue_impact signature")
    var seen := {}
    for card: Dictionary in list:
        var code: String = card.id
        check(not seen.has(code),"duplicate card "+code)
        seen[code] = true
        var act := "Guard" if card.gainsBlock else "Cast"
        if card.type == "攻击": act = "Tail" if code in TAIL else "Attack"
        if card.type == "能力": act = "PowerUp"
        if act=="PowerUp": data.powers += 1
        if code=="R26": check(act=="PowerUp","R26 must be a power")
        var t: float = NOMINAL[act]
        var plus: bool = data.cards%2==0
        rig.put_pose("Idle",40.,.083,Vector2.ZERO)
        rig.cue_card(code,0,0,plus)
        rig.put_pose(act,t,t/1000.,Vector2.ZERO)
        check(ink._code==code and ink._upgraded==plus,code+" missing per-card cue")
        inspect(ink,code,true)
        rig.put_pose("Idle",100.,.111,Vector2.ZERO)
        inspect(ink,code,false)
        check(ink._tris.is_empty(),code+" idle residue")
        data.cards += 1
        if act in ["Attack","Tail"]:
            data.attacks += 1
            for flip: bool in [false,true]:
                actor.position.x = 1800 if flip else 400
                actor.scale.x = -1. if flip else 1.
                hit(code,false,flip,flip)
                hit(code,true,false,flip)
    check(seen.has("R26"),"White Dragon Form missing from pool")
    check_dragon()
    for state in [[0,0],[1,1],[2,1],[1,2],[2,2]]:
        rig.put_pose("Idle",10.,.1,Vector2.ZERO)
        rig.cue_card("B01",state[0],state[1],false)
        rig.put_pose("Attack",134.,.134,Vector2.ZERO)
        inspect(ink,"knot",true)
        taken[hash(ink._xy)] = true
    data.answer_shapes=taken.size()
    check(data.answer_shapes>=4,"no distinct claw, wing and change ribbons")
    rig.put_pose("Tail",13.,.013,Vector2.ZERO)
    check(ink._code.is_empty(),"old card attached to follow-up")
    # Two successive uses of the same clip can be sampled at the exact
    # same millisecond. A new cue must not steal the running pose before
    # play(), but must take effect when the second trigger restarts it.
    var lib := AnimationLibrary.new()
    var same := Animation.new()
    same.length = .54
    lib.add_animation("Attack",same)
    clock.add_animation_library("",lib)
    clock.callback_mode_process = AnimationMixer.ANIMATION_CALLBACK_MODE_PROCESS_MANUAL
    data.same_time_starts = 0
    for name: String in ["C03","C04","C05"]:
        var prior: String = ink._code
        rig.cue_card(name,0,0,false)
        if clock.is_playing():
            rig._process(.0)
            check(ink._code==prior,"next cue stolen before trigger")
            clock.stop()
        clock.play("Attack")
        clock.advance(.188)
        rig._process(.188)
        check(ink._code==name and absf(rig._elapsed-188.)<.01,"same-time restart lost "+name)
        data.same_time_starts += 1
    var count := arena.get_child_count()
    rig.cue_impact("B01",null,Vector2.ONE,false,false)
    rig.cue_impact("B01",arena,Vector2.INF,false,false)
    var old_scale := arena.scale
    arena.scale=Vector2.ZERO
    rig.cue_impact("B01",arena,Vector2.ONE,false,false)
    arena.scale=old_scale
    check(arena.get_child_count()==count,"invalid room or target accepted")
    for i in 30:
        rig.cue_impact("U13",arena,Vector2(150+i,400),false,false)
    check(rig._marks.size()<=16,"unbounded effect pool")
    for mark in arena.get_children():
        if not mark.is_queued_for_deletion():
            mark._process(1.)
        if mark.is_queued_for_deletion(): data.disposed+=1
    check(data.disposed==30,"missing expiry")
    data.families = families.keys()
    data.families.sort()
    check(data.families.size()==10 and data.cards==94 and data.attacks==34 and data.powers==19,"changed coverage")
    box.free()
    if not errors.is_empty():
        printerr("SIGNALS_FAILED\n","\n".join(errors))
        quit(1)
        return
    var out := FileAccess.open("res://signals.json",FileAccess.WRITE)
    out.store_string(JSON.stringify(data)+"\n")
    out.close()
    print("SIGNALS_OK ",JSON.stringify(data))
    quit()
