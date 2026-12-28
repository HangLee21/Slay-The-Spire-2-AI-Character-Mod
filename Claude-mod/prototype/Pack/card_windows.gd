extends SceneTree

# The import project contains disposable copies. Never write through the source paths.
func _init() -> void:
    var plan: Dictionary = JSON.parse_string(FileAccess.get_file_as_string(OS.get_cmdline_user_args()[0]))
    for uri: String in plan:
        var info: Dictionary = plan[uri]
        if uri.simplify_path() != uri or uri.get_base_dir() != "res://ClaudeLady/art/cards" or FileAccess.get_sha256(uri) != info.sha:
            quit(1)
            return
        var source := Image.load_from_file(uri)
        var region := Rect2i(int(info.crop_x), 0, int(info.w), int(info.h))
        if source == null or not Rect2i(Vector2i.ZERO, source.get_size()).encloses(region):
            quit(1)
            return
        if source.get_region(region).save_png(uri) != OK:
            quit(1)
            return
    print("CLAUDELADY_WINDOWS_OK ", plan.size())
    quit()
