extends "res://motion.gd"

# Read native sprite state after each millisecond, including the first instant
# and excluding the right boundary, which belongs to the following clip.
func snapshot_clip(name: String, drawings: Dictionary) -> Dictionary:
    play(name)
    var ticks := []
    var frames := []
    var last := ""
    for ms in range(int(lengths[name])):
        if ms > 0:
            player.advance(0.001)
        sample(name)
        var key := pose_name()
        if last != key:
            last = key
            frames.append([ms, key])
            var pose := [-ink.offset.x, -ink.offset.y, snappedf(ink.scale.x, 0.000001)]
            check(ink.scale.x == ink.scale.y and drawings.get(key, pose) == pose, "Pose geometry changed " + key)
            drawings[key] = pose
        ticks.append([roundi(ink.position.x * 1000.0), roundi(ink.position.y * 1000.0),
                      roundi(shadow.position.x * 1000.0), roundi(shadow.position.y * 1000.0)])
    var authored := []
    for raw: Dictionary in tracks[name][PATHS[0]]:
        authored.append([roundi(raw.time * 1000.0), raw.data.get_file()])
    check(frames == authored, "Frame change times disagree for " + name + " " + str(frames))
    return {"frames": frames, "ticks": ticks, "marks": MARKS.get(name, [])}


func run() -> void:
    var args := OS.get_cmdline_user_args()
    if not ProjectSettings.load_resource_pack(args[1], false):
        failures("Cannot mount PCK")
        return
    var packed := ResourceLoader.load("res://Liubai/scenes/battle.tscn") as PackedScene
    body = packed.instantiate() as Node2D
    ink = body.get_node("Visuals/Ink") as Sprite2D
    shadow = body.get_node("Visuals/Shadow") as Sprite2D
    var bounds := body.get_node("Bounds") as Control
    var data: Dictionary = JSON.parse_string(FileAccess.get_file_as_string("res://tracks.json"))
    load_poses(data.poses)
    attach(data.player)
    var drawings := {}
    var clips := {}
    for name in CLIPS:
        clips[name] = snapshot_clip(name, drawings)
    check(drawings.size() == 18, "Some drawings are unused")
    if not errors.is_empty():
        failures("\n".join(errors))
        return
    var gradient := shadow.texture as GradientTexture2D
    var stops := []
    for i in range(gradient.gradient.get_point_count()):
        var tone := gradient.gradient.get_color(i)
        stops.append([gradient.gradient.get_offset(i), "#" + tone.to_html()])
    var info := {"drawings": drawings, "clips": clips, "samples": stats.samples,
                 "bounds": [bounds.position.x, bounds.position.y, bounds.size.x, bounds.size.y],
                 "shadow": [gradient.width, gradient.height, stops]}
    body.free()
    var pictures := drawings.keys()
    pictures.append("courtyard")
    for key: String in pictures:
        var texture := (ResourceLoader.load(ART + "world/courtyard.png") if key == "courtyard" else textures["motion/" + key]) as CompressedTexture2D
        var image := texture.get_image()
        if image == null or image.is_empty():
            failures("Empty imported texture " + key)
            return
        # No resampling or redrawing. Keep the exact pixels decoded by Godot.
        print("PAINT ", key, " ", Marshalls.raw_to_base64(image.save_png_to_buffer()))
    print("FLIPBOOK_OK ", JSON.stringify(info))
    quit()
