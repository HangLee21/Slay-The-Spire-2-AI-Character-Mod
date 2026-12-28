extends SceneTree

const ART := "res://Liubai/art/"
const RATES := [30, 60, 120]
const CLIPS := ["Idle", "Relaxed", "Attack", "Guard", "Tail", "Combo", "Cast",
                "PowerUp", "Hit", "Dead", "Revive", "Win"]
const PATHS := ["Visuals/Ink:texture", "Visuals/Ink:offset", "Visuals/Ink:scale",
                "Visuals/Ink:position", "Visuals/Shadow:position"]
const MARKS := {
    "Attack": [[188, "palm", 136, 0]],
    "Guard": [[87, "cover", 0, 0], [198, "brace", -9, 0]],
    "Tail": [[213, "sweep", 128, 0]],
    "Combo": [[188, "palm", 136, 0], [460, "sweep", 136, 0]],
    "Cast": [[172, "bloom", 0, 0]], "PowerUp": [[172, "bloom", 0, 0]],
    "Hit": [[0, "hurt", 0, 0], [84, "hurt", -26, -9], [202, "tuck", -17, 0]],
    "Dead": [[315, "down", -9, 0], [485, "down", 0, 0]],
    "Revive": [[0, "down", 0, 0], [342, "bloom", 0, -19]],
    "Win": [[272, "bloom", 0, -27]]
}

var player: AnimationPlayer
var body: Node2D
var ink: Sprite2D
var shadow: Sprite2D
var poses := {}
var textures := {}
var tracks := {}
var lengths := {}
var bottom := {}
var fixed_nodes := {}
var boundaries := []
var errors := PackedStringArray()
var stats := {"samples": 0, "beats": 0, "pose_keys": 0, "interruptions": 0,
              "max_anchor_px": 0.0, "max_shadow_px": 0.0, "max_ground_px": 0.0,
              "max_ground_pose": "", "timing_probes": 0, "loop_wraps": 0,
              "edge_rounding": 0, "first_tick_tests": 0, "same_tick_bursts": 0}


func check(ok: bool, message: String) -> void:
    if not ok and errors.size() < 20:
        errors.append(message)


func save_json(path: String, data: Variant) -> void:
    var out := FileAccess.open(ProjectSettings.globalize_path("res://" + path), FileAccess.WRITE)
    out.store_string(JSON.stringify(data, "", true, true))
    out.close()


func scan() -> void:
    var sizes := {}
    for file in DirAccess.get_files_at(ART + "motion"):
        if not file.ends_with(".png.import"):
            continue
        var key := "motion/" + file.trim_suffix(".png.import")
        var texture := ResourceLoader.load(ART + key + ".png") as CompressedTexture2D
        if texture == null:
            failures("Unreadable texture: " + key)
            return
        sizes[key] = [texture.get_width(), texture.get_height()]
    if sizes.size() != 18:
        failures("Expected 18 motion textures, found %d" % sizes.size())
        return
    save_json("sizes.json", sizes)
    print("MOTION_SCAN_OK textures=", sizes.size())
    quit()


func failures(reason: String) -> void:
    printerr(reason)
    quit(1)


func vec(data: Array) -> Vector2:
    return Vector2(data[0], data[1])


func painted_bottom(image: Image) -> int:
    # The lowest run of four half-opaque pixels, ignoring isolated paint flecks.
    for y in range(image.get_height() - 1, -1, -1):
        var solid := 0
        for x in range(image.get_width()):
            solid = solid + 1 if image.get_pixel(x, y).a >= 0.5 else 0
            if solid == 4:
                return y + 1
    return -1


func load_poses(rows: Array) -> void:
    for row: Dictionary in rows:
        var key: String = row.file
        var texture := ResourceLoader.load(ART + "motion/" + key + ".png") as CompressedTexture2D
        textures["motion/" + key] = texture
        poses[key] = row
        bottom[key] = painted_bottom(texture.get_image())
        check(bottom[key] > 0, "Empty drawing: " + key)
    check(poses.size() == 18, "The C# source did not declare exactly 18 poses")


func attach(recorded: Dictionary) -> void:
    # Godot itself interpolates, switches textures, manages queues and advances the clock.
    player = AnimationPlayer.new()
    var library := AnimationLibrary.new()
    var clips: Dictionary = recorded.libraries[""].clips
    check(clips.size() == CLIPS.size(), "Unexpected clip count")
    for name: String in CLIPS:
        var source: Dictionary = clips[name]
        var animation := Animation.new()
        animation.length = source.length
        animation.loop_mode = Animation.LOOP_LINEAR if source.loopMode == 1 else Animation.LOOP_NONE
        tracks[name] = {}
        lengths[name] = roundi(source.length * 1000.0)
        for track: Dictionary in source.tracks:
            var index := animation.add_track(Animation.TYPE_VALUE)
            animation.track_set_path(index, NodePath(track.path))
            check(track.path in PATHS and track.discrete == (track.path in PATHS.slice(0, 3)),
                  "Unexpected track type: " + track.path)
            if track.discrete:
                animation.value_track_set_update_mode(index, Animation.UPDATE_DISCRETE)
            tracks[name][track.path] = track["keys"]
            var previous := -1.0
            for key: Dictionary in track["keys"]:
                check(key.time > previous and key.time < source.length, "Non-monotonic key: " + name)
                previous = key.time
                var value: Variant = textures[key.data] if key.data is String else vec(key.data)
                animation.track_insert_key(index, key.time, value)
            check(track["keys"][0].time == 0, "Missing initial key: " + name)
        check(tracks[name].size() == 5, "Expected five tracks: " + name)
        stats.beats += tracks[name][PATHS[3]].size()
        stats.pose_keys += tracks[name][PATHS[0]].size()
        check(library.add_animation(name, animation) == OK, "Could not add clip: " + name)
    player.name = recorded.name
    player.callback_mode_process = AnimationMixer.ANIMATION_CALLBACK_MODE_PROCESS_MANUAL
    check(player.add_animation_library("", library) == OK, "Could not install animation library")
    for name: String in recorded.next:
        player.animation_set_next(name, recorded.next[name])
    player.autoplay = recorded.autoplay
    body.add_child(player)
    root.add_child(body)
    player.advance(0.0)
    check(player.current_animation == "Idle" and pose_name() == "ready", "Incorrect autoplay")


func pose_name() -> String:
    return ink.texture.resource_path.get_file().get_basename()


func trigger(name: String) -> void:
    if player.current_animation == name:
        player.stop()
    player.play(name)


func play(name: String) -> void:
    trigger(name)
    player.advance(0.0)


func key_at(keys: Array, t: float) -> int:
    var i := 0
    while i + 1 < keys.size() and keys[i + 1].time <= t:
        i += 1
    return i


func sample(name: String) -> void:
    if player.current_animation != name:
        check(false, "Expected %s but playing %s" % [name, player.current_animation])
        return
    var t := player.current_animation_position
    var picture: Array = tracks[name][PATHS[0]]
    var planned: Array = tracks[name][PATHS[3]]
    var pose := pose_name()
    # Godot reports e.g. 2.169999981 s at a 2170 ms blink. Compare the discrete
    # timestamp at microsecond precision. Continuous transforms use the raw clock.
    var frame_index := key_at(picture, round(t * 1000000.0) / 1000000.0)
    var expected: String = picture[frame_index].data.get_file()
    var raw: String = picture[key_at(picture, t)].data.get_file()
    if raw != expected:
        stats.edge_rounding += 1
        boundaries.append({"clip": name, "clock_s": t, "before_rounding": raw, "displayed": pose})
    check(pose == expected, "%s at %.6f expected %s got %s" % [name, t, expected, pose])
    var i := key_at(planned, t)
    var wanted := vec(planned[i].data)
    if i + 1 < planned.size():
        var fraction := inverse_lerp(planned[i].time, planned[i+1].time, t)
        wanted = wanted.lerp(vec(planned[i+1].data), fraction)

    var ref: Dictionary = poses[pose]
    var ratio := ink.texture.get_size() / 1254.0
    var pivot := Vector2(ref.x, ref.y) * ratio
    var anchor := ink.transform * (pivot + ink.offset)
    var anchor_err := anchor.distance_to(wanted)
    var shadow_err := shadow.position.distance_to(Vector2(wanted.x - 8, -2))
    var ground_err := absf((ink.transform * (Vector2(pivot.x, bottom[pose]) + ink.offset)).y - wanted.y)
    var wanted_scale := Vector2.ONE * (0.24 * float(ref["size"])) / ratio
    check(not ink.centered and ink.scale.distance_to(wanted_scale) < 0.0001, "Bad pose scale: " + pose)
    for node in fixed_nodes:
        check(node.position == fixed_nodes[node], "An interaction marker moved: " + str(node.name))
    check(anchor_err < 0.05, "%s anchor drift %.3f at %.6f" % [name, anchor_err, t])
    check(shadow_err < 0.05, "%s shadow drift %.3f at %.6f" % [name, shadow_err, t])
    check(ground_err < 3.0, "%s painted edge %.3f px from foot" % [pose, ground_err])
    stats.max_anchor_px = maxf(stats.max_anchor_px, anchor_err)
    stats.max_shadow_px = maxf(stats.max_shadow_px, shadow_err)
    if ground_err > stats.max_ground_px:
        stats.max_ground_px = ground_err
        stats.max_ground_pose = pose
    stats.samples += 1


func check_keys(name: String) -> void:
    play(name)
    sample(name)
    var previous := 0.0
    for key: Dictionary in tracks[name][PATHS[3]]:
        if key.time == 0:
            continue
        for when: float in [key.time - 0.0005, key.time + 0.0005]:
            player.advance(when - previous)
            previous = when
            sample(name)
            stats.timing_probes += 1
    for row in MARKS.get(name, []):
        play(name)
        player.advance(row[0] / 1000.0 + 0.0005)
        check(pose_name() == row[1] and ink.position.distance_to(Vector2(row[2], row[3])) < 0.55,
              "%s landmark failed at %d ms" % [name, row[0]])


func check_rate(name: String, rate: int) -> void:
    # No explicit zero-delta refresh here. The next engine tick must apply frame zero.
    trigger(name)
    var loop := name in ["Idle", "Relaxed"]
    var dt := 1.0 / rate
    var length_s: float = lengths[name] / 1000.0
    var before := 0.0
    var wraps := 0
    var frames := floori((2.15 if loop else 1.0) * length_s * rate)
    for frame in range(1, frames + 1):
        player.advance(dt)
        if loop and player.current_animation_position < before:
            wraps += 1
        if loop or frame * dt < length_s - 0.00001:
            sample(name)
            before = player.current_animation_position
    if loop:
        check(wraps == 2, "Loop count: " + name)
        stats.loop_wraps += wraps
    elif name == "Dead":
        player.advance(1.5)
        check(not player.is_playing() and pose_name() == "down", "Death did not hold")
    else:
        player.advance(dt)
        player.advance(dt)
        sample("Idle")


func interruptions() -> void:
    # Trigger new clips directly while another clip is moving or holding the last pose.
    play("Attack")
    player.advance(0.195)
    for pair in [["Hit", 0.085], ["Guard", 0.217], ["Tail", 0.22], ["Attack", 0.3],
                 ["Attack", 0.19], ["Cast", 0.230], ["Hit", 0.14], ["Dead", 0.5]]:
        play(pair[0])
        sample(pair[0])
        player.advance(pair[1])
        sample(pair[0])
        stats.interruptions += 1
    player.advance(1.6)
    check(not player.is_playing() and pose_name() == "down" and ink.position.is_zero_approx(),
          "Queued clip replaced the death pose")
    play("Revive")
    sample("Revive")
    player.advance(0.36)
    check(pose_name() == "bloom", "Revive failed to spread wings")
    player.advance(0.24)
    player.advance(0.02)
    sample("Idle")


func interrupted_first_ticks() -> void:
    for delta: float in [1.0 / 120, 1.0 / 60, 1.0 / 30, 0.083, 0.125]:
        play("Attack")
        player.advance(0.19)
        for name in ["Hit", "Guard", "Tail", "Attack", "Attack", "Cast", "Dead"]:
            trigger(name)
            player.advance(delta)
            sample(name)
            stats.first_tick_tests += 1
        player.advance(1.6)
        check(not player.is_playing() and player.get_queue().is_empty() and pose_name() == "down",
              "Unexpected recovery after interrupted attack")
        # Several events arrive before any frame has been painted.
        for name in ["Revive", "Guard", "Tail", "Hit"]:
            trigger(name)
        player.advance(delta)
        sample("Hit")
        player.advance(0.5)
        player.advance(delta)
        sample("Idle")
        stats.same_tick_bursts += 1


func _init() -> void:
    run.call_deferred()


func run() -> void:
    var args := OS.get_cmdline_user_args()
    if not ProjectSettings.load_resource_pack(args[1], false):
        failures("Cannot mount " + args[1])
        return
    if args[0] == "scan":
        scan()
        return
    var packed := ResourceLoader.load("res://Liubai/scenes/battle.tscn") as PackedScene
    body = packed.instantiate() as Node2D
    ink = body.get_node("Visuals/Ink") as Sprite2D
    shadow = body.get_node("Visuals/Shadow") as Sprite2D
    for path in ["Bounds", "IntentPos", "CenterPos", "OrbPos", "TalkPos"]:
        var node := body.get_node(path)
        fixed_nodes[node] = node.position
    var manifest := args[2] if args.size() == 3 else "tracks.json"
    var data: Dictionary = JSON.parse_string(FileAccess.get_file_as_string("res://" + manifest))
    load_poses(data.poses)
    attach(data.player)
    for name in CLIPS:
        check_keys(name)
        for rate in RATES:
            check_rate(name, rate)
    interruptions()
    interrupted_first_ticks()
    body.free()
    if not errors.is_empty():
        failures("\n".join(errors))
        return
    stats.frame_rates = RATES
    stats.clips_ms = lengths
    stats.contact_ms = data.times
    stats.textures = poses.size()
    stats.hold_after_interrupt_s = 1.6
    stats.boundaries = boundaries
    save_json("result.json", stats)
    print("MOTION_PLAY_OK ", JSON.stringify(stats))
    quit()
