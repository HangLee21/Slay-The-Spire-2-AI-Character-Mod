extends SceneTree

# Independent, empty project. No game DLLs, scripts or mods are loaded.
const TRAIL := "res://ClaudeLady/scenes/thread.tscn"
const NODE_TYPES := {
    "battle": {
        ".": "Node2D", "%Visuals": "Node2D", "Visuals/Silhouette": "Sprite2D", "Visuals/Shadow": "Sprite2D", "Visuals/Petals": "Node2D", "Visuals/Dancer": "Node2D",
        "%Bounds": "Control", "%FormVfx": "Control", "%CenterPos": "Marker2D",
        "%OrbPos": "Marker2D", "%IntentPos": "Marker2D", "%TalkPos": "Marker2D"
    },
    "energy": {".": "Control", "%Layers": "Control", "%RotationLayers": "Control", "Layers/Orb": "TextureRect"},
    "camp": {
        ".": "Node2D", "ControlRoot": "Control", "%Hitbox": "Control", "ControlRoot/Warmth": "Sprite2D",
        "%ThoughtBubbleLeft": "Control", "%ThoughtBubbleRight": "Control", "AnimationPlayer": "AnimationPlayer"
    },
    "shop": {".": "Node2D", "Visuals": "Sprite2D", "AnimationPlayer": "AnimationPlayer"},
    "select": {".": "Control", "Atelier": "TextureRect", "Atelier/Blossoms": "Node2D", "AnimationPlayer": "AnimationPlayer"},
    "portrait": {".": "TextureRect"}
}

var failures := PackedStringArray()


func check(condition: bool, detail: String) -> void:
    if not condition:
        failures.append(detail)


func files_at(path: String, out: Dictionary) -> void:
    for file in DirAccess.get_files_at(path):
        out[path.path_join(file)] = true
    for folder in DirAccess.get_directories_at(path):
        files_at(path.path_join(folder), out)


func check_texture(uri: String, info: Dictionary, expected: Dictionary) -> void:
    var meta := ConfigFile.new()
    var import_path := uri + ".import"
    expected[import_path] = true
    if meta.load(import_path) != OK:
        failures.append("Missing remap: " + uri)
        return
    var ctex: String = meta.get_value("remap", "path", "")
    if not (ctex.begins_with("res://.godot/imported/") and ctex.ends_with(".ctex")):
        failures.append("Invalid remap: " + uri)
        return
    check(not expected.has(ctex), "Duplicate import target: " + ctex)
    expected[ctex] = true
    check(meta.get_value("claudelady", "source_sha256", "") == info["sha"], "Art source changed: " + uri)
    var digest: String = meta.get_value("claudelady", "imported_sha256", "")
    if digest.is_empty() or FileAccess.get_sha256(ctex) != digest:
        failures.append("Missing or damaged imported data: " + ctex)
        return
    check(meta.get_value("params", "process/size_limit", -1) == int(info["limit"]), "Import setting: " + uri)
    check(not FileAccess.file_exists(uri), "Unexpected raw PNG: " + uri)
    var texture := ResourceLoader.load(uri) as CompressedTexture2D
    if texture == null:
        failures.append("Not CompressedTexture2D: " + uri)
        return
    var image := texture.get_image()
    if image == null or image.is_empty() or not image.get_used_rect().has_area():
        failures.append("Empty texture: " + uri)
        return
    var width := int(info["w"])
    var height := int(info["h"])
    var limit := int(info["limit"])
    var size := image.get_size()
    var original := maxi(width, height)
    var target := original if limit == 0 else mini(limit, original)
    check(maxi(size.x, size.y) == target and absi(size.x * height - size.y * width) <= original,
          "Wrong size %s for %s" % [size, uri])
    check(texture.get_width() == size.x and texture.get_height() == size.y, "Wrong display size: " + uri)
    if uri.get_base_dir().get_file() in ["motion", "items", "powers", "emotes", "hands", "rig", "special"]:
        check(image.detect_alpha() != Image.ALPHA_NONE, "Opaque sprite: " + uri)
    if "/art/motion/" in uri:
        check(image.has_mipmaps(), "Missing pose mipmaps: " + uri)


func sample(scene: Node, clip: String, at: float, sprite_path: String, pose: String) -> void:
    var player := scene.get_node("AnimationPlayer") as AnimationPlayer
    if not player.has_animation(clip):
        failures.append("Missing animation: " + clip)
        return
    player.stop()
    player.play(clip)
    player.advance(0)
    player.advance(at)
    var sprite := scene.get_node(sprite_path) as Sprite2D
    check(sprite.texture != null and sprite.texture.resource_path.ends_with("/" + pose + ".png"),
          "%s at %.2f should show %s" % [clip, at, pose])
    if clip == "Camp" and sprite.texture != null:
        # Ignore the tiny alpha flecks left by the paint, but check the full visible silhouette.
        var hitbox := (scene.get_node("%Hitbox") as Control).get_rect().grow(2.0)
        var image := sprite.texture.get_image()
        for y in range(0, image.get_height(), 5):
            for x in range(0, image.get_width(), 5):
                if image.get_pixel(x, y).a < 0.4:
                    continue
                if not hitbox.has_point(sprite.transform * (Vector2(x, y) + sprite.offset)):
                    failures.append("Camp silhouette outside selection area: " + pose)
                    return


func check_layout(packed: PackedScene, name: String) -> void:
    # Reproduce only the surrounding control sizes. This is a geometry check,
    # not a gameplay screenshot or a GPU rendering test.
    if name == "portrait":
        var panel := Control.new()
        root.add_child(panel)
        var portrait := packed.instantiate() as TextureRect
        panel.add_child(portrait)
        for edge in [40, 64, 85]:
            panel.size = Vector2(edge, edge)
            check(portrait.size.is_equal_approx(panel.size), "Top panel portrait failed to resize")
        panel.free()
    if name != "select":
        return
    for width in [1440, 1920, 2560, 3840]:
        var view := Vector2(width, 1080)
        var host := Control.new()
        root.add_child(host)
        host.size = view + Vector2(640, 120)
        host.position = Vector2(-388, -80)
        host.pivot_offset = Vector2(1280, 600)
        host.scale = Vector2(1.1, 1.1)
        var scene := packed.instantiate() as Control
        host.add_child(scene)
        var atelier := scene.get_node("Atelier") as TextureRect
        var bounds := atelier.get_global_rect()
        check(bounds.encloses(Rect2(Vector2.ZERO, view)), "Unfilled selection screen at width " + str(width))
        var ratio := view.aspect() / atelier.texture.get_size().aspect()
        var anchor := 1.0 if ratio > 1.0 else 0.68
        var face := anchor + (0.71 - anchor) / ratio
        check(face > 0.48 and face < 0.98, "Selection face overlaps native panels")
        host.free()
    print("CLAUDELADY_LAYOUT viewport widths=1440,1920,2560,3840 height=1080")


func check_scene(uri: String) -> void:
    var packed := ResourceLoader.load(uri) as PackedScene
    if packed == null:
        failures.append("Could not load scene: " + uri)
        return
    var scene := packed.instantiate()
    if scene == null:
        failures.append("Could not instantiate: " + uri)
        return
    var name := uri.get_file().get_basename()
    var required: Dictionary = NODE_TYPES.get(name, {})
    for path: String in required:
        var node := scene.get_node_or_null(path)
        if node == null or not node.is_class(required[path]):
            failures.append("Wrong or missing node: %s/%s" % [name, path])
            scene.free()
            return
    root.add_child(scene)
    match name:
        "shop":
            sample(scene, "Idle", 0.2, "Visuals", "shop")
            sample(scene, "Idle", 1.8, "Visuals", "shop-look")
            sample(scene, "Die", 0.27, "Visuals", "shop")
        "camp":
            sample(scene, "Camp", 0.5, "ControlRoot/Warmth", "camp")
            sample(scene, "Camp", 3.2, "ControlRoot/Warmth", "camp-peek")
        "select":
            check(scene.get_node("AnimationPlayer").has_animation("Teatime"), "Missing opening light")
            check(scene.get_node("Atelier").texture is CompressedTexture2D, "Missing portrait backdrop")
            var material := scene.get_node("Atelier").material as ShaderMaterial
            check(material != null and material.shader != null and
                  material.shader.resource_path.ends_with("/atelier.gdshader"), "Missing viewport framing")
        "battle":
            var dial := scene.get_node("Visuals/Petals")
            var actor := scene.get_node("Visuals/Dancer")
            check(not scene.get_node("Visuals/Silhouette").visible, "Rig did not replace fallback")
            check(actor.get("pieces").size() == 24, "Missing joint or prop")
            var player := scene.get_node("AnimationPlayer") as AnimationPlayer
            check(dial.has_method("set_dial"), "Missing three-petal indicator")
            check(player != null, "Missing combat AnimationPlayer")
            for example: Array in [["Idle", 0.1, "ready"], ["Relaxed", 0.1, "ready"],
                    ["Attack", 0.19, "attack"], ["Guard", 0.18, "guard"],
                    ["Hit", 0.07, "guard"], ["PowerUp", 0.18, "cast"],
                    ["Cast", 0.18, "cast"], ["Seal", 0.18, "cast"], ["Nightingale", 0.51, "cast"],
                    ["Dead", 0.53, "guard"],
                    ["Revive", 0.36, "guard"], ["Win", 0.4, "cast"]]:
                sample(scene, example[0], example[1], "Visuals/Silhouette", example[2])
                if example[0] not in ["Idle", "Relaxed", "Dead"]:
                    check(player.animation_get_next(example[0]) == "Idle", "No recovery: " + example[0])
                actor.call("_process", 0.016)
                check(actor.get("action") == example[0], "Pose clock mismatch: " + example[0])
                dial.call("_process", 0.016)
                check(dial.get("action") == example[0], "VFX clock mismatch: " + example[0])
            for i in range(4):
                dial.call("set_dial", i % 3, i == 3)
                check(dial.get("ticks") == i % 3, "Stale indicator")
            check(dial.get("bloom") == 0., "Missing on-time burst")
            sample(scene, "Attack", 0.19, "Visuals/Silhouette", "attack")
            check(absf(scene.get_node("Visuals/Silhouette").position.x - 100.) < .5, "Attack timing")
            sample(scene, "Attack", 0.528, "Visuals/Silhouette", "ready")
            check(scene.get_node("Visuals/Silhouette").position.length() < .5, "Attack recovery")
            print("CLAUDELADY_MOTION 12 clips, dial and attack contacts")
        "portrait":
            check(scene.texture is CompressedTexture2D, "Missing portrait")
    scene.free()
    check_layout(packed, name)


func check_trail(uri: String) -> void:
    # The game supplies the two C# types. Also exercise the authored Line2D hierarchy
    # in an isolated native copy, never modifying the scene or shipping a substitute.
    var source := FileAccess.get_file_as_string(uri)
    check(source.contains("res://src/Core/Nodes/Vfx/NCardTrailVfx.cs") and
          source.contains("res://src/Core/Nodes/Vfx/NCardTrail.cs"), "Invalid trail script links")
    var scratch := "user://trail_structure.tscn"
    var native := FileAccess.open(scratch, FileAccess.WRITE)
    if native == null:
        failures.append("Could not check the native trail hierarchy")
        return
    for line: String in source.split("\n"):
        if not line.begins_with("[ext_resource type=\"Script\"") and not line.begins_with("script = "):
            native.store_line(line)
    native.close()
    var bare := ResourceLoader.load(scratch) as PackedScene
    if bare == null:
        failures.append("Could not parse native trail nodes")
        return
    var scene := bare.instantiate()
    check(scene is Node2D and scene.get_node_or_null("Sprites") is Node2D and
          scene.get_node_or_null("Sprites/Silk") is Line2D, "Missing native trail nodes")
    scene.free()
    print("GAME_ONLY thread.tscn: native hierarchy and script links checked, no game classes instantiated.")


func _init() -> void:
    verify.call_deferred()


func verify() -> void:
    var manifest: Dictionary = JSON.parse_string(FileAccess.get_file_as_string(OS.get_cmdline_user_args()[0]))
    var expected := {}
    files_at("res://", expected)
    if not ProjectSettings.load_resource_pack(manifest["pack"], false):
        printerr("Cannot mount ", manifest["pack"])
        quit(1)
        return
    for uri: String in manifest["textures"]:
        check_texture(uri, manifest["textures"][uri], expected)

    var scenes := 0
    var data := 0
    var resources := 0
    for uri: String in manifest["assets"]:
        expected[uri] = true
        if FileAccess.get_sha256(uri) != manifest["assets"][uri]:
            failures.append("Source mismatch: " + uri)
            continue
        if uri == TRAIL:
            check_trail(uri)
        elif uri.ends_with(".tscn"):
            check_scene(uri)
            scenes += 1
        elif uri.ends_with(".json"):
            var table = JSON.parse_string(FileAccess.get_file_as_string(uri))
            check(table is Dictionary and not table.is_empty(), "Bad localization: " + uri)
            if "/localization/" in uri:
                data += 1
        else:
            var resource := ResourceLoader.load(uri)
            check(resource != null, "ResourceLoader failed: " + uri)
            resources += 1

    var actual := {}
    files_at("res://", actual)
    for path: String in expected:
        check(actual.has(path), "Missing package file: " + path)
    for path: String in actual:
        check(expected.has(path), "Unexpected package file: " + path)
    if not failures.is_empty():
        printerr("\n".join(failures))
        quit(1)
        return
    print("CLAUDELADY_VERIFY_OK textures=", manifest["textures"].size(),
          " scenes=", scenes, " materials_and_resources=", resources, " localization=", data)
    quit()
