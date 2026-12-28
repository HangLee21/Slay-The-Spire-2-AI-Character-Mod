extends SceneTree

# Independent, empty project. No game DLLs, scripts or mods are loaded.
const TRAIL := "res://DeepSeekFish/scenes/thread.tscn"
const NODE_TYPES := {
    "battle": {
        ".": "Node2D", "%Visuals": "Node2D", "Visuals/Silhouette": "Sprite2D", "Visuals/Shadow": "Sprite2D",
        "%Bounds": "Control", "%FormVfx": "Control", "%CenterPos": "Marker2D",
        "%OrbPos": "Marker2D", "%IntentPos": "Marker2D", "%TalkPos": "Marker2D"
    },
    "energy": {".": "Control", "%Layers": "Control", "%RotationLayers": "Control", "Layers/Orb": "TextureRect"},
    "camp": {
        ".": "Node2D", "ControlRoot": "Control", "%Hitbox": "Control", "ControlRoot/Warmth": "Sprite2D",
        "%ThoughtBubbleLeft": "Control", "%ThoughtBubbleRight": "Control", "AnimationPlayer": "AnimationPlayer"
    },
    "shop": {".": "Node2D", "Visuals": "Sprite2D", "AnimationPlayer": "AnimationPlayer"},
    "select": {".": "Control", "Atelier": "TextureRect", "AnimationPlayer": "AnimationPlayer"},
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
    check(meta.get_value("deepseekfish", "source_sha256", "") == info["sha"], "Art source changed: " + uri)
    var digest: String = meta.get_value("deepseekfish", "imported_sha256", "")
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
    if uri.get_base_dir().get_file() in ["motion", "items", "emotes", "hands", "rig", "special"]:
        check(image.detect_alpha() != Image.ALPHA_NONE, "Opaque sprite: " + uri)
    if "/art/motion/" in uri:
        check(image.has_mipmaps(), "Missing pose mipmaps: " + uri)


func check_scene(uri: String) -> void:
    var packed := load(uri) as PackedScene
    if packed == null:
        failures.append("Cannot load "+uri)
        return
    var scene := packed.instantiate()
    var key := uri.get_file().get_basename()
    for path: String in NODE_TYPES[key]:
        var node := scene.get_node_or_null(path)
        check(node != null and node.is_class(NODE_TYPES[key][path]),uri+" "+path)
    if key=="battle":
        var ap: AnimationPlayer = scene.get_node("AnimationPlayer")
        for anim in ["Idle","Attack","Cast","Guard","Hit","Dead","Revive","Win","BlueWhale","PowerUp"]:
            check(ap.has_animation(anim),"Missing animation "+anim)
    scene.free()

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
    print("DEEPSEEKFISH_VERIFY_OK textures=", manifest["textures"].size(),
          " scenes=", scenes, " materials_and_resources=", resources, " localization=", data)
    quit()
