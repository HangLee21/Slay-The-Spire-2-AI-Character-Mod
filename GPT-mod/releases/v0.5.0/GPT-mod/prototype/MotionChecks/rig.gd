extends SceneTree
## Mount the built mod in a blank Godot project. All poses come from the mounted
## scene's own _process. No imports of combat.gd, sampling its score or game DLLs.
const BATTLE := "res://Liubai/scenes/battle.tscn"
const RATES := [30, 60, 120]
const CLIPS := ["Idle", "Relaxed", "Attack", "Guard", "Tail", "Combo", "Cast",
                "PowerUp", "Hit", "Dead", "Revive", "Win"]
const PATHS := ["Visuals/Ink:texture", "Visuals/Ink:offset", "Visuals/Ink:scale",
                "Visuals/Ink:position", "Visuals/Shadow:position"]
const PARTS := ["Crown", "Collar", "Horizon", "Dawn", "LooseCurls", "Bell",
                "Step0", "Step1", "Shin0", "Shin1", "Streamer0", "Streamer1", "Shoulder0", "Shoulder1", "Cuff0", "Cuff1",
                "Shield", "Hose0", "Hose1", "PearlTail", "Expressions", "PooledSilk", "FallingLace"]
const SOLE := Vector2(322, 1941) # Vertical ankle axis, bottom of the half-opaque sole.
const ANKLE := Vector2(321, 1474)
const HEAD := Vector2(339, 456)
const HIP := Vector2(320, 1058)
const TOL := .025

var packed: PackedScene
var body: Node2D
var visuals: Node2D
var rig: Node2D
var ink: Sprite2D
var shadow: Sprite2D
var player: AnimationPlayer
var recording: Dictionary
var parts := {}
var anchors := {}
var support := PackedVector2Array()
var errors := PackedStringArray()
var stats := {"rates": {}, "contacts": {}, "frames": 0, "clock_error_ms": 0.0,
              "travel_error_px": 0.0, "ankle_gap_px": 0.0, "knee_gap_px": 0.0, "elbow_gap_px": 0.0,
              "ground_overrun_px": 0.0, "paint_overrun_px": 0.0, "idle_paint_gap_px": 0.0,
              "death_drift_px": 0.0, "mirror_error_px": 0.0, "replays": 0,
              "interruptions": 0, "hidden_deaths": 0, "reparents": 0}


func check(ok: bool, why: String) -> bool:
    if not ok and errors.size() < 20 and why not in errors:
        errors.append(why)
    return ok


func _init() -> void:
    run.call_deferred()


func finish() -> void:
    if is_instance_valid(body):
        body.free()
    if errors.is_empty():
        var report := JSON.stringify(stats)
        var out := FileAccess.open(ProjectSettings.globalize_path("res://rig.json"), FileAccess.WRITE)
        if check(out != null, "Cannot write rig.json in the scratch project"):
            out.store_string(report + "\n")
            out.close()
            print("RIG_OK ", report)
            quit()
            return
    printerr("RIG_FAILED\n", "\n".join(errors))
    quit(1)


func mount(args: PackedStringArray) -> bool:
    if not check(args.size() == 2, "Expected -- <Liubai.pck> <tracks.json>"):
        return false
    if not check(ProjectSettings.load_resource_pack(args[0], false), "Cannot mount " + args[0]):
        return false
    packed = ResourceLoader.load(BATTLE) as PackedScene
    if not check(packed != null, "Missing battle.tscn"):
        return false
    # With no C# attachment the flat gallery view must remain usable.
    var preview := packed.instantiate() as Node2D
    root.add_child(preview)
    check(preview.has_node("Visuals/Puppet") and preview.has_node("Visuals/Ink")
          and not preview.get_node("Visuals/Puppet").is_visible_in_tree()
          and preview.get_node("Visuals/Ink").is_visible_in_tree(), "Bad gallery fallback")
    preview.free()
    if not errors.is_empty():
        return false
    var file := args[1] if args[1].is_absolute_path() else "res://" + args[1]
    if not check(FileAccess.file_exists(file), "Missing " + file):
        return false
    var data: Variant = JSON.parse_string(FileAccess.get_file_as_string(file))
    if not check(data is Dictionary and data.has("player"), "Invalid recording"):
        return false
    recording = data.player
    return setup()


func setup() -> bool:
    parts.clear()
    anchors.clear()
    body = packed.instantiate() as Node2D
    visuals = body.get_node("Visuals")
    rig = visuals.get_node("Puppet")
    ink = visuals.get_node("Ink")
    shadow = visuals.get_node("Shadow")
    if not attach(recording):
        return false
    for part: String in PARTS:
        parts[part] = rig.get_node_or_null(part)
        if not check(parts[part] is Node2D, "Missing rig part " + part):
            return false
        var sprite := parts[part] as Sprite2D
        if sprite:
            check(sprite.texture != null and "/rig/" in sprite.texture.resource_path,
                  "Rig part borrows a fallback drawing or has no atlas: " + part)
    for path in ["Bounds", "CenterPos", "IntentPos", "OrbPos", "TalkPos"]:
        var marker := body.get_node(path)
        anchors[marker] = marker.position
    check(rig.is_visible_in_tree() and not ink.visible and shadow.is_visible_in_tree(),
          "The rig must replace only Ink")
    check(rig.is_processing() and rig.process_priority > player.process_priority,
          "Rig cannot sample the current frame after the player")
    check(parts.Expressions.material is ShaderMaterial, "Missing face material")
    check(player.current_animation == "Idle", "Autoplay did not start Idle")
    return errors.is_empty()


func find_sole() -> void:
    # Use the imported boot's real alpha edge as a second, independent test.
    # Rotation stays well within ±90°, so only the lower edge can support a boot.
    var boot: Sprite2D = parts.Step1
    var image := boot.texture.get_image()
    if not check(image != null, "Cannot read imported boot texture"):
        return
    if image.is_compressed() and not check(image.decompress() == OK, "Compressed boot image"):
        return
    var area := Rect2i(boot.region_rect)
    if not check(Rect2i(Vector2i.ZERO, image.get_size()).encloses(area), "Boot outside atlas"):
        return
    var points := PackedVector2Array()
    for x in range(area.position.x, area.end.x):
        for y in range(area.end.y - 1, area.position.y - 1, -1):
            if image.get_pixel(x, y).a >= .5:
                points.append(Vector2(x + .5, y + 1))
                break
    if check(points.size() > 4, "Empty boot region"):
        support = Geometry2D.convex_hull(points)


func attach(recorded: Dictionary) -> bool:
    var library := AnimationLibrary.new()
    var clips: Dictionary = recorded.libraries[""].clips
    if not check(clips.size() == CLIPS.size(), "Expected twelve clips"):
        return false
    for clip: String in CLIPS:
        if not check(clips.has(clip), "Missing " + clip):
            return false
        var source: Dictionary = clips[clip]
        var anim := Animation.new()
        anim.length = source.length
        anim.loop_mode = Animation.LOOP_LINEAR if source.loopMode == 1 else Animation.LOOP_NONE
        var missing := PATHS.duplicate()
        for track: Dictionary in source.tracks:
            if not check(track.path in missing and track.discrete == (track.path in PATHS.slice(0, 3)),
                         "Incorrect track " + clip + " " + track.path):
                return false
            missing.erase(track.path)
            var idx := anim.add_track(Animation.TYPE_VALUE)
            anim.track_set_path(idx, NodePath(track.path))
            if track.discrete:
                anim.value_track_set_update_mode(idx, Animation.UPDATE_DISCRETE)
            for key: Dictionary in track["keys"]:
                var value: Variant = key.data
                if value is String:
                    value = ResourceLoader.load("res://Liubai/art/" + value + ".png")
                    if not check(value is Texture2D, "Unreadable texture " + key.data):
                        return false
                else:
                    value = Vector2(value[0], value[1])
                anim.track_insert_key(idx, key.time, value)
        if not check(missing.is_empty() and library.add_animation(clip, anim) == OK,
                     "Incomplete clip " + clip):
            return false
    player = AnimationPlayer.new()
    player.name = recorded.name
    if not check(player.add_animation_library("", library) == OK, "AnimationLibrary rejected"):
        player.free()
        return false
    for clip: String in recorded.next:
        player.animation_set_next(clip, recorded.next[clip])
    player.autoplay = recorded.autoplay
    body.add_child(player)
    root.add_child(body)
    return true


func trigger(clip: String) -> void:
    # BaseLib restarts the current clip on a repeated trigger.
    if player.current_animation == clip:
        player.stop()
    player.play(clip)


func tick(dt: float) -> void:
    player.advance(dt)
    rig.call("_process", dt)
    stats.frames += 1


func run_for(seconds: float, dt: float) -> void:
    for i in ceili(seconds / dt):
        tick(dt)


func at(part: String, pivot: Vector2) -> Vector2:
    var node: Node2D = parts[part]
    if node is Sprite2D:
        # Include a wrong offset or centering in the measurement.
        pivot += node.get_rect().position - node.region_rect.position
    return node.transform * pivot


func tail_tip() -> Vector2:
    var mesh: PackedVector2Array = parts.PearlTail.get("_mesh")
    # Centre vertex of the last three-vertex cross-section.
    return at("PearlTail", mesh[-2])


func hand_center(index: int) -> Vector2:
    var node: Sprite2D = parts["Cuff"+str(index)]
    var center := Vector2(407,876) if node.region_rect.position.x < 100 else Vector2(1108,178)
    return node.transform*center


func near_hand() -> Vector2:
    var palm: bool = parts.Cuff1.region_rect.position.x < 100
    return at("Cuff1", Vector2(483, 831) if palm else Vector2(1164, 156))


func hands_at_rest() -> bool:
    # Measure both palms against the moving waist, not a single screen
    # position. The nearest hand hangs in profile beneath a layer of lace.
    var hip := at("Collar", HIP)
    var front := hand_center(1) - hip
    var back := hand_center(0) - hip
    var tip := near_hand() - hip
    return (Rect2(-28, 10, 16, 13).has_point(front)
            and Rect2(2, 0, 17, 20).has_point(back)
            and Rect2(-28, 16, 19, 14).has_point(tip)
            and parts.Cuff1.region_rect.position.x < 100
            and parts.FallingLace.is_visible_in_tree() and parts.FallingLace.self_modulate.a > .98)


func expression() -> Vector3:
    if not parts.Expressions.visible:
        return Vector3.ZERO
    var material: ShaderMaterial = parts.Expressions.material
    var value: Variant = material.get_shader_parameter("expression")
    return value if check(value is Vector3, "Missing face parameters") else Vector3.ZERO


func landmarks() -> PackedVector2Array:
    # All inside Puppet. Neither old texture swaps nor translation of the whole
    # actor, blinking, sound or glows can register as motion of these parts.
    return PackedVector2Array([at("Crown", HEAD), at("Collar", HIP), at("Dawn", Vector2(70, 120)),
        at("Horizon", Vector2(70, 120)), at("LooseCurls", parts.LooseCurls._mesh[-3]),
        at("Bell", parts.Bell._mesh[-4]), near_hand(), tail_tip()])


func distance(a: PackedVector2Array, b: PackedVector2Array) -> float:
    var largest := 0.0
    for i in a.size():
        largest = maxf(largest, a[i].distance_to(b[i]))
    return largest


func observe(clip: String, settled: bool) -> void:
    check(rig.get("_name") == clip, clip + " trigger not seen by Puppet")
    check(not ink.visible and shadow.is_visible_in_tree() and rig.is_visible_in_tree(),
          clip + " visibility changed")
    check(parts.Expressions.transform == parts.Crown.transform, clip + " face separated from head")
    if player.is_playing():
        var mismatch := absf(float(rig.get("_elapsed")) - player.current_animation_position * 1000)
        stats.clock_error_ms = maxf(stats.clock_error_ms, mismatch)
        check(mismatch < .55, clip + " rig is behind its player")
    if settled:
        var error := rig.position.distance_to(ink.position)
        stats.travel_error_px = maxf(stats.travel_error_px, error)
        check(error < TOL, clip + " travel diverged after crossfade")
    for node in anchors:
        check(node.position == anchors[node], "Marker moved " + str(node.name))
    for part: Node2D in parts.values():
        check(part.transform.is_finite(), "Non-finite transform " + str(part.name))
    for i in 2:
        var step := "Step" + str(i)
        var boot: Sprite2D = parts[step]
        var leg: Line2D = parts["Hose" + str(i)]
        var calf := "Shin"+str(i)
        var gap := at(calf, ANKLE).distance_to(at(step, ANKLE))
        var knee := leg.points[-1].distance_to(at(calf, Vector2(346,271)))
        stats.knee_gap_px = maxf(stats.knee_gap_px,knee)
        check(parts[calf].visible == boot.visible and knee < TOL,clip+" detached shin "+step)
        var sole := rig.transform * at(step, SOLE)
        stats.ankle_gap_px = maxf(stats.ankle_gap_px, gap)
        stats.ground_overrun_px = maxf(stats.ground_overrun_px, sole.y)
        check(gap < TOL, clip + " detached ankle " + step)
        check(sole.y < TOL, clip + " sole below ground " + step)
        check(leg.visible == boot.visible, clip + " unmatched stocking and boot")
        if boot.visible:
            var contact := -INF
            var alignment := boot.get_rect().position - boot.region_rect.position
            var world := rig.transform * boot.transform
            for p in support:
                contact = maxf(contact, (world * (p + alignment)).y)
            stats.paint_overrun_px = maxf(stats.paint_overrun_px, contact)
            check(contact < 2.0, clip + " painted boot below floor " + step)
            if i == 1 and settled and clip in ["Idle", "Relaxed"]:
                stats.idle_paint_gap_px = maxf(stats.idle_paint_gap_px, absf(contact))
                check(absf(contact) < 1.0, clip + " resting boot does not meet floor")
        var shoulder := "Shoulder" + str(i)
        var cuff := "Cuff" + str(i)
        var open: bool = parts[cuff].region_rect.position.x < 100
        var elbow := at(cuff, Vector2(76, 904) if open else Vector2(727, 254))
        var arm := elbow - at(shoulder, Vector2(315, 138))
        var axis: Vector2 = parts[shoulder].transform.y.normalized()
        var error := absf(arm.cross(axis))
        stats.elbow_gap_px = maxf(stats.elbow_gap_px, error)
        check(error < TOL and arm.dot(axis) > 27.9 and arm.dot(axis) < 32.1,
              clip + " detached elbow " + cuff)


func hold() -> PackedVector2Array:
    var points := landmarks()
    points.append(rig.position)
    points.append(at("Step0", SOLE))
    points.append(at("Step1", SOLE))
    return points


func fallen(expected: PackedVector2Array, label: String) -> void:
    check(not player.is_playing() and player.assigned_animation == "Dead"
          and player.get_queue().is_empty(), label + " death player restarted")
    check(rig.get("_name") == "Dead" and at("Collar", HIP).y > -38.0,
          label + " did not reach the down pose")
    check(parts.PooledSilk.is_visible_in_tree() and not parts.Step1.visible and not parts.Bell.visible,
          label + " incorrect fabric or feet on the ground")
    check(expression().x > .95, label + " eyes did not close")
    var drift := distance(hold(), expected)
    stats.death_drift_px = maxf(stats.death_drift_px, drift)
    check(drift < TOL, label + " death pose drifted by %.3f px" % drift)


func playback(hz: int) -> PackedVector2Array:
    var dt := 1.0 / hz
    var row := {"clips": {}, "same_art": {}, "idle_pairs": 0, "idle_same_ready_pairs": 0,
                "idle_blinks": 0, "idle_clear_pairs": 0,
                "idle_stalls": 0, "idle_min_step_px": INF, "idle_max_step_px": 0.0,
                "stance_drift_px": 0.0, "idle_crown_span_px": 0.0, "min_hand_gap_px": INF}
    var down := PackedVector2Array()
    for clip: String in CLIPS:
        trigger(clip)
        var loop := clip in ["Idle", "Relaxed"]
        var seconds := player.get_animation(clip).length
        var frames := ceili(seconds * hz * (2 if loop else 1)) + 2
        var measured := 0
        var same_art := {"pairs": 0, "moving": 0}
        var old_texture: Texture2D
        var old_points := PackedVector2Array()
        var previous := PackedVector2Array()
        var ready := false
        var clear := false
        var blinking := false
        var feet := PackedVector2Array()
        var top := INF
        var bottom := -INF
        for frame in frames:
            tick(dt)
            var elapsed := (frame + 1) * dt
            if player.current_animation != clip:
                check(not loop and elapsed + .001 >= seconds, clip + " stopped too soon")
                continue
            measured += 1
            observe(clip, elapsed >= .08)
            if clip in ["Attack","Tail","Combo"]:
                var gap := hand_center(0).distance_to(hand_center(1))
                row.min_hand_gap_px = minf(row.min_hand_gap_px,gap)
                check(gap >= 15., "%d Hz %s palms overlap at %.3f s" % [hz,clip,elapsed])
            var now := landmarks()
            # This is descriptive only. Holding a key in an attack or settling
            # after a fall does not imply a fault, nor does constant velocity.
            if old_texture == ink.texture and not old_points.is_empty():
                same_art.pairs += 1
                same_art.moving += int(distance(old_points, now) > .0001)
            old_points = now
            old_texture = ink.texture
            if loop and elapsed >= .1:
                check(hands_at_rest(), "%d Hz %s hands away from skirt at %.3f s" % [hz,clip,elapsed])
                check(parts.Crown.rotation < 0., "%d Hz %s looked down at %.3f s" % [hz,clip,elapsed])
            if clip != "Idle" or elapsed < .1:
                continue
            var rest := ink.texture.resource_path.ends_with("/ready.png")
            var shut := expression().x
            if not blinking and shut > .8:
                blinking = true
                row.idle_blinks += 1
            elif shut < .1:
                blinking = false
            var feet_now := PackedVector2Array([at("Step0", SOLE), at("Step1", SOLE)])
            top = minf(top, now[0].y)
            bottom = maxf(bottom, now[0].y)
            if previous.is_empty():
                feet = feet_now
                check(absf(feet[1].y) < TOL and absf(feet[0].y + 2) < TOL, "Idle sole height")
            else:
                var step := distance(previous, now)
                row.idle_pairs += 1
                row.idle_same_ready_pairs += int(ready and rest)
                row.idle_clear_pairs += int(ready and rest and clear and shut == 0.0)
                row.idle_min_step_px = minf(row.idle_min_step_px, step)
                row.idle_max_step_px = maxf(row.idle_max_step_px, step)
                row.idle_stalls += int(step <= .0001)
                row.stance_drift_px = maxf(row.stance_drift_px, distance(feet_now, feet))
            previous = now
            ready = rest
            clear = shut == 0.0
        row.clips[clip] = measured
        row.same_art[clip] = same_art
        check(measured >= floori(seconds * hz) - 1, "Missing samples " + clip)
        if clip == "Idle":
            row.idle_crown_span_px = bottom - top
            check(row.idle_blinks > 0, "Missing idle blink at %d Hz" % hz)
            check(row.idle_stalls == 0 and row.idle_clear_pairs > hz and bottom - top > 1.0,
                  "Idle lacks movement independent of blinks at %d Hz" % hz)
            check(row.stance_drift_px < TOL, "Idle feet slide at %d Hz" % hz)
        if clip == "Dead":
            down = hold()
            run_for(1.6, dt)
            fallen(down, "Normal")
        elif loop:
            check(player.current_animation == clip, clip + " did not loop")
        else:
            check(player.current_animation == "Idle" and rig.get("_name") == "Idle",
                  clip + " failed to return to Idle")
    stats.rates[str(hz)] = row
    return down


func contacts() -> void:
    # Broad, independent spatial landmarks sampled at the command times. Cast
    # and PowerUp, and both halves of Combo, cannot pass as one recycled pose.
    for mark in [["Idle", 200, 0, 0], ["Relaxed", 200, 0, 0], ["Attack", 188, 136, 0],
                 ["Guard", 87, 0, 0], ["Tail", 213, 128, 0], ["Combo", 188, 136, 0],
                 ["Combo", 460, 136, 0], ["Cast", 172, 0, 0], ["PowerUp", 172, 0, 0],
                 ["Hit", 84, -26, -9], ["Dead", 485, 0, 0], ["Revive", 342, 0, -19],
                 ["Win", 272, 0, -27]]:
        var clip: String = mark[0]
        var label := clip + "@" + str(mark[1])
        trigger(clip)
        tick(mark[1] / 1000.0)
        observe(clip, true)
        var head := at("Crown", HEAD)
        var hip := at("Collar", HIP)
        var palm := near_hand()
        var tip := tail_tip()
        var foot := at("Step1", SOLE)
        var good := false
        match label:
            "Idle@200": good = hands_at_rest() and tip.x < -55 and hip.y < -158 and head.y < -215
            "Relaxed@200": good = hands_at_rest() and palm.y > -174 and foot.x > -12
            "Attack@188", "Combo@188": good = palm.x > 65 and head.x > 20 and tip.x < -100
            "Guard@87": good = parts.Shield.is_visible_in_tree() and hip.y > -143
            "Tail@213", "Combo@460": good = tip.x > 100 and palm.x < 20
            "Cast@172": good = palm.x > -45 and palm.y > -167 and hip.y < -162
            "PowerUp@172", "Win@272": good = palm.x < -60 and foot.y < -9
            "Hit@84": good = head.x < -20 and hip.x < -5
            "Dead@485": good = hip.y > -38 and head.y > -100
            "Revive@342": good = hip.y < -158 and foot.y < -9
        check(good,label + " failed articulated pose " + str([hip,head,palm,tip,foot]))
        check(rig.position.distance_to(Vector2(mark[2], mark[3])) < TOL,
              label + " incorrect root position")
        stats.contacts[label] = {"hip_y": snappedf(hip.y, .01), "hand_x": snappedf(palm.x, .01),
                                 "tip_x": snappedf(tip.x, .01)}


func interruptions(dt: float) -> void:
    var hz := roundi(1.0 / dt)
    var row: Dictionary = stats.rates[str(hz)]
    row.blend_shadow_error_px = 0.0
    row.first_sweep_backstep_px = 0.0
    row.contact_head_step_px = {}

    for next in ["Attack", "Tail", "Combo", "Guard", "Hit", "Dead"]:
        trigger("Attack")
        tick(.188)
        var before := rig.position
        trigger(next)
        var max_gap := 0.0
        var follow: bool = next in ["Tail","Attack","Combo"]
        var span := (.213 if next == "Tail" else .188) if follow else .12
        var last := rig.position + at("Crown", HEAD)
        var max_step := 0.0
        for frame in ceili(span / dt):
            tick(dt)
            if frame == 0:
                observe(next, false)
                check(rig.position.x <= before.x + .1 and rig.position.x > ink.position.x + .1,
                      next + " abrupt transition from full reach")
            var now := rig.position + at("Crown", HEAD)
            max_step = maxf(max_step,now.distance_to(last))
            last = now
            if follow:
                var retreat := before.x - rig.position.x
                if next == "Tail":
                    row.first_sweep_backstep_px = maxf(row.first_sweep_backstep_px,retreat)
                check(retreat <= 9.5, next + " snapped back to the start between strikes")
            # Ink resets immediately. The visible actor is still at full reach
            # when a follow-up starts. Keep its shadow on the floor under it.
            var gap := shadow.position.distance_to(Vector2(rig.position.x - 8.0, -2.0))
            max_gap = maxf(max_gap, gap)
        row.contact_head_step_px[next] = max_step
        if follow:
            check(max_step <= (1550./hz), "%d Hz Attack -> %s jumped %.2f px" % [hz,next,max_step])
            check(absf(rig.position.x - (128. if next=="Tail" else 136.)) < TOL,
                  next + " missed its lunge endpoint")
        row.blend_shadow_error_px = maxf(row.blend_shadow_error_px, max_gap)
        check(max_gap < TOL,
              "%d Hz shadow detached during Attack -> %s (%.3f px)" % [hz, next, max_gap])
        observe(next, true)
        if next == "Attack":
            stats.replays += 1
        else:
            stats.interruptions += 1

    # Hit has the shorter transition. At 30 Hz its first sample may already
    # have crossed the edge-on pose, so only require the opening and release.
    var shield := parts.Shield as Sprite2D
    var minimum := 1.0
    for ms in [87, 190]:
        for next in ["Hit", "Attack"]:
            trigger("Guard")
            tick(ms / 1000.0)
            var width := shield.transform.x.length() * shield.get_rect().size.x
            check(shield.is_visible_in_tree() and width > 70.0, "Guard not open at %d ms" % ms)
            trigger(next)
            tick(dt)
            if hz >= 60:
                var retained := 0.0
                if shield.is_visible_in_tree():
                    retained = shield.transform.x.length() * shield.get_rect().size.x / maxf(1.0, width)
                    retained *= shield.self_modulate.a * shield.modulate.a
                minimum = minf(minimum, retained)
                check(retained >= (.5 if hz >= 120 else .25),
                      "%d Hz Guard@%d -> %s lost front wing (%.1f%% left)" % [hz, ms, next, 100 * retained])
            run_for(.08, dt)
            check(not shield.is_visible_in_tree(), "Guard wing stuck after " + next)
            stats.interruptions += 1
    if hz >= 60:
        row.guard_first_min_ratio = minimum
    for next in ["Revive", "Guard", "Cast", "Tail", "Hit"]:
        trigger(next)
    tick(dt)
    observe("Hit", false)
    run_for(.11, dt)
    observe("Hit", true)
    stats.interruptions += 1


func interrupted_returns() -> void:
    # A queued strike can catch either wrist in front halfway back from a
    # lunge. The closest approach falls between normal display samples.
    stats.return_gap_px = INF
    stats.return_transitions = 0
    for ms in [242, 268, 276, 278]:
        for follow in ["Attack", "Combo", "Tail"]:
            trigger("Attack")
            tick(ms * .001)
            trigger(follow)
            for frame in 33:
                tick(.002)
                var gap := hand_center(0).distance_to(hand_center(1))
                stats.return_gap_px = minf(stats.return_gap_px, gap)
                check(gap >= 15., "Attack@%d -> %s crossed wrists at %d ms (%.2f)" %
                      [ms, follow, (frame+1)*2, gap])
            stats.return_transitions += 1


func environment(dt: float, down: PackedVector2Array) -> void:
    trigger("Attack")
    tick(.188)
    var old_pos := body.position
    body.position = Vector2(415, 267)
    body.scale = Vector2(.83, .83)
    var head := parts.Crown as Sprite2D
    var before: Vector2 = head.global_transform * HEAD
    visuals.scale = Vector2(-1, 1)
    var reflected: Vector2 = head.global_transform * HEAD
    var error := reflected.distance_to(Vector2(2 * body.position.x - before.x, before.y))
    stats.mirror_error_px = maxf(stats.mirror_error_px, error)
    check(error < TOL and reflected.x < body.position.x - 100, "Mirrored head incorrect")
    tick(dt)
    check((head.global_transform * HEAD).x < body.position.x - 100, "Parent flip was undone")
    observe("Attack", true)
    visuals.transform = Transform2D.IDENTITY
    body.scale = Vector2.ONE
    body.position = old_pos

    visuals.hide()
    trigger("Dead")
    run_for(.85, dt)
    check(not rig.is_visible_in_tree() and not head.is_visible_in_tree() and not ink.visible,
          "Puppet broke parent visibility")
    visuals.show()
    run_for(.18, dt)
    fallen(down, "Hidden")
    stats.hidden_deaths += 1

    # Game over can reparent the complete NCreatureVisuals subtree.
    var container := Node2D.new()
    root.add_child(container)
    body.reparent(container)
    run_for(.12, dt)
    fallen(down, "Reparented")
    body.reparent(root)
    container.free()
    stats.reparents += 1
    trigger("Revive")
    run_for(.34, dt)
    observe("Revive", true)
    check(at("Collar", HIP).y < -158 and rig.position.y < -9, "Revive failed to lift")
    run_for(.43, dt)
    observe("Idle", true)


func run() -> void:
    if not mount(OS.get_cmdline_user_args()):
        finish()
        return
    # First test normal idle-process scheduling. Use another instance for the
    # deterministic sweep so a slow import cannot change the breathing phase.
    trigger("Relaxed")
    await process_frame
    await process_frame
    # The first idle tick in a freshly launched headless process can be zero.
    await process_frame
    check(rig.get("_name") == "Relaxed" and player.current_animation_position > 0.0
          and absf(float(rig.get("_elapsed")) - player.current_animation_position * 1000) < .55,
          "Automatic Godot processing did not follow the player on the same frame")
    body.free()
    if not errors.is_empty() or not setup():
        finish()
        return
    player.callback_mode_process = AnimationMixer.ANIMATION_CALLBACK_MODE_PROCESS_MANUAL
    find_sole()
    if not errors.is_empty():
        finish()
        return
    contacts()
    for hz: int in RATES:
        var down := playback(hz)
        interruptions(1.0 / hz)
        environment(1.0 / hz, down)
    interrupted_returns()
    finish()
