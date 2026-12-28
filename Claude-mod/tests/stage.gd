extends "res://verify.gd"

const SCENES := "res://ClaudeLady/scenes/"
const ART := "res://ClaudeLady/art/"

func verify() -> void:
    for path in OS.get_cmdline_user_args():
        if not ProjectSettings.load_resource_pack(path, false):
            printerr("Cannot mount ", path)
            quit(1)
            return
        print("CLAUDELADY_MOUNTED ", path.get_file())
    for name in NODE_TYPES:
        check_scene(SCENES + name + ".tscn")
    for name in ["hands/point", "hands/rock", "hands/scissors", "hands/paper", "special/cookie",
            "special-small/cookie", "ui/map", "ui/select", "ui/portrait"]:
        var art := load(ART + name + ".png") as Texture2D
        check(art != null and (name == "ui/portrait" or art.get_image().detect_alpha() != Image.ALPHA_NONE), "Alpha: " + name)
        if name != "hands/point" or art == null:
            continue
        var ratio := 1072. / art.get_height()
        var delta := (383. - ratio * art.get_width()) * .5
        var image := art.get_image()
        for v in [Vector2(163, 10), Vector2(175, 222), Vector2(197, 600)]:
            var texel: Vector2i = Vector2i((v - Vector2(delta, 0.)) / ratio)
            check(image.get_pixelv(texel).a > .65, "Hand misses " + str(v))
    await test_actor()
    await test_choice()
    await test_visits()
    if not failures.is_empty():
        printerr("\n".join(failures))
        quit(1)
        return
    print("CLAUDELADY_REHEARSAL_OK 6 scenes, 12 clips, 3 speeds, 6 expressions, 4 gestures")
    quit()

func test_actor() -> void:
    var scene: Node = load(SCENES + "battle.tscn").instantiate()
    root.add_child(scene)
    var player := scene.get_node("AnimationPlayer") as AnimationPlayer
    var actor := scene.get_node("Visuals/Dancer")
    var dial := scene.get_node("Visuals/Petals")
    var data: Dictionary = JSON.parse_string(FileAccess.get_file_as_string(SCENES + "score.json"))
    check(player.get_animation_list().size() == data.clips.size(), "Score and AnimationPlayer differ")
    await process_frame
    actor.call("show_pose", "Idle", 862.)
    actor.call("show_pose", "Nightingale", 0.)
    check(actor.get("frame")[0][2][6] == 0., "Wing flashed before first reveal")
    actor.call("show_pose", "Nightingale", 326.)
    check(actor.get("frame")[0][2][6] > .98, "Wing did not open")
    for name: String in data.clips:
        var ms: float = data.clips[name].ms
        var animation := player.get_animation(name)
        check(absf(animation.length * 1000. - ms) < .01, "Timing mismatch: " + name)
        for fps in [30., 60., 120.]:
            player.stop()
            player.play(name)
            player.advance(0.)
            var p := 0.
            var count := 0
            while p < ms - .1:
                player.seek(p * .001, true)
                actor.call("_process", 1. / fps)
                var pose: Array = actor.get("frame")
                check(pose.size() == 4 and pose[0].size() == 15, "Broken pose: " + name)
                if name in ["Idle", "Relaxed"] and p > 80.:
                    check(pose[0][4][2] == 0. and pose[0][5][2] == 0., "Soles moved: " + name)
                if name == "Attack" and absf(p - 190.) < 9.:
                    check(absf(pose[3] - 100.) < 4., "Wrong contact: " + str(pose[3]))
                p += 1000. / fps
                count += 1
            check(count > 8, "Too few samples")
        player.seek(minf(ms * .0005, .21), true)
        await process_frame
        if name == "Nightingale":
            check(actor.get("night"), "Night form did not start")
    player.play("Dead")
    player.advance(.63)
    actor.call("show_pose", "Dead", 600.)
    check(not player.is_playing() and actor.get("frame")[0][8][0] == "pool", "Defeat did not hold")
    player.play("Revive")
    player.advance(.64)
    player.advance(.01)
    check(player.current_animation == "Idle", "Revive did not recover")
    actor.call("show_pose", "Attack", 190.)
    var last: Vector2 = actor.get("tip")
    actor.call("show_pose", "Guard", 0.)
    check(last.is_equal_approx(actor.get("tip")), "Interrupted swing popped")
    actor.call("show_pose", "Guard", 180.)
    check(actor.get("frame")[0][13][0] == "shield", "Missing folding fan")
    actor.call("show_pose", "Seal", 180.)
    check(actor.get("frame")[0][13][0] == "stamp", "Missing stamp")
    check(actor.get("night"), "Lost the wings after changing action")
    var twin: Node = load(SCENES + "battle.tscn").instantiate()
    root.add_child(twin)
    var guest := twin.get_node("Visuals/Dancer")
    check(not guest.get("night"), "Night wings leaked into another character")
    twin.get_node("Visuals/Petals").call("set_dial", 2, false, true)
    check(guest.get("night") and dial.get("ticks") != 2, "Restored combat aura or dial isolation")
    twin.free()
    scene.free()

func test_choice() -> void:
    var scene: Control = load(SCENES + "select.tscn").instantiate()
    root.add_child(scene)
    var controller := scene.get_node("Atelier/Blossoms")
    await process_frame
    for point in [Vector2(1209., 181.), Vector2(959., 294.), Vector2(1091., 375.),
            Vector2(1260., 310.), Vector2(1289., 563.)]:
        var key: String = controller.call("pick", point)
        check(key != "", "Missing selection target: " + str(point))
        var screen: Vector2 = controller.call("_screen", point)
        check(point.distance_to(controller.call("_art", screen)) < .1, "Incorrect viewport projection")
        var tap := InputEventMouseButton.new()
        tap.button_index = MOUSE_BUTTON_LEFT
        tap.position = screen
        tap.pressed = true
        controller.call("_input", tap)
        check(controller.get("reaction") == key, "Tap missed: " + key)
        controller.call("_process", .62)
        await process_frame
    controller.call("react", "face", Vector2.ZERO)
    controller.call("_process", .5)
    check(controller.get("pose") == "fan", "First tap should hide behind fan")
    controller.call("react", "face", Vector2.ZERO)
    check(controller.get("mood") == "stamp", "Second tap should trigger red seal")
    for i in 2:
        controller.call("react", "watch", Vector2.ZERO)
    check(controller.get("reaction") == "chime" and controller.get("ticks") == 0, "No third tick")
    controller.call("_process", .98)
    check(controller.get("pose") == "listen", "Missing third tick smile")
    var watch: Vector2 = controller.call("_screen", Vector2(959., 294.))
    var touch := InputEventScreenTouch.new()
    touch.position = watch
    touch.pressed = true
    var mirror := InputEventMouseButton.new()
    mirror.position = watch
    mirror.button_index = MOUSE_BUTTON_LEFT
    mirror.pressed = true
    mirror.device = InputEvent.DEVICE_ID_EMULATION
    for expected in [1, 2, 0]:
        controller.call("_input", touch)
        controller.call("_input", mirror)
        check(controller.get("ticks") == expected, "Counted a mirrored tap twice")
    check(controller.get("reaction") == "chime", "Third real touch did not ring")
    var view := root.get_visible_rect().size
    for f in [Vector2(.1, .5), Vector2(.9, .095), Vector2(.62, .81), Vector2(.98, .46)]:
        check(controller.call("blocked", f * view), "Interactive overlap with host buttons")
    var tex := scene.get_node("Atelier") as TextureRect
    check(tex.mouse_filter == Control.MOUSE_FILTER_IGNORE, "The artwork intercepts UI input")
    scene.hide()
    check(not controller.is_processing_input() and controller.get("pose") == "idle", "Hidden screen still responding")
    scene.free()

func test_visits() -> void:
    for label in ["camp", "shop"]:
        var scene: Node2D = load(SCENES + label + ".tscn").instantiate()
        scene.position = Vector2(700., 700.)
        root.add_child(scene)
        var who := scene.get_node("Visuals" if label == "shop" else "ControlRoot/Warmth") as Sprite2D
        var tap := InputEventMouseButton.new()
        tap.button_index = MOUSE_BUTTON_LEFT
        tap.pressed = true
        tap.position = who.get_global_transform_with_canvas() * who.get_rect().get_center()
        tap.device = InputEvent.DEVICE_ID_EMULATION
        who.call("_input", tap)
        check(who.get("thought") == 0., "Reacted to a mirrored tap: " + label)
        tap.device = 0
        who.call("_input", tap)
        check(who.texture == who.get("reaction"), "Missing reaction: " + label)
        await process_frame
        who.call("_process", 1.55)
        check(who.texture == who.get("normal"), "Missing return pose: " + label)
        scene.free()
