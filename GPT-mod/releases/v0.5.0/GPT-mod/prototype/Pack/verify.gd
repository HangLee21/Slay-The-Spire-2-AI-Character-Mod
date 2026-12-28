extends SceneTree

# Independent, empty project. No game DLLs, scripts or mods are loaded.
const TRAIL := "res://Liubai/scenes/thread.tscn"
const NODE_TYPES := {
    "battle": {
        ".": "Node2D", "%Visuals": "Node2D", "Visuals/Ink": "Sprite2D", "Visuals/Shadow": "Sprite2D", "Visuals/Puppet": "Node2D",
        "%Bounds": "Control", "%FormVfx": "Control", "%CenterPos": "Marker2D",
        "%OrbPos": "Marker2D", "%IntentPos": "Marker2D", "%TalkPos": "Marker2D"
    },
    "energy": {".": "Control", "%Layers": "Control", "%RotationLayers": "Control", "Layers/Orb": "TextureRect"},
    "camp": {
        ".": "Node2D", "ControlRoot": "Control", "%Hitbox": "Control", "ControlRoot/Nap": "MeshInstance2D",
        "%ThoughtBubbleLeft": "Control", "%ThoughtBubbleRight": "Control", "AnimationPlayer": "AnimationPlayer"
    },
    "shop": {".": "Node2D", "Visuals": "Sprite2D", "Flask": "TextureRect", "AnimationPlayer": "AnimationPlayer"},
    "select": {".": "Control", "Harbor": "TextureRect", "Harbor/PaperWind": "Node2D", "AnimationPlayer": "AnimationPlayer"},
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


func check_hand(uri: String, image: Image) -> void:
    # The game uses a 383 x 1072 KeepAspectCentered rect and a local pivot at (163, 10).
    var size := image.get_size()
    check(size.y == 1200 and absi(size.x - 422) <= 2, "Unexpected arm aspect: " + uri)
    var sleeve := false
    for x in range(size.x):
        if image.get_pixel(x, size.y - 1).a > 0.5:
            sleeve = true
            break
    check(sleeve, "Sleeve ends before the lower edge: " + uri)
    if not uri.ends_with("/point.png"):
        return
    var ratio := minf(383.0 / size.x, 1072.0 / size.y)
    var padding := (Vector2(383, 1072) - Vector2(size) * ratio) * 0.5
    var pivot := Vector2(163, 10)
    var grab := Vector2i((pivot + Vector2(12, 212) - padding) / ratio)
    check(Rect2i(Vector2i.ZERO, size).has_point(grab) and image.get_pixelv(grab).a > 0.5,
          "The relic would fall outside the pointing hand")
    for y in range(mini(40, size.y)):
        var left := size.x
        var right := -1
        for x in range(size.x):
            if image.get_pixel(x, y).a >= 0.5:
                left = mini(left, x)
                right = maxi(right, x)
        if right - left >= 2:
            var tip := padding + Vector2((left + right) * 0.5, y) * ratio
            check(tip.distance_to(pivot) < 15.0, "Pointing fingertip misses the game pivot")
            print("LIUBAI_HAND tip=", tip, " pivot=", pivot, " grip=", grab)
            return
    failures.append("No opaque fingertip near the upper edge")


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
    check(meta.get_value("liubai", "source_sha256", "") == info["sha"], "Art source changed: " + uri)
    var digest: String = meta.get_value("liubai", "imported_sha256", "")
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
    if uri.get_base_dir().get_file() in ["motion", "ui", "items", "items-small", "powers", "powers-small",
                                        "hands", "special", "special-small", "rig"]:
        check(image.detect_alpha() != Image.ALPHA_NONE, "Opaque sprite: " + uri)
    if "/rig/" in uri or uri.ends_with("/breeze.png"):
        check(image.has_mipmaps(), "Missing rig mipmaps: " + uri)
    if uri.ends_with("/ui/claw.png") or uri.ends_with("/ui/wing.png") or uri.ends_with("/items-small/L01.png"):
        check(image.has_mipmaps(), "Missing knot mipmaps: " + uri)
    if "/hands/" in uri:
        check_hand(uri, image)
    if uri.get_base_dir().get_file() in ["hands", "special", "special-small"]:
        print("LIUBAI_ICON ", uri, " ", size.x, "x", size.y)
    if uri.ends_with("special/map.png"):
        check(size == Vector2i(49, 64), "Unexpected map marker size")
    if uri.ends_with("special/select.png"):
        check(size.y == 195 and absi(size.x - 132) <= 1, "Unexpected selection button aspect")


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


func check_nap(scene: Node) -> void:
    var player:=scene.get_node("AnimationPlayer") as AnimationPlayer
    var body:=scene.get_node("ControlRoot/Nap") as MeshInstance2D
    var cloth:=body.material as ShaderMaterial
    var rig:=body.mesh as PlaneMesh
    check(player.has_animation("Camp") and player.get_animation("Camp").loop_mode==Animation.LOOP_LINEAR, "Camp does not loop")
    check(body.texture is CompressedTexture2D and body.texture.resource_path.ends_with("/cover.png"), "Missing camp painting")
    check(rig!=null and rig.subdivide_depth>=48 and rig.subdivide_width>=48, "Unskinned camp grid")
    check(cloth!=null and cloth.resource_local_to_scene, "Shared camp pose")
    var anchor:=body.transform
    player.play("Camp")
    var sleep:=Vector4.ZERO
    var awake:=Vector4.ZERO
    for i in 385:
        player.seek(float(i)/60.,true)
        var pose:Vector4=cloth.get_shader_parameter("hinge")
        var lid:Vector2=cloth.get_shader_parameter("gaze")
        check(body.transform==anchor,"Camp foundation moved")
        if i==0:sleep=pose
        if i==90:check(pose.distance_to(sleep)>.023,"No sleeping breath")
        if i==30 or i==250 or i==314:check(lid.x<.05,"Camp eye should close")
        if i==220:check(lid.x>.1 and lid.x<.9,"No intermediate lid pose")
        if i==240:
            awake=pose
            check(lid.x>.95 and pose.y>sleep.y+.09,"Camp alarm missing")
        if i==384:check(pose.distance_to(sleep)<.0001,"Breath seam")
    var hitbox:=(scene.get_node("%Hitbox") as Control).get_rect().grow(2.)
    var image:=body.texture.get_image()
    for y in range(0,image.get_height(),5):
        for x in range(0,image.get_width(),5):
            if image.get_pixel(x,y).a<.4:continue
            if not hitbox.has_point(anchor*(Vector2(x,y)-Vector2(590,1068))):
                failures.append("Camp rest pose outside selection area")
                return
    print("CAMP_RIG_OK samples=385 ",sleep," ",awake)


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
        var harbor := scene.get_node("Harbor") as TextureRect
        var bounds := harbor.get_global_rect()
        check(bounds.encloses(Rect2(Vector2.ZERO, view)), "Unfilled selection screen at width " + str(width))
        var ratio := view.aspect() / harbor.texture.get_size().aspect()
        var anchor := 1.0 if ratio > 1.0 else 0.6
        # From the small boat to the outermost horn, in the original harbor illustration.
        var left := anchor + (0.56 - anchor) / ratio
        var right := anchor + (0.74 - anchor) / ratio
        check(left > 0.45 and right < 1.0, "Selection subject overlaps panel or edge at width " + str(width))
        host.free()
    print("LIUBAI_LAYOUT viewport widths=1440,1920,2560,3840 height=1080")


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
            sample(scene, "Idle", 0.2, "Visuals", "ready")
            sample(scene, "Idle", 1.31, "Visuals", "blink")
            sample(scene, "Idle", 3.3, "Visuals", "focus")
            sample(scene, "Die", 0.27, "Visuals", "down")
            check(not scene.get_node("Flask").visible, "Shop flask still visible during Die")
        "camp":
            check_nap(scene)
        "select":
            check(scene.get_node("Harbor/PaperWind").has_method("react"), "Missing selection stage")
            check(scene.get_node("AnimationPlayer").has_animation("Dawn"), "Missing Dawn animation")
            check(scene.get_node("Harbor").texture is CompressedTexture2D, "Missing harbor")
            var material := scene.get_node("Harbor").material as ShaderMaterial
            check(material != null and material.shader != null and
                  material.shader.resource_path.ends_with("/harbor.gdshader"), "Missing viewport framing")
        "battle":
            check(scene.get_node("Visuals/Puppet").has_method("put_pose"), "Missing battle rig")
            check(scene.get_node("Visuals/Ink").texture is CompressedTexture2D, "Missing battle portrait")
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
    print("LIUBAI_VERIFY_OK textures=", manifest["textures"].size(),
          " scenes=", scenes, " materials_and_resources=", resources, " localization=", data)
    quit()

