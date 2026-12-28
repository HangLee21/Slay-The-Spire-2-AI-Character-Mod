extends "res://reel.gd"
## GPU-enabled integration probe. Run from a blank project with reel.gd,
## <PCK> and <tracks.json>. This measures Godot render submissions, not
## monitor refreshes, a game benchmark, or a forced-rate video export.
const CANVAS := Vector2i(2560, 1440)
const CYCLE := ["Attack", "Guard", "Tail", "Cast", "Hit", "Combo", "PowerUp", "Win"]
const DEMOS := ["R02","A01","U13","R16","","C09","A02",""]
const PULSES := [[188,318,448],[],[213,343,473],[],[],[188,460],[],[]]
var impacts := Node2D.new()
var results := {}
var errors: Array[String] = []

func _init() -> void:
    call_deferred("measure")

func _process(_dt: float) -> bool:
    return false

func measure() -> void:
    var args := OS.get_cmdline_user_args()
    if args.size() < 2 or DisplayServer.get_name() == "headless":
        printerr("cadence.gd requires a GPU, <pack> and <tracks.json>")
        quit(1)
        return
    if not ProjectSettings.load_resource_pack(args[0],false):
        printerr("Cannot mount candidate")
        quit(1)
        return
    _rec = JSON.parse_string(FileAccess.get_file_as_string(args[1])).player
    live = true
    Engine.max_fps = 120
    var offscreen := SubViewport.new()
    offscreen.size = CANVAS
    offscreen.render_target_update_mode = SubViewport.UPDATE_ALWAYS
    root.add_child(offscreen)
    port = offscreen
    port.add_child(booth)
    var scene := load("res://Liubai/scenes/select.tscn").instantiate() as Control
    _bar.free()
    _twins.free()
    booth.add_child(sunrise)
    sunrise.size = Vector2(CANVAS)
    sunrise.add_child(scene)
    hands = scene.get_node("Harbor/PaperWind")
    for i in 65:
        await RenderingServer.frame_post_draw
    var p: Vector2 = hands._figure.get_global_transform_with_canvas()*hands._skiff.position
    if hands.react(p) != hands.BOAT:
        errors.append("Ship did not leave")
    await capture("harbor", 4.0)
    if hands._t - hands._flight < 3.16:
        errors.append("Ship still away")
    sunrise.free()
    booth.add_child(deck)
    var backdrop := Sprite2D.new()
    backdrop.texture = load("res://Liubai/art/world/courtyard.png")
    backdrop.position = Vector2(CANVAS)*.5
    backdrop.scale = Vector2.ONE * (float(CANVAS.x)/backdrop.texture.get_width())
    deck.add_child(backdrop)
    dancer = _body(false)
    dancer.position = Vector2(620,988)
    dancer.scale = Vector2.ONE*(CANVAS.y/1080.0)
    current = dancer.get_node("AnimationPlayer")
    for i in 65:
        await RenderingServer.frame_post_draw
    await capture("idle", 4.0)
    impacts.scale = dancer.scale
    deck.add_child(impacts)
    await capture("actions", 7.6)
    if not errors.is_empty():
        printerr("CADENCE_FAILED ",errors)
        quit(1)
        return
    var note := {"samples":results, "pixels":[CANVAS.x, CANVAS.y],
        "driver":RenderingServer.get_current_rendering_driver_name(),"cap":Engine.max_fps,
        "godot":Engine.get_version_info().string,"pck_sha256":FileAccess.get_sha256(args[0]),
        "scope":"Standalone Godot render submissions. No monitor, game, Present or game FPS measurements."}
    var out := FileAccess.open("res://cadence.json",FileAccess.WRITE)
    out.store_string(JSON.stringify(note, "  ")+"\n")
    out.close()
    print("CADENCE_OK ", JSON.stringify(note))
    quit()

func capture(tag: String, duration: float) -> void:
    var sample := port.get_texture().get_image()
    if sample == null or sample.get_size() != CANVAS:
        errors.append(tag+" missing image")
    elif sample.get_pixel(260,700).is_equal_approx(sample.get_pixel(1620,760)):
        errors.append(tag+" uniform image")
    sample = null
    await RenderingServer.frame_post_draw
    var readings := PackedInt32Array()
    var first := Time.get_ticks_usec()
    var tick := first
    var calls := 0
    var last_clip := -1
    var beat := 0
    var count_hits := 0
    var fighter: Node2D
    if tag == "actions":
        fighter = dancer.get_node("Visuals/Puppet")
    var clips: Dictionary = {}
    var prev := Transform2D.IDENTITY
    var held := 0
    var visual: Node2D
    if tag == "idle":
        visual = dancer.get_node("Visuals/Puppet/Crown")
    while float(tick-first) < duration*1000000.0:
        if tag == "actions":
            var step := mini(CYCLE.size()-1,int((tick-first)/915000.0))
            if step != last_clip:
                beat = 0
                if not DEMOS[step].is_empty():
                    fighter.cue_card(DEMOS[step],1,2,false)
                current.play(CYCLE[step])
                last_clip = step
            while beat < PULSES[step].size() and (tick-first)*.001-step*915. >= PULSES[step][beat]:
                fighter.cue_impact(DEMOS[step],impacts,Vector2(1553,813),false,false)
                count_hits += 1
                beat += 1
        await RenderingServer.frame_post_draw
        var right_now := Time.get_ticks_usec()
        readings.append(right_now-tick)
        tick = right_now
        calls = maxi(calls,port.get_render_info(Viewport.RENDER_INFO_TYPE_CANVAS,Viewport.RENDER_INFO_DRAW_CALLS_IN_FRAME))
        if tag == "idle":
            var x := visual.global_transform
            if prev == x:
                held += 1
            prev = x
        if tag == "actions":
            var pose_name: String = dancer.get_node("Visuals/Puppet")._name
            clips[pose_name] = clips.get(pose_name,0)+1
    if not calls > 0 or readings.size() < 2:
        errors.append(tag + " empty viewport")
        return
    if tag == "actions":
        for move in CYCLE:
            if not clips.has(move):
                errors.append(tag + " missing " + move)
    readings.sort()
    var count := readings.size()
    var data := {"frames":count,"elapsed_ms":snappedf((tick-first)*.001,0.001),"p50_ms":readings[count/2]*.001,
        "p95_ms":readings[int((count-1)*.95)]*.001,"p99_ms":readings[int((count-1)*.99)]*.001,
        "max_ms":readings[count-1]*.001,"over_16_67ms":readings.size()-readings.bsearch(16667),"submissions_s":snappedf(count*1000000.0/(tick-first),.01),"peak_draw_calls":calls}
    if tag == "idle":
        data["identical_head_transform"] = held
    if tag == "actions":
        data["poses"] = clips
        data["simulated_contacts"] = count_hits
        if count_hits != 8:
            errors.append("lost simulated hit")
    results[tag] = data
    print(tag, " ", data)
