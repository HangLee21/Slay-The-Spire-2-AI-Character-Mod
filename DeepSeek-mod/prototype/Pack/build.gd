extends SceneTree

# Only files explicitly listed by pack.py are candidates. In particular, do not export
# project.godot, the Godot editor cache, scripts from the game, or original PNG files.
func _init() -> void:
    var manifest: Dictionary = JSON.parse_string(FileAccess.get_file_as_string(OS.get_cmdline_user_args()[0]))
    var entries: Dictionary = manifest["entries"]
    var names := entries.keys()
    names.sort()
    var writer := PCKPacker.new()
    var status := writer.pck_start(manifest["pack"])
    if status != OK:
        printerr("Cannot start pack: ", error_string(status))
        quit(1)
        return
    for uri: String in names:
        if not (uri.begins_with("res://DeepSeekFish/") or
                (uri.begins_with("res://.godot/imported/") and uri.ends_with(".ctex"))):
            printerr("Unexpected URI: ", uri)
            quit(1)
            return
        status = writer.add_file(uri, entries[uri])
        if status != OK:
            printerr("Cannot add ", uri, ": ", error_string(status))
            quit(1)
            return
    status = writer.flush()
    if status != OK:
        printerr("Cannot finalize pack: ", error_string(status))
        quit(1)
        return
    print("DEEPSEEKFISH_BUILD_OK files=", names.size())
    quit()
